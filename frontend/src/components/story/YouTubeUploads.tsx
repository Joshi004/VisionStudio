import { Alert, Button, Group, Paper, Progress, Stack, Text } from "@mantine/core";

import type { YouTubeRetryRequest, YouTubeSendRequest, YouTubeUpload } from "../../api/youtube";
import { formatBytes } from "../../format";
import { confirmAction } from "../../ui/confirmAction";
import { EmptyState } from "../../ui/EmptyState";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { StatusBadge, toStatus } from "../../ui/status";
import { TimeAgo } from "../../ui/TimeAgo";

/** What an upload is doing, next to its status. */
const UPLOAD_WORDS: Record<YouTubeUpload["state"], string> = {
  uploading: "Sending",
  processing: "YouTube is processing it",
  finishing: "Setting thumbnail and captions",
  processed: "Uploaded",
  gave_up: "Uploaded, YouTube still processing",
  failed: "The upload failed",
};

/** Every upload of the project, newest first, with its progress, links and result (UX-023: its own tab). */
export function YouTubeUploads({
  uploads,
  retrying,
  retryError,
  onRetry,
  sending,
  sendError,
  onSend,
}: {
  uploads: YouTubeUpload[];
  retrying: YouTubeRetryRequest | null | undefined;
  retryError: string | null;
  onRetry: (request: YouTubeRetryRequest) => void;
  // The send-later request now being sent, or null.
  sending: YouTubeSendRequest | null | undefined;
  sendError: string | null;
  onSend: (request: YouTubeSendRequest) => void;
}) {
  // A send-later action asks first: it changes a video that is already on YouTube.
  const askToSend = async (upload: YouTubeUpload, step: "thumbnail" | "captions") => {
    const channelName = upload.channel_title ?? "the channel";
    const confirmed = await confirmAction({
      title: step === "captions" ? "Send the captions now?" : "Set the thumbnail again?",
      body: `${
        step === "captions"
          ? `The captions of render ${upload.render_number} will be uploaded to this video on ${channelName} as an English track.`
          : `The thumbnail chosen for this project now will be set on this video on ${channelName}.`
      } Nothing else about the video is changed.`,
      confirmLabel: step === "captions" ? "Send captions" : "Set thumbnail",
    });
    if (confirmed) {
      onSend({ uploadId: upload.id, step });
    }
  };
  if (uploads.length === 0) {
    return (
      <EmptyState
        icon={Icons.publish}
        title="Nothing uploaded yet"
        description="Each upload appears here with its progress, its links on YouTube and its thumbnail and captions."
      />
    );
  }
  return (
    <Stack gap="sm">
      {retryError !== null && (
        <Alert color="red" title="Could not retry">
          {retryError}
        </Alert>
      )}
      {sendError !== null && (
        <Alert color="red" title="Could not send it">
          {sendError}
        </Alert>
      )}
      {uploads.map((upload) => (
        <Paper key={upload.id} withBorder p="md">
          <UploadRow
            upload={upload}
            retrying={retrying?.uploadId === upload.id ? retrying : null}
            onRetry={(step) => onRetry({ uploadId: upload.id, step })}
            sendingStep={sending?.uploadId === upload.id ? sending.step : null}
            onSend={(step) => void askToSend(upload, step)}
          />
        </Paper>
      ))}
    </Stack>
  );
}

