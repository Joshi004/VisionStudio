import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { CloseButton, Group, Paper, Portal, Text } from "@mantine/core";

type Position = { x: number; y: number };

type FloatingWindowProps = {
  opened: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Where the last position is remembered, so the window opens where it was left. */
  storageKey: string;
  /** Width in pixels. It is never wider than the screen. */
  width?: number;
  /** False while the window must not be closed (a recording is being sent). */
  closable?: boolean;
};

const DEFAULT_WIDTH = 640;
const DEFAULT_TOP = 56;
const HEADER_HEIGHT = 44;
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
 * A window that floats over the page and can be dragged by its title bar to any place on the
 * screen. Unlike a modal it has no dimmed backdrop, so the page behind stays visible and usable
 * (for reading a script while recording). The last position is remembered in the browser.
 */
export function FloatingWindow(props: FloatingWindowProps) {
  if (!props.opened) {
    return null;
  }
  return <OpenWindow {...props} />;
}

function OpenWindow({
  onClose,
  title,
  children,
  storageKey,
  width = DEFAULT_WIDTH,
  closable = true,
}: FloatingWindowProps) {
  const windowWidth = Math.min(width, window.innerWidth);
  const [position, setPosition] = useState<Position>(() =>
    clamp(
      readSavedPosition(storageKey) ?? {
        x: (window.innerWidth - windowWidth) / 2,
        y: DEFAULT_TOP,
      },
      windowWidth,
    ),
  );
  // Where the pointer and the window were when a drag started, and where the window is now.
  // Null when not dragging.
  const drag = useRef<{
    pointer: Position;
    start: Position;
    last: Position;
  } | null>(null);

  // A smaller browser window must not leave this one out of reach.
  useEffect(() => {
    const keepOnScreen = () =>
      setPosition((current) =>
        clamp(current, Math.min(width, window.innerWidth)),
      );
    window.addEventListener("resize", keepOnScreen);
    return () => window.removeEventListener("resize", keepOnScreen);
  }, [width]);

  useEffect(() => {
    if (!closable) {
      return;
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [closable, onClose]);

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointer: { x: event.clientX, y: event.clientY },
      start: position,
      last: position,
    };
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

  return (
    <Portal>
      <Paper
        role="dialog"
        aria-label={title}
        withBorder
        shadow="xl"
        radius="md"
        style={{
          position: "fixed",
          left: position.x,
          top: position.y,
          width: windowWidth,
          zIndex: Z_INDEX,
          display: "flex",
          flexDirection: "column",
          maxHeight: `calc(100vh - ${position.y}px)`,
          overflow: "hidden",
        }}
      >
        <Group
          justify="space-between"
          wrap="nowrap"
          px="md"
          bg="var(--mantine-color-default-hover)"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          style={{
            height: HEADER_HEIGHT,
            flexShrink: 0,
            cursor: "grab",
            touchAction: "none",
            userSelect: "none",
            borderBottom: "1px solid var(--mantine-color-default-border)",
          }}
        >
          <Text fw={600} truncate>
            {title}
          </Text>
          {closable && (
            <CloseButton
              aria-label="Close"
              // The button must close the window, not start a drag.
              onPointerDown={(event) => event.stopPropagation()}
              onClick={onClose}
            />
          )}
        </Group>
        <div style={{ padding: "var(--mantine-spacing-md)", overflowY: "auto" }}>
          {children}
        </div>
      </Paper>
    </Portal>
  );
}
