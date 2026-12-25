import { Text } from "@mantine/core";

import { usePlanOneShotRequest } from "../../../api/generationRequests";
import { formatSeconds } from "../../../format";
import { Icons } from "../../../ui/icons";
import { toStatus } from "../../../ui/status";
import { CardSection } from "../../entities/CardSection";
import { RequestAudioRow, RequestLines, RequestPictureCard } from "../requestParts";
import { PartNotes, RegenerateButtons, VersionBadge, PartMissing, PartSection } from "./parts";
import type { ShotRef } from "./shotItem";
import classes from "./shot.module.css";
import { useShotRequest } from "./useShotData";

/**
 * The exact request the video model is asked for (the Generation planning step's part): the
 * route, the length and size, the pictures in order and the speech it copies. Code works it out,
 * so Generate costs nothing.
 */
export function ShotRequestTab({ projectId, shotRef }: { projectId: number; shotRef: ShotRef }) {
  const requests = useShotRequest(projectId, shotRef);
  const planOne = usePlanOneShotRequest(projectId);
  const entry = requests.entry;
  if (entry === null) {
    return (
      <PartMissing query={requests} what="the generation requests">
        <Text size="sm" c="dimmed">
          This shot has no request yet: its scene&apos;s shots are not planned.
        </Text>
      </PartMissing>
    );
  }
  const { request } = entry;
  const made = entry.status !== "not_planned";
  const refusal = planOne.isPending
    ? "Starting…"
    : !entry.can_run
      ? (entry.blocked_reason ?? "This shot's request cannot be planned now.")
      : entry.status === "planned"
        ? "The request is up to date."
        : null;

  return (
    <div className={classes.tab}>
      <PartSection
        title="Request"
        icon={Icons.run}
        status={toStatus(entry.status)}
        actions={
          <RegenerateButtons
            made={made}
            refusal={refusal}
            loading={planOne.isPending}
            onRun={() => planOne.mutate({ sceneId: shotRef.sceneId, shotId: shotRef.shotId })}
          />
        }
      >
        {request !== null && (
          <dl className={classes.facts}>
            <dt>Version</dt>
            <dd>
              <VersionBadge
                version={entry.version ? { ...entry.version, job_id: null } : null}
                codeNote="Planned by code from the shot's references and speech. No model was asked."
              />
            </dd>
            <dt>Length</dt>
            <dd>
              {request.target_seconds} s asked, {request.num_frames} frames ({formatSeconds(request.clip_seconds, 2)})
            </dd>
            <dt>Size</dt>
            <dd>
              {request.width}×{request.height}, {request.fps} fps
            </dd>
            <dt>Model</dt>
            <dd>{request.model}</dd>
          </dl>
        )}
        {request !== null && <RequestLines request={request} />}
        <PartNotes
          blocked={!entry.can_run ? entry.blocked_reason : null}
          outOfDate={entry.status === "out_of_date"}
          reasons={entry.reasons}
          failure={null}
          failureTitle=""
          extra={request?.notes ?? []}
        />
        {request === null && (
          <Text size="sm" c="dimmed">
            Not planned yet. It is planned by itself once the shot&apos;s pictures are chosen.
          </Text>
        )}
      </PartSection>
      {request !== null && request.pictures.length > 0 && (
        <CardSection title={`Pictures (${request.pictures.length})`} icon={Icons.characters}>
          <div className={classes.pictures}>
            {request.pictures.map((picture) => (
              <RequestPictureCard key={picture.order} picture={picture} />
            ))}
          </div>
        </CardSection>
      )}
      {request !== null && request.audios.length > 0 && (
        <CardSection title={`Speech (${request.audios.length})`} icon={Icons.speech}>
          {request.audios.map((audio) => (
            <RequestAudioRow key={audio.order} audio={audio} />
          ))}
        </CardSection>
      )}
    </div>
  );
}
