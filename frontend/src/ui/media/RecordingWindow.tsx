import { Alert, Button, CloseButton, FileButton, Group, Paper, Portal, Stack, Text } from "@mantine/core";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { describeError } from "../../api/errors";
import { confirmAction } from "../confirmAction";
import { UnsavedScopeContext, useNewUnsavedScope, useScopeHasUnsavedChanges } from "../forms/useUnsavedChanges";
import { ICON_SIZE, Icons } from "../icons";
import classes from "./media.module.css";
import { Recorder, type RecorderPhase } from "./Recorder";
import { DISCARD_RECORDING } from "./recorderPrompts";

type Position = { x: number; y: number };

export type RecordingWindowProps = {
  opened: boolean;
  onClose: () => void;
  /** "Record the whole video", "Record Scene 3", "Record Scene 3 to Scene 4 again". */
  title: string;
  /** What to read, laid out for reading. */
  children: ReactNode;
  /** One line on how to read it. */
  hint?: ReactNode;
  /** Where the window's last position is remembered, so it opens where it was left. */
  storageKey: string;
  /** Width in pixels. It is never wider than the screen. Default 640. */
  width?: number;
  /** True while the take (or a file) is being sent: the window cannot be closed then. */
  sending: boolean;
  /** Why the last send failed, if it did. */
  error?: unknown;
  onSend: (recording: Blob) => void;
  /** A file instead of a recording: shows **Upload a file instead**. */
  onUpload?: (file: File) => void;
  /** The file types the upload accepts. */
  accept?: string;
  /** Where the recorder sits: above the text (`top`, for a long script) or under it (`bottom`). */
  recorderAt?: "top" | "bottom";
};

const DEFAULT_WIDTH = 640;
const DEFAULT_TOP = 56;
const HEADER_HEIGHT = 44;
/** Above the page and its drawers; questions (z-index 1000) still come on top. */
const Z_INDEX = 300;

function readSavedPosition(storageKey: string): Position | null {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === null) {
      return null;
    }
    const value: unknown = JSON.parse(raw);
    if (
      typeof value === "object" &&
      value !== null &&
      "x" in value &&
      "y" in value &&
      typeof value.x === "number" &&
      typeof value.y === "number" &&
      Number.isFinite(value.x) &&
      Number.isFinite(value.y)
    ) {
      return { x: value.x, y: value.y };
    }
  } catch {
    // Storage is blocked or holds something else: the window opens in its default place.
  }
  return null;
}

function savePosition(storageKey: string, position: Position): void {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(position));
  } catch {
    // The position is only a convenience: not saving it is harmless.
  }
}

/** Keeps the whole title bar on the screen, so the window can always be grabbed again. */
function clamp(position: Position, windowWidth: number): Position {
  const maxX = Math.max(0, window.innerWidth - windowWidth);
  const maxY = Math.max(0, window.innerHeight - HEADER_HEIGHT);
  return {
    x: Math.min(Math.max(0, position.x), maxX),
    y: Math.min(Math.max(0, position.y), maxY),
  };
}

/**
 * The one window for every recording (§4.13): the whole video, a scene, or a part spliced into
 * the whole recording. It floats over the page without a backdrop and is dragged by its title
 * bar, so the page behind stays readable; its last position is remembered.
 *
 * It holds the `Recorder`, what to read, the send error and, when given, **Upload a file
 * instead**. While the recorder records, is paused or holds a take that was not sent, Escape does
 * nothing and the close button asks "Discard this recording?" (UX-001); leaving the page asks too.
 */
export function RecordingWindow(props: RecordingWindowProps) {
  if (!props.opened) {
    return null;
  }
  return <OpenRecordingWindow {...props} />;
}

