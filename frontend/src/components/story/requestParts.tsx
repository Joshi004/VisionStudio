import { Badge, Group, Stack, Text } from "@mantine/core";

import type { GenerationRequestEntry, RequestAudio, RequestPicture } from "../../api/generationRequests";
import { formatSeconds } from "../../format";
import { AudioPlayer } from "../../ui/media";
import { ReferencePictureCard } from "./ReferencePictureCard";
import { pictureLabel } from "./referencePictureFormat";

/*
 * The parts of a shot's generation request (the Generation planning step and the shot
 * inspector's Request tab, UX-020): how it is made, its pictures and its speech.
 */

const ROUTE_LABELS: Record<string, string> = {
  reference: "Reference clip (pictures and speech)",
  text: "Text clip (no pictures)",
  first_frame: "Continuation clip (first frame, no other pictures)",
};

/** One picture of the request. A character is shown at 2:3 and a place at 16:9. */
export function RequestPictureCard({ picture }: { picture: RequestPicture }) {
  if (picture.kind === "anchor") {
    // The last frame of the shot before: it is cut from that shot's selected take when this
    // shot is generated, so there is no picture to show yet.
    return (
      <Stack gap={2} w={160}>
        <Text size="xs" c="dimmed">
          Cut from the selected take when the shot is generated.
        </Text>
        <Text size="xs" style={{ wordBreak: "break-word" }}>
          &lt;{picture.label}&gt; {picture.subject_name}
        </Text>
      </Stack>
    );
  }
  return (
    <ReferencePictureCard
      picture={picture}
      caption={
        <>
          &lt;{picture.label}&gt; {pictureLabel(picture)}
        </>
      }
    />
  );
}

/** One dialogue audio of the request: who says it, when it starts, and a player. */
export function RequestAudioRow({ audio }: { audio: RequestAudio }) {
  return (
    <Stack gap={2}>
      <Group gap="xs">
        <Badge variant="light" color="gray" style={{ textTransform: "none" }}>
          &lt;{audio.label}&gt;
        </Badge>
        <Text size="sm">
          {audio.speaker_id}: &ldquo;{audio.text}&rdquo;
        </Text>
        {!audio.speaker_visible && (
          <Badge variant="light" color="grape">
            unseen speaker
          </Badge>
        )}
        <Badge variant="light" color="gray" style={{ textTransform: "none" }}>
          {audio.marker}
        </Badge>
      </Group>
      <Text size="xs" c="dimmed">
        Starts {formatSeconds(audio.starts_in_shot_seconds, 2)} into the shot, lasts{" "}
        {formatSeconds(audio.duration_s, 2)}.
      </Text>
      {audio.url !== null ? (
        <div style={{ maxWidth: 420 }}>
          <AudioPlayer src={audio.url} duration={audio.duration_s} variant="compact" label="The speech the shot hears" />
        </div>
      ) : (
        <Text size="xs" c="red">
          The speech file is no longer stored.
        </Text>
      )}
    </Stack>
  );
}

/** How the request is made: the route and endpoint, the pictures and audios, a continuation, the cuts. */
export function RequestLines({ request }: { request: NonNullable<GenerationRequestEntry["request"]> }) {
  return (
    <>
      <Text size="xs" c="dimmed">
        {ROUTE_LABELS[request.route] ?? request.route}: {request.endpoint}
        ; {request.pictures.length}{" "}
        {request.pictures.length === 1 ? "picture" : "pictures"},{" "}
        {request.audios.length}{" "}
        {request.audios.length === 1 ? "audio" : "audios"}
      </Text>
    {request.anchor != null && (
      <Text size="xs" c="dimmed">
        Continues {request.anchor.from_shot_id}: the last frame of its
        selected take is{" "}
        {request.anchor.use === "first_frame"
          ? "this clip's first frame"
          : `one more reference picture (Picture ${request.anchor.picture_order})`}
        .
      </Text>
    )}
    {request.exchange != null && (
      <Text size="xs" c="dimmed">
        Rapid exchange, cut at each line:{" "}
        {request.exchange.cuts
          .map(
            (cut) =>
              `Shot ${cut.shot} at ${formatSeconds(cut.at_s, 2)} (Audio ${cut.audio}, ${cut.speaker_id})`,
          )
          .join("; ")}
        .
      </Text>
    )}
    </>
  );
}
