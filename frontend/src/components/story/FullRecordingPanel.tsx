import { useState } from "react";
import { Alert, Button, FileButton, Group, Paper, Stack, Text } from "@mantine/core";

import { describeError } from "../../api/errors";
import { ErrorState } from "../../ui/ErrorState";
import {
  PREVIEW_SPAN_S,
  recordingExcerptUrl,
  useDecideBoundary,
  useFullRecording,
  useKeepAllBoundaries,
  useRetryFullRecording,
  useRetryPatch,
  useSplicePatches,
  useUploadFullRecording,
  useUploadPatch,
  type FullRecordingState,
  type FullScript,
  type PatchRegion,
  type RecordingOrigin,
  type SceneBoundary,
} from "../../api/voiceRecordings";
import { BoundaryCutModal } from "./BoundaryCutModal";
import { FullRecordingWindow, PatchRecordingWindow } from "./recordingWindows";
import classes from "./speech.module.css";
import { formatClock, formatSeconds } from "../../format";
import { StatusBadge, toStatus } from "../../ui/status";
import { RECORDING_ACCEPT } from "./recordingFiles";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";
import { AudioPlayer } from "../../ui/media";
import { Disclosure } from "../../ui/Disclosure";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { SectionHeader } from "../../ui/PageHeader";
import { panelHelp } from "../../help";
import { SkeletonRows } from "../../ui/Skeletons";

/** Transcribing a recording again is one job on the remote server. */
const TRANSCRIBE_COST: Cost = { remoteJobs: 1, remoteUnit: "transcription" };

type FullRecordingPanelProps = {
  projectId: number;
};

type RecordingStage = FullRecordingState["stage"] | NonNullable<PatchRegion["patch_stage"]>;

/** What a recording or a part is doing, in words: the detail next to its status. */
function stageWords(stage: RecordingStage): string {
  switch (stage) {
    case "transcribing":
      return "Being transcribed";
    case "transcription_failed":
      return "Transcription failed";
    case "refused":
      return "Refused";
    case "tight":
      return "Tight scene boundaries";
    case "splitting":
      return "Being split into scenes";
    case "split_failed":
      return "Not split";
    case "split":
      return "Split into scenes";
    case "accepted":
      return "Accepted";
  }
}

/** A recording's or a part's status, with its stage's words on hover. */
function StageBadge({ stage }: { stage: RecordingStage }) {
  const status = toStatus(stage, "recording");
  // Running and done say what exactly on hover; a failure or a wait names its own cause.
  const plain = status === "running" || status === "done";
  return <StatusBadge status={status} label={plain ? undefined : stageWords(stage)} detail={plain ? stageWords(stage) : undefined} />;
}

/** "Scene 3", from the script's own numbering. */
function sceneName(script: FullScript, sceneId: string): string {
  const position = script.scenes.findIndex(
    (scene) => scene.scene_id === sceneId,
  );
  if (position < 0) {
    return "a scene";
  }
  return `Scene ${script.scenes[position].index ?? position + 1}`;
}

function regionKey(region: PatchRegion): string {
  return `${region.first_word}-${region.last_word}`;
}

/** The element id of a part's row, so a tight scene change can point at it. */
function partRowId(region: PatchRegion): string {
  return `recording-part-${regionKey(region)}`;
}

/** "Scene 3 to Scene 4": the scene changes a part covers. */
function regionTitle(script: FullScript, region: PatchRegion): string {
  const first = region.boundaries[0];
  const last = region.boundaries[region.boundaries.length - 1];
  if (first === undefined || last === undefined) {
    return "this part";
  }
  return `${sceneName(script, first.after_scene_id)} to ${sceneName(
    script,
    last.before_scene_id,
  )}`;
}

/** The part of the recording that fixes a boundary, when it has one. */
function regionOf(
  newest: FullRecordingState,
  boundary: SceneBoundary,
): PatchRegion | undefined {
  return newest.regions.find((region) =>
    region.boundaries.some(
      (item) =>
        item.after_scene_id === boundary.after_scene_id &&
        item.before_scene_id === boundary.before_scene_id,
    ),
  );
}

type TightBoundaryCardProps = {
  projectId: number;
  recordingId: number;
  script: FullScript;
  boundary: SceneBoundary;
  /** False while the recording cannot take decisions (it is being split, for example). */
  canDecide: boolean;
  /** The part of the recording that fixes this boundary (REC-006), listed under "Parts to record again". */
  region: PatchRegion | undefined;
  partTitle: string | null;
};

