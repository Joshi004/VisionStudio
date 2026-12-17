import { Button, Group, Stack, Text } from "@mantine/core";

import type { FootagePreview as FootagePreviewData } from "../../api/footageFiles";
import { isJobActive } from "../../api/polling";
import { tokens } from "../../ui/theme";
import { StatusBadge } from "../../ui/status";

type FootagePreviewProps = {
  /** The newest preview of the piece, or null when none was made. */
  preview: FootagePreviewData | null;
  disabled: boolean;
  starting: boolean;
  onStart: () => void;
};

/**
 * The preview video of a ready piece (FTG-005): a button to draw 6 seconds of it the way it will
 * be laid over the shots, and the video once it exists.
 */
export function FootagePreview({ preview, disabled, starting, onStart }: FootagePreviewProps) {
  const active = isJobActive(preview);

  return (
    <Stack gap={4} align="flex-start">
      <Group gap="sm">
        <Button
          size="xs"
          variant="light"
          loading={starting || active}
          disabled={disabled}
          onClick={onStart}
        >
          Preview
        </Button>
        {preview?.status === "queued" && <StatusBadge status="queued" />}
        {preview?.status === "running" && <StatusBadge status="running" detail="Drawing the video" />}
      </Group>

      {preview?.status === "failed" && (
        <Text size="xs" c="red">
          The preview could not be drawn{preview.error !== null ? `: ${preview.error}` : "."}
        </Text>
      )}
      {preview?.status === "cancelled" && (
        <Text size="xs" c="dimmed">
          The preview was cancelled.
        </Text>
      )}

      {preview?.video_url != null && (
        <Stack gap={4} align="flex-start">
          {preview.out_of_date && (
            <Text size="xs" c="orange">
              This preview was drawn with other settings than a new one would be. Preview it
              again to see how it looks now.
            </Text>
          )}
          <video
            src={preview.video_url}
            controls
            muted
            preload="metadata"
            style={{
              display: "block",
              maxWidth: "100%",
              maxHeight: 360,
              aspectRatio: `${preview.width} / ${preview.height}`,
              background: tokens.stage,
            }}
          />
          {preview.warnings.map((text) => (
            <Text key={text} size="xs" c="orange">
              {text}
            </Text>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