function UploadRow({
  upload,
  retrying,
  onRetry,
  sendingStep,
  onSend,
}: {
  upload: YouTubeUpload;
  // The retry now being sent for this upload, or null.
  retrying: YouTubeRetryRequest | null;
  onRetry: (step?: "thumbnail" | "captions") => void;
  // The step whose send-later request is being sent now, or null.
  sendingStep: "thumbnail" | "captions" | null;
  onSend: (step: "thumbnail" | "captions") => void;
}) {
  const finishing = upload.state === "finishing";
  // Offered on a processed upload; the captions one is left out while their own Retry is
  // shown, because both would do the same.
  const canSendThumbnail = upload.send_steps.includes("thumbnail");
  const canSendCaptions =
    upload.send_steps.includes("captions") &&
    !upload.retry_steps.includes("captions");
  const progress = upload.progress;
  const percent =
    progress !== null && progress.total_bytes > 0
      ? Math.min(100, (progress.sent_bytes / progress.total_bytes) * 100)
      : 0;
  const privacyDiffers =
    upload.privacy_applied !== null &&
    upload.privacy_sent !== null &&
    upload.privacy_applied !== upload.privacy_sent;
  return (
    <Stack gap={6}>
      <Group gap="xs" justify="space-between" wrap="nowrap" align="flex-start">
        <Text size="sm" fw={600} lineClamp={2}>
          {upload.title ?? `Render ${upload.render_number}`}
        </Text>
        <StatusBadge
          status={toStatus(upload.state)}
          label={upload.state === "gave_up" ? "Still processing" : undefined}
          detail={UPLOAD_WORDS[upload.state]}
        />
      </Group>
      <Text size="xs" c="dimmed">
        Render {upload.render_number} · {upload.channel_title ?? "a channel that was disconnected"} ·{" "}
        <TimeAgo time={upload.created_at} size="xs" c="inherit" />
        {upload.privacy_sent ? ` · asked for ${upload.privacy_sent}` : ""}
      </Text>
      {upload.state === "uploading" && (
        <Stack gap={2}>
          <Progress value={percent} size="sm" />
          <Text size="xs" c="dimmed">
            {progress !== null
              ? `${formatBytes(progress.sent_bytes)} of ${formatBytes(progress.total_bytes)} (${Math.round(percent)}%)`
              : (upload.job?.phase ?? "Waiting to start.")}
          </Text>
        </Stack>
      )}
      {upload.state === "processing" && (
        <Text size="xs" c="dimmed">
          The video is on YouTube. YouTube is processing it; this page updates
          by itself.
        </Text>
      )}
      {upload.state === "gave_up" && (
        <Text size="xs" c="dimmed">
          YouTube was still processing the video after 30 minutes, so the app
          stopped waiting. The video is on YouTube, but its thumbnail and
          captions have not been sent yet.
        </Text>
      )}
      {(finishing ||
        upload.state === "processed" ||
        upload.thumbnail_result !== null ||
        upload.captions_result !== null) && (
        <Stack gap={2}>
          <StepLine
            label="Thumbnail"
            doneText="Set on the video."
            result={upload.thumbnail_result}
            working={finishing && upload.sending_steps.includes("thumbnail")}
            canRetry={upload.retry_steps.includes("thumbnail")}
            retrying={retrying?.step === "thumbnail"}
            onRetry={() => onRetry("thumbnail")}
            sendLabel={canSendThumbnail ? "Set the thumbnail again" : null}
            sending={sendingStep === "thumbnail"}
            onSend={() => onSend("thumbnail")}
          />
          {upload.thumbnail_result?.status === "done" &&
            upload.thumbnail_result.from_snapshot === false &&
            !upload.thumbnail_result.later && (
              <Text size="xs" c="dimmed">
                The picture recorded when you pressed Upload had changed, so the
                thumbnail chosen now was set instead.
              </Text>
            )}
          <StepLine
            label="Captions"
            doneText="Uploaded as an English track."
            result={upload.captions_result}
            working={finishing && upload.sending_steps.includes("captions")}
            canRetry={upload.retry_steps.includes("captions")}
            retrying={retrying?.step === "captions"}
            onRetry={() => onRetry("captions")}
            sendLabel={canSendCaptions ? "Send captions now" : null}
            sending={sendingStep === "captions"}
            onSend={() => onSend("captions")}
          />
        </Stack>
      )}
      {upload.can_finish && (
        <Group>
          <Button
            size="xs"
            variant="light"
            onClick={() => onRetry()}
            loading={retrying !== null && retrying.step === undefined}
          >
            Finish the thumbnail and captions
          </Button>
        </Group>
      )}
      {upload.video_id && (
        <Group gap="xs">
          <Button
            component="a"
            href={`https://youtu.be/${upload.video_id}`}
            target="_blank"
            rel="noreferrer"
            variant="default"
            size="xs"
            rightSection={<Icons.external size={ICON_SIZE.inline} />}
          >
            Open on YouTube
          </Button>
          <Button
            component="a"
            href={`https://studio.youtube.com/video/${upload.video_id}/edit`}
            target="_blank"
            rel="noreferrer"
            variant="subtle"
            size="xs"
            rightSection={<Icons.external size={ICON_SIZE.inline} />}
          >
            Open in YouTube Studio
          </Button>
        </Group>
      )}
      {privacyDiffers && (
        <Alert color="yellow" title="YouTube used another visibility">
          <Text size="sm">
            You asked for {upload.privacy_sent}, but YouTube made the video{" "}
            {upload.privacy_applied}. Check it in YouTube Studio.
          </Text>
        </Alert>
      )}
      {upload.state === "failed" && (
        <Alert color="red" title="The upload failed">
          <Stack gap="xs">
            <Text size="sm">{upload.error ?? "The job failed."}</Text>
            {upload.video_id && (
              <Text size="xs" c="dimmed">
                The video is already on YouTube; retrying will not send it
                twice.
              </Text>
            )}
            {upload.can_retry && (
              <Group>
                <Button
                  size="xs"
                  onClick={() => onRetry()}
                  loading={retrying !== null && retrying.step === undefined}
                >
                  Retry
                </Button>
              </Group>
            )}
          </Stack>
        </Alert>
      )}
    </Stack>
  );
}

/** One line for the thumbnail or the captions step of an upload. */
function StepLine({
  label,
  doneText,
  result,
  working,
  canRetry,
  retrying,
  onRetry,
  sendLabel,
  sending,
  onSend,
}: {
  label: string;
  doneText: string;
  result: YouTubeUpload["thumbnail_result"];
  // The job is sending this step now (an earlier failure is being tried again, or it is being
  // sent again).
  working: boolean;
  canRetry: boolean;
  retrying: boolean;
  onRetry: () => void;
  // The text of the send-later button, or null when it is not offered.
  sendLabel: string | null;
  sending: boolean;
  onSend: () => void;
}) {
  let text: string;
  let color = "dimmed";
  if (working) {
    if (result === null) {
      text = "Being sent.";
    } else {
      text = result.status === "failed" ? "Retrying." : "Sending again.";
    }
  } else if (result === null) {
    text = "Not sent yet.";
  } else if (result.status === "done") {
    text = result.message ?? doneText;
  } else if (result.status === "skipped") {
    text = result.message ?? "Not sent.";
  } else {
    text = result.message ?? "It failed.";
    color = "red";
  }
  return (
    <Group gap="xs">
      <Text size="xs" fw={500}>
        {label}:
      </Text>
      <Text size="xs" c={color}>
        {text}
      </Text>
      {!working && result?.later && result.at && (
        <Text size="xs" c="dimmed">
          Sent later, <TimeAgo time={result.at} size="xs" c="inherit" />.
        </Text>
      )}
      {canRetry && (
        <Button size="compact-xs" onClick={onRetry} loading={retrying}>
          Retry
        </Button>
      )}
      {sendLabel !== null && (
        <Button
          size="compact-xs"
          variant="light"
          onClick={onSend}
          loading={sending}
        >
          {sendLabel}
        </Button>
      )}
    </Group>
  );
}