/**
 * One tight scene boundary (REC-005): the words around it, a player for the two seconds either
 * side of where it is cut now, and the owner's choices: keep it as is (cut in the middle of the
 * pause), or set the cut point by hand. A decision can be changed later.
 */
function TightBoundaryCard({
  projectId,
  recordingId,
  script,
  boundary,
  canDecide,
  region,
  partTitle,
}: TightBoundaryCardProps) {
  const decide = useDecideBoundary(projectId, recordingId);
  const [cutOpen, setCutOpen] = useState(false);
  const title = `${sceneName(script, boundary.after_scene_id)} to ${sceneName(
    script,
    boundary.before_scene_id,
  )}`;
  const badge =
    boundary.decision === null ? (
      <StatusBadge status="to_review" />
    ) : boundary.decision === "keep" ? (
      <StatusBadge status="accepted" label="Kept as is" />
    ) : (
      <StatusBadge
        status="accepted"
        label={`Cut at ${formatSeconds(boundary.decision_cut_s ?? boundary.final_cut_s, 3)}`}
      />
    );

  return (
    <Paper withBorder p="xs" radius="sm">
      <Stack gap={4}>
        <Group gap="xs" align="center">
          <Text size="xs" fw={600}>
            {title}, pause {Math.round(boundary.pause_s * 1000)} ms
          </Text>
          {badge}
        </Group>
        <Text className={classes.boundaryWords}>
          …{boundary.before_words}
          <span className={classes.boundaryCut} aria-label="the scene change">
            |
          </span>
          {boundary.after_words}…
        </Text>
        {boundary.reasons.map((reason, index) => (
          <Text key={`${index}:${reason}`} size="xs" c="yellow">
            {reason}
          </Text>
        ))}
        <AudioPlayer
          src={recordingExcerptUrl(
            projectId,
            recordingId,
            Math.max(0, boundary.final_cut_s - PREVIEW_SPAN_S),
            boundary.final_cut_s + PREVIEW_SPAN_S,
          )}
          variant="compact"
          label="The recording around the cut"
        />
        <Group gap="xs">
          <Button
            size="compact-xs"
            variant="default"
            loading={decide.isPending && decide.variables?.decision === "keep"}
            disabled={
              !canDecide || decide.isPending || boundary.decision === "keep"
            }
            onClick={() =>
              decide.mutate({
                afterSceneId: boundary.after_scene_id,
                beforeSceneId: boundary.before_scene_id,
                decision: "keep",
              })
            }
          >
            Keep as is
          </Button>
          <Button
            size="compact-xs"
            variant="default"
            disabled={!canDecide || decide.isPending}
            onClick={() => {
              decide.reset();
              setCutOpen(true);
            }}
          >
            Set the cut point
          </Button>
          {region !== undefined && partTitle !== null && (
            <Button
              size="compact-xs"
              variant="subtle"
              title="The part to record again that covers this scene change"
              onClick={() =>
                document
                  .getElementById(partRowId(region))
                  ?.scrollIntoView({ behavior: "smooth", block: "center" })
              }
            >
              Or record it again: {partTitle}
            </Button>
          )}
        </Group>
        {region?.patch_stage != null && region.patch_message != null && (
          <Text
            size="xs"
            c={region.patch_stage === "accepted" ? "teal" : "dimmed"}
          >
            {stageWords(region.patch_stage)}: {region.patch_message}
          </Text>
        )}
        {decide.isError && !cutOpen && (
          <Alert color="red" title="Could not save the decision">
            {describeError(decide.error)}
          </Alert>
        )}
      </Stack>
      <BoundaryCutModal
        opened={cutOpen}
        onClose={() => setCutOpen(false)}
        projectId={projectId}
        recordingId={recordingId}
        boundary={boundary}
        title={title}
        saving={decide.isPending}
        error={decide.error}
        onSave={(cutS) =>
          decide.mutate(
            {
              afterSceneId: boundary.after_scene_id,
              beforeSceneId: boundary.before_scene_id,
              decision: "cut_at",
              cutS,
            },
            { onSuccess: () => setCutOpen(false) },
          )
        }
      />
    </Paper>
  );
}

type TightBoundariesProps = {
  projectId: number;
  script: FullScript;
  newest: FullRecordingState;
};

type PartRowProps = {
  script: FullScript;
  region: PatchRegion;
  /** The share of words a recording should match, in percent; a patch below it gets a warning. */
  threshold: number | null;
  canPatch: boolean;
  uploading: boolean;
  retrying: boolean;
  onRecord: () => void;
  onUpload: (file: File) => void;
  onRetry: (patchId: number) => void;
};