function OpenRecordingWindow({
  onClose,
  title,
  children,
  hint,
  storageKey,
  width = DEFAULT_WIDTH,
  sending,
  error,
  onSend,
  onUpload,
  accept,
  recorderAt = "bottom",
}: RecordingWindowProps) {
  const scope = useNewUnsavedScope();
  const holding = useScopeHasUnsavedChanges(scope);
  const [phase, setPhase] = useState<RecorderPhase>("idle");
  const windowWidth = Math.min(width, window.innerWidth);
  const [position, setPosition] = useState<Position>(() =>
    clamp(
      readSavedPosition(storageKey) ?? { x: (window.innerWidth - windowWidth) / 2, y: DEFAULT_TOP },
      windowWidth,
    ),
  );
  // Where the pointer and the window were when a drag started, and where the window is now.
  const drag = useRef<{ pointer: Position; start: Position; last: Position } | null>(null);
  const closable = !sending;

  // A smaller browser window must not leave this one out of reach.
  useEffect(() => {
    const keepOnScreen = () => setPosition((current) => clamp(current, Math.min(width, window.innerWidth)));
    window.addEventListener("resize", keepOnScreen);
    return () => window.removeEventListener("resize", keepOnScreen);
  }, [width]);

  // Escape never throws away work: with a recording inside, only the close button closes.
  useEffect(() => {
    if (!closable || holding || phase === "countdown") {
      return;
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        onClose();
      }
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [closable, holding, phase, onClose]);

  const requestClose = () => {
    if (!holding) {
      onClose();
      return;
    }
    void confirmAction(DISCARD_RECORDING).then((discard) => {
      if (discard) {
        onClose();
      }
    });
  };

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointer: { x: event.clientX, y: event.clientY }, start: position, last: position };
  };

  const moveDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const started = drag.current;
    if (started === null) {
      return;
    }
    const next = clamp(
      {
        x: started.start.x + event.clientX - started.pointer.x,
        y: started.start.y + event.clientY - started.pointer.y,
      },
      windowWidth,
    );
    started.last = next;
    setPosition(next);
  };

  const endDrag = () => {
    const finished = drag.current;
    drag.current = null;
    if (finished !== null) {
      savePosition(storageKey, finished.last);
    }
  };

  const recording = phase === "recording" || phase === "paused";
  const recorder = (
    <Stack gap="xs">
      <Recorder busy={sending} onSend={onSend} onPhaseChange={setPhase} />
      {onUpload !== undefined && (phase === "idle" || phase === "starting") && (
        <Group gap="xs">
          <FileButton
            onChange={(file) => {
              if (file !== null) {
                onUpload(file);
              }
            }}
            accept={accept}
          >
            {(buttonProps) => (
              <Button
                {...buttonProps}
                size="compact-sm"
                variant="subtle"
                leftSection={<Icons.upload size={ICON_SIZE.inline} />}
                loading={sending}
              >
                Upload a file instead
              </Button>
            )}
          </FileButton>
        </Group>
      )}
      {error !== null && error !== undefined && (
        <Alert color="red" title="Could not use the recording">
          {describeError(error)}
        </Alert>
      )}
    </Stack>
  );

  return (
    <Portal>
      <Paper
        role="dialog"
        aria-label={title}
        withBorder
        shadow="xl"
        className={classes.recordingWindow}
        style={{
          left: position.x,
          top: position.y,
          width: windowWidth,
          zIndex: Z_INDEX,
          maxHeight: `calc(100vh - ${position.y}px)`,
        }}
      >
        <Group
          justify="space-between"
          wrap="nowrap"
          px="md"
          className={classes.recordingWindowBar}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          style={{ height: HEADER_HEIGHT }}
        >
          <Group gap={8} wrap="nowrap" miw={0}>
            {recording && (
              <span className={classes.recorderDot} data-paused={phase === "paused" || undefined} aria-hidden />
            )}
            <Text fw={600} truncate>
              {title}
            </Text>
          </Group>
          {closable && (
            <CloseButton
              aria-label="Close"
              // The button must close the window, not start a drag.
              onPointerDown={(event) => event.stopPropagation()}
              onClick={requestClose}
            />
          )}
        </Group>
        <div className={classes.recordingWindowBody}>
          <UnsavedScopeContext value={scope}>
            <Stack gap="md">
              {hint !== undefined && (
                <Text size="sm" c="dimmed">
                  {hint}
                </Text>
              )}
              {recorderAt === "top" && recorder}
              <div className={classes.recordingScript}>{children}</div>
              {recorderAt === "bottom" && recorder}
            </Stack>
          </UnsavedScopeContext>
        </div>
      </Paper>
    </Portal>
  );
}
