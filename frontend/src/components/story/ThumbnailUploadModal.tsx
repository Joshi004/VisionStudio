import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Alert, Button, Group, List, Modal, Stack, Text } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";

import type { ThumbnailCrop } from "../../api/thumbnails";
import { tint, tokens } from "../../ui/theme";

/** The picture being placed: its address and its own size in pixels. */
export type CropSource = { url: string; width: number; height: number };

type ThumbnailUploadModalProps = {
  source: CropSource;
  /** The finished thumbnail's size (1280 x 720, or 720 x 1280 for a portrait project). */
  targetWidth: number;
  targetHeight: number;
  /** Where the crop starts; the middle when null. */
  initial?: ThumbnailCrop;
  title: string;
  confirmLabel: string;
  pending: boolean;
  onConfirm: (crop: ThumbnailCrop) => void;
  onClose: () => void;
};

/** The tallest the picture is shown, so a tall upload still fits on the screen. */
const MAX_VIEW_HEIGHT = 420;
/** How far an arrow key moves the crop, as a share of the way it can move. */
const KEY_STEP = 0.05;
/** Warn when more than this share of a side is cropped away, or the picture is enlarged by more. */
const WARN_CROP_SHARE = 0.25;
const WARN_ENLARGE_SHARE = 0.25;

/** Which side the crop moves along, and how much of the picture it keeps on that side. */
function fitOf(source: CropSource, targetWidth: number, targetHeight: number) {
  // The picture is scaled until it covers the thumbnail, then the overflow is cropped away.
  const scale = Math.max(targetWidth / source.width, targetHeight / source.height);
  const keptX = targetWidth / (source.width * scale);
  const keptY = targetHeight / (source.height * scale);
  const axis: "x" | "y" | null = keptX < 0.999 ? "x" : keptY < 0.999 ? "y" : null;
  return { scale, keptX, keptY, axis };
}