/** One part to record again (REC-006), with the state of the newest patch recorded for it. */
function PartRow({
  script,
  region,
  threshold,
  canPatch,
  uploading,
  retrying,
  onRecord,
  onUpload,
  onRetry,
}: PartRowProps) {
  return (
    <Paper withBorder p="xs" radius="sm" id={partRowId(region)}>
      <Stack gap={4}>
        <Group gap="xs" align="center">
          <Text size="xs" fw={600}>
            {regionTitle(script, region)}
          </Text>
          {region.patch_stage != null && (
            <StageBadge stage={region.patch_stage} />
          )}
        </Group>
        <Text size="xs" lineClamp={2}>
          {region.parts.join(" | ")}
        </Text>
        {region.patch_message != null && (
          <Text
            size="xs"
            c={
              region.patch_stage === "refused" ||
              region.patch_stage === "transcription_failed"
                ? "red"
                : "dimmed"
            }
          >
            {region.patch_message}
          </Text>
        )}
        {region.patch_stage === "accepted" &&
          region.patch_match_percent !== null &&
          threshold !== null &&
          region.patch_match_percent < threshold && (
            <Text size="xs" c="yellow">
              Only {region.patch_match_percent}% of this part's words matched
              what was heard ({threshold}% expected). Listen to it before you
              splice it in.
            </Text>
          )}
        <Group gap="xs">
          <Button
            size="compact-xs"
            leftSection={<Icons.record size={ICON_SIZE.inline} />}
            disabled={!canPatch}
            onClick={onRecord}
          >
            {region.patch_id === null ? "Record this part" : "Record it again"}
          </Button>
          <FileButton
            onChange={(file) => {
              if (file !== null) {
                onUpload(file);
              }
            }}
            accept={RECORDING_ACCEPT}
          >
            {(props) => (
              <Button
                {...props}
                size="compact-xs"
                variant="default"
                loading={uploading}
                disabled={!canPatch}
              >
                Upload this part
              </Button>
            )}
          </FileButton>
          {region.patch_stage === "transcription_failed" &&
            region.patch_id !== null && (
              <Button
                size="compact-xs"
                variant="default"
                loading={retrying}
                disabled={!canPatch}
                onClick={() => onRetry(region.patch_id as number)}
                rightSection={<CostIcon cost={TRANSCRIBE_COST} size={12} />}
              >
                Retry
              </Button>
            )}
        </Group>
      </Stack>
    </Paper>
  );
}

/**
 * Every tight boundary of the newest full recording, with "Keep all as is" while any is
 * undecided (REC-005). They stay listed once decided, and after the split, so that a decision
 * can be changed: a changed decision splits again, and only the two scenes either side of that
 * cut get new takes.
 *
 * A tight boundary can also be fixed by recording a short part of the text again (REC-006). The
 * parts are listed together, so they can all be recorded in one sitting; each is transcribed and
 * checked on its own, and "Splice in N patches" makes one new version of the recording that holds
 * every accepted part.
 */