/** What the owner should know about the fit, said the same way the server says it. */
function fitWarnings(
  fit: ReturnType<typeof fitOf>,
  targetWidth: number,
  targetHeight: number,
): string[] {
  const size = `${targetWidth} x ${targetHeight}`;
  const warnings: string[] = [];
  if (1 - fit.keptX > WARN_CROP_SHARE) {
    warnings.push(
      `About ${Math.round((1 - fit.keptX) * 100)}% of the picture's width is cropped away to fit ${size}.`,
    );
  }
  if (1 - fit.keptY > WARN_CROP_SHARE) {
    warnings.push(
      `About ${Math.round((1 - fit.keptY) * 100)}% of the picture's height is cropped away to fit ${size}.`,
    );
  }
  if (fit.scale > 1 + WARN_ENLARGE_SHARE) {
    warnings.push(
      `The picture is smaller than ${size} and is enlarged by ${Math.round((fit.scale - 1) * 100)}%, so it may look soft.`,
    );
  }
  return warnings;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Places the crop of a picture the owner brought. The whole picture is shown with a frame the
 * shape of the thumbnail over it; what is outside the frame is dimmed and cut away. The picture
 * always covers the thumbnail, so the frame moves along one side only: left and right for a wide
 * picture, up and down for a tall one. Drag it, or focus it and use the arrow keys. The preview
 * below shows the thumbnail as it will be made (the app draws exactly this crop).
 */
export function ThumbnailUploadModal({
  source,
  targetWidth,
  targetHeight,
  initial,
  title,
  confirmLabel,
  pending,
  onConfirm,
  onClose,
}: ThumbnailUploadModalProps) {
  const fit = fitOf(source, targetWidth, targetHeight);
  const [position, setPosition] = useState(() => {
    const saved = fit.axis === "x" ? initial?.cropX : fit.axis === "y" ? initial?.cropY : null;
    return saved ?? 0.5;
  });
  const drag = useRef<{ pointer: number; start: number; origin: number } | null>(null);
  const { ref: boxRef, width: boxWidth } = useElementSize<HTMLDivElement>();

  // The picture's size on screen: the box's width, unless that makes it too tall.
  const viewWidth = Math.min(boxWidth, (MAX_VIEW_HEIGHT * source.width) / source.height);
  const viewHeight = (viewWidth * source.height) / source.width;
  const frameWidth = viewWidth * fit.keptX;
  const frameHeight = viewHeight * fit.keptY;
  const travel = fit.axis === "x" ? viewWidth - frameWidth : viewHeight - frameHeight;
  const frameLeft = fit.axis === "x" ? travel * position : 0;
  const frameTop = fit.axis === "y" ? travel * position : 0;

  const crop: ThumbnailCrop = {
    cropX: fit.axis === "x" ? position : null,
    cropY: fit.axis === "y" ? position : null,
  };
  const warnings = fitWarnings(fit, targetWidth, targetHeight);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (fit.axis === null) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointer: event.pointerId,
      start: fit.axis === "x" ? event.clientX : event.clientY,
      origin: position,
    };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (current === null || current.pointer !== event.pointerId || travel <= 0) return;
    const now = fit.axis === "x" ? event.clientX : event.clientY;
    setPosition(clamp(current.origin + (now - current.start) / travel));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const back = fit.axis === "x" ? "ArrowLeft" : "ArrowUp";
    const forward = fit.axis === "x" ? "ArrowRight" : "ArrowDown";
    if (event.key === back || event.key === forward) {
      event.preventDefault();
      setPosition((now) => clamp(now + (event.key === forward ? KEY_STEP : -KEY_STEP)));
    }
  }

  return (
    <Modal opened onClose={onClose} title={title} size="lg">
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          {fit.axis === null
            ? `Your picture is already the thumbnail's shape. It is resized to ${targetWidth} x ${targetHeight} and nothing is cut away.`
            : `Drag the frame ${fit.axis === "x" ? "left or right" : "up or down"} to choose what the thumbnail keeps. What is dimmed is cut away. The finished thumbnail is ${targetWidth} x ${targetHeight}.`}
        </Text>

        <div ref={boxRef} style={{ width: "100%" }}>
          {viewWidth > 0 && (
            <div
              style={{
                position: "relative",
                width: viewWidth,
                height: viewHeight,
                margin: "0 auto",
                overflow: "hidden",
                borderRadius: 4,
                background: tokens.stage,
                userSelect: "none",
              }}
            >
              <img
                src={source.url}
                alt="Your picture"
                draggable={false}
                style={{ width: "100%", height: "100%", display: "block" }}
              />
              <div
                role="slider"
                tabIndex={fit.axis === null ? -1 : 0}
                aria-label="The thumbnail's crop"
                aria-orientation={fit.axis === "y" ? "vertical" : "horizontal"}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(position * 100)}
                aria-disabled={fit.axis === null}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
                onKeyDown={onKeyDown}
                style={{
                  position: "absolute",
                  left: frameLeft,
                  top: frameTop,
                  width: frameWidth,
                  height: frameHeight,
                  border: `2px solid ${tokens.onStage}`,
                  // Everything outside the frame is dimmed.
                  boxShadow: `0 0 0 9999px ${tint(tokens.stage, 55)}`,
                  cursor:
                    fit.axis === "x" ? "ew-resize" : fit.axis === "y" ? "ns-resize" : "default",
                  touchAction: "none",
                  boxSizing: "border-box",
                }}
              />
            </div>
          )}
        </div>

        <Stack gap={4}>
          <Text size="xs" c="dimmed">
            The thumbnail
          </Text>
          <div
            role="img"
            aria-label="Preview of the thumbnail"
            style={{
              width: targetWidth >= targetHeight ? 240 : 135,
              aspectRatio: `${targetWidth} / ${targetHeight}`,
              borderRadius: 4,
              backgroundColor: tokens.stage,
              backgroundImage: `url("${source.url}")`,
              backgroundSize: "cover",
              // A percentage here places the picture exactly as the server's crop does.
              backgroundPosition: `${(crop.cropX ?? 0.5) * 100}% ${(crop.cropY ?? 0.5) * 100}%`,
            }}
          />
        </Stack>

        {warnings.length > 0 && (
          <Alert color="yellow" title="Good to know">
            <List size="sm">
              {warnings.map((warning) => (
                <List.Item key={warning}>{warning}</List.Item>
              ))}
            </List>
          </Alert>
        )}

        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button loading={pending} onClick={() => onConfirm(crop)}>
            {confirmLabel}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