function TightBoundaries({ projectId, script, newest }: TightBoundariesProps) {
  const keepAll = useKeepAllBoundaries(projectId, newest.recording_id);
  const sendPatch = useUploadPatch(projectId, newest.recording_id);
  const sendFile = useUploadPatch(projectId, newest.recording_id);
  const splice = useSplicePatches(projectId, newest.recording_id);
  const retryPatch = useRetryPatch(projectId, newest.recording_id);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const tight = newest.boundaries.filter((boundary) => boundary.tight);
  // A fast reader leaves little pause: recording again with a clear pause is the better fix.
  const mostlyTight = tight.length * 2 > newest.boundaries.length;
  const openRegion =
    newest.regions.find((region) => regionKey(region) === openKey) ?? null;
  const count = newest.accepted_patch_count;

  function send(
    region: PatchRegion,
    origin: RecordingOrigin,
    file: Blob,
    done?: () => void,
  ) {
    const mutation = origin === "upload" ? sendFile : sendPatch;
    mutation.mutate(
      {
        firstWord: region.first_word,
        lastWord: region.last_word,
        origin,
        file,
      },
      { onSuccess: done },
    );
  }

  return (
    <Stack gap="xs">
      {mostlyTight && (
        <Text size="xs" c="orange">
          Most of the scene changes are tight. It is probably quicker to record the whole video
          again and pause clearly at every pause sign.
        </Text>
      )}
      {newest.open_count > 0 && (
        <Group>
          <Button
            size="compact-xs"
            loading={keepAll.isPending}
            disabled={!newest.can_decide}
            onClick={() => keepAll.mutate()}
          >
            Keep all as is
          </Button>
        </Group>
      )}
      {tight.map((boundary) => {
        const region = regionOf(newest, boundary);
        return (
          <TightBoundaryCard
            key={`${boundary.after_scene_id}/${boundary.before_scene_id}`}
            projectId={projectId}
            recordingId={newest.recording_id}
            script={script}
            boundary={boundary}
            canDecide={newest.can_decide}
            region={region}
            partTitle={region === undefined ? null : regionTitle(script, region)}
          />
        );
      })}
      {newest.regions.length > 0 && (
        <Stack gap="xs">
          <Text size="xs" fw={600} mt="xs">
            Parts to record again
          </Text>
          {newest.regions.map((region) => (
            <PartRow
              key={regionKey(region)}
              script={script}
              region={region}
              threshold={newest.threshold}
              canPatch={newest.can_patch}
              uploading={sendFile.isPending}
              retrying={retryPatch.isPending}
              onRecord={() => {
                sendPatch.reset();
                sendFile.reset();
                setOpenKey(regionKey(region));
              }}
              onUpload={(file) => send(region, "upload", file)}
              onRetry={(patchId) =>
                confirmThen(
                  {
                    title: "Retry the transcription of this part?",
                    body: "The remote server transcribes the recording of this part again.",
                    cost: TRANSCRIBE_COST,
                    confirmLabel: "Retry",
                  },
                  () => retryPatch.mutate(patchId),
                )
              }
            />
          ))}
          <Group gap="xs" align="center">
            <Button
              size="compact-xs"
              loading={splice.isPending || newest.splice_stage === "splicing"}
              disabled={!newest.can_splice}
              onClick={() => splice.mutate()}
            >
              {`Splice in ${count} ${count === 1 ? "patch" : "patches"}`}
            </Button>
            <Text size="xs" c="dimmed">
              {count === 0
                ? "No part is accepted yet."
                : `${count} ${count === 1 ? "part is" : "parts are"} accepted.`}
            </Text>
          </Group>
          {newest.splice_stage === "splicing" && (
            <Text size="xs" c="dimmed">
              The parts are being spliced into a new version of the recording.
            </Text>
          )}
          {newest.splice_stage === "splice_failed" && (
            <Text size="xs" c="red">
              The parts could not be spliced in: {newest.splice_error}
            </Text>
          )}
        </Stack>
      )}
      {openRegion !== null && (
        <PatchRecordingWindow
          opened
          onClose={() => setOpenKey(null)}
          region={openRegion}
          title={regionTitle(script, openRegion)}
          sending={sendPatch.isPending || sendFile.isPending}
          error={sendPatch.error ?? sendFile.error}
          onSend={(recording) =>
            send(openRegion, "browser", recording, () => setOpenKey(null))
          }
          onUpload={(file) =>
            send(openRegion, "upload", file, () => setOpenKey(null))
          }
        />
      )}
    </Stack>
  );
}

/**
 * Recording the whole video in one flow (REC-004): the person records it in the browser or
 * uploads a file, the app transcribes it, finds the scene boundaries and, once every tight
 * boundary is decided (REC-005), splits it into one take for each scene. This panel shows where
 * the newest full recording stands and lists the tight boundaries, to keep or to cut by hand.
 */
export function FullRecordingPanel({ projectId }: FullRecordingPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching } = useFullRecording(projectId, true);
  // Two mutations so that each one's error shows where the person is looking.
  const sendFile = useUploadFullRecording(projectId);
  const sendRecording = useUploadFullRecording(projectId, { errorShownInline: true });
  const retry = useRetryFullRecording(projectId);
  const [recordingOpen, setRecordingOpen] = useState(false);

  const sending = sendFile.isPending || sendRecording.isPending;
  const script = data?.script;
  const newest = data?.newest ?? null;
  const canRecord =
    script !== undefined && script.blocked_reason === null && !sending;

  function send(origin: RecordingOrigin, file: Blob, done?: () => void) {
    if (script === undefined) {
      return;
    }
    const mutation = origin === "upload" ? sendFile : sendRecording;
    mutation.mutate(
      { scriptKey: script.script_key, origin, file },
      { onSuccess: done },
    );
  }

  const help = panelHelp("full_recording");
  const openTight = newest?.open_count ?? 0;
  const partsWaiting = (newest?.regions ?? []).filter(
    (region) => region.patch_stage !== null && region.patch_stage !== "accepted",
  ).length;

  return (
    <Paper withBorder p="sm">
      <Stack gap="xs">
        <SectionHeader
          level="card"
          title="Whole-video recording"
          info={help?.about}
          badge={newest !== null ? <StageBadge stage={newest.stage} /> : undefined}
          description={
            newest !== null
              ? `Version ${newest.version}, ${formatClock(newest.duration_s)}${newest.origin === "upload" ? ", uploaded" : ""}`
              : help?.summary
          }
          actions={
            <>
              {newest?.can_retry === true && (
                <Button
                  size="compact-sm"
                  variant="default"
                  loading={retry.isPending}
                  onClick={() =>
                    // Splitting runs here; transcribing again is a job on the remote server.
                    newest.stage === "split_failed"
                      ? retry.mutate(newest.recording_id)
                      : confirmThen(
                          {
                            title: "Retry the transcription?",
                            body: "The remote server transcribes the whole recording again, then it is split into its parts.",
                            cost: TRANSCRIBE_COST,
                            confirmLabel: "Retry",
                          },
                          () => retry.mutate(newest.recording_id),
                        )
                  }
                  rightSection={
                    newest.stage === "split_failed" ? undefined : <CostIcon cost={TRANSCRIBE_COST} size={12} />
                  }
                >
                  {newest.stage === "split_failed" ? "Split now" : "Retry"}
                </Button>
              )}
              <Button
                size="compact-sm"
                variant={newest === null ? "filled" : "default"}
                leftSection={<Icons.record size={ICON_SIZE.inline} />}
                disabled={!canRecord}
                title={script?.blocked_reason ?? undefined}
                onClick={() => {
                  sendRecording.reset();
                  setRecordingOpen(true);
                }}
              >
                {newest === null ? "Record the whole video" : "Record it again"}
              </Button>
              <FileButton
                onChange={(file) => {
                  if (file !== null) {
                    send("upload", file);
                  }
                }}
                accept={RECORDING_ACCEPT}
              >
                {(props) => (
                  <Button
                    {...props}
                    size="compact-sm"
                    variant="default"
                    leftSection={<Icons.upload size={ICON_SIZE.inline} />}
                    loading={sendFile.isPending}
                    disabled={!canRecord}
                  >
                    Upload
                  </Button>
                )}
              </FileButton>
            </>
          }
        />
        {isLoading && <SkeletonRows count={1} />}
        {isError && (
          <ErrorState
            size="sm"
            title="Could not load the full recording"
            error={error}
            onRetry={refetch}
            retrying={isRefetching}
          />
        )}
        {script?.blocked_reason != null && (
          <Text size="xs" c="dimmed">
            {script.blocked_reason}
          </Text>
        )}
        {newest !== null && script !== undefined && (
          <Stack gap={4}>
            {newest.stage !== "split" && (
              <Text
                size="xs"
                c={newest.stage === "transcribing" || newest.stage === "splitting" ? "dimmed" : "red"}
              >
                {newest.message}
              </Text>
            )}
            {newest.stage !== "refused" &&
              newest.match_percent !== null &&
              newest.threshold !== null &&
              newest.match_percent < newest.threshold && (
                <Text size="xs" c="orange">
                  Only {newest.match_percent}% of the script&apos;s words matched what was heard (
                  {newest.threshold}% expected). The timing uses the words that were heard, so check
                  the scene cuts and captions around misheard words.
                </Text>
              )}
            {newest.script_changed && (
              <Text size="xs" c="orange">
                The script was changed after this was recorded. A scene whose text changed has to be
                recorded again.
              </Text>
            )}
            {newest.tight_count > 0 && (
              <Disclosure
                label="Tight scene changes"
                count={newest.tight_count}
                defaultOpened={openTight > 0 || partsWaiting > 0}
                rightSection={
                  openTight > 0 ? (
                    <StatusBadge status="to_review" label={`${openTight} to decide`} />
                  ) : (
                    <StatusBadge status="done" label="All decided" />
                  )
                }
              >
                <TightBoundaries projectId={projectId} script={script} newest={newest} />
              </Disclosure>
            )}
          </Stack>
        )}
      </Stack>
      {script !== undefined && (
        <FullRecordingWindow
          opened={recordingOpen}
          onClose={() => setRecordingOpen(false)}
          projectId={projectId}
          script={script}
          sending={sendRecording.isPending}
          error={sendRecording.error}
          onSend={(recording) =>
            send("browser", recording, () => setRecordingOpen(false))
          }
        />
      )}
    </Paper>
  );
}
