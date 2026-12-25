import { useCallback, useState, type ReactNode } from "react";
import {
  Anchor,
  Badge,
  Button,
  Checkbox,
  Group,
  Paper,
  Radio,
  SegmentedControl,
  Select,
  Stack,
  Tabs,
  Text,
  Tooltip,
} from "@mantine/core";
import { Link } from "react-router";

import { describeError } from "../../api/errors";
import { ErrorState } from "../../ui/ErrorState";
import { isJobActive } from "../../api/polling";
import { isThumbnailWorkActive, useThumbnails } from "../../api/thumbnails";
import {
  useDraftForYouTube,
  useRetryYouTubeUpload,
  useSaveYouTubeDraft,
  useSendYouTubeStep,
  useUploadToYouTube,
  useYouTubePanel,
  type YouTubePrivacy,
} from "../../api/youtube";
import { formatClock } from "../../format";
import { StatusBadge, StatusIcon } from "../../ui/StatusBadge";
import { TimeAgo } from "../../ui/TimeAgo";
import { DISCARD_CHANGES } from "../../ui/forms/useUnsavedChanges";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { YouTubeDraftEditor } from "./YouTubeDraftEditor";
import { YouTubeThumbnailsSection } from "./YouTubeThumbnailsSection";
import { YouTubeUploads } from "./YouTubeUploads";
import { confirmAction } from "../../ui/confirmAction";
import { EmptyState } from "../../ui/EmptyState";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { KeyValueList } from "../../ui/KeyValueList";
import { PaidButton } from "../../ui/PaidButton";
import { RegenerateDialog } from "../../ui/RegenerateDialog";
import { SkeletonRows } from "../../ui/Skeletons";
import { urlParam, useUrlParam } from "../../ui/useUrlState";
import { OutOfDateNotice, PanelHeader, type StepNote } from "../../ui/step";
import { stepHelp } from "../../help";
import type { Cost } from "../../ui/cost";
import { smallPictureUrl } from "../../ui/media";
import type { StatusKey } from "../../ui/status";
import { stepPath } from "../board/boardSteps";
import {
  DEFAULT_ANSWERS,
  PUBLISH_STEPS,
  draftOrigin,
  isUploadActive,
  publishChecklist,
  publishStepId,
  renderKey,
  stepState,
  type Answer,
  type Answers,
  type CheckItem,
  type PublishStepKey,
} from "./publishModel";
import classes from "./publish.module.css";

type YouTubePublishPanelProps = {
  projectId: number;
};

const PRIVACY_OPTIONS: { value: YouTubePrivacy; label: string }[] = [
  { value: "private", label: "Private" },
  { value: "unlisted", label: "Unlisted" },
  { value: "public", label: "Public" },
];

/**
 * The flow and the earlier uploads are two tabs; the tab is in the address (`?publish=uploads`).
 * Not `?tab=`: the inspector keeps its own tab there.
 */
const TAB_CODEC = urlParam.oneOf(["publish", "uploads"] as const, "publish");

/** Asked before Regenerate the draft replaces a draft that has edits that are not saved (UX-001). */
const DRAFT_AGAIN_UNSAVED = {
  title: "Discard your edits and regenerate the draft?",
  body: "Your changes to the title, description, hashtags or tags are not saved. The new draft replaces them in the editor.",
  confirmLabel: "Discard edits",
  cancelLabel: "Keep editing",
  destructive: true,
};

// The Select's value for the render that is being made now (the others are render numbers).
const RENDERING_VALUE = "rendering";

/** A step's state as a status, for its number mark and its badge. */
const STEP_STATUS: Record<ReturnType<typeof stepState>, StatusKey> = {
  done: "done",
  running: "running",
  needs_you: "needs_you",
  warning: "warning",
};

/** One numbered step of the flow: its number (a check once done), its title, its state, its content. */
function PublishStep({
  index,
  step,
  state,
  actions,
  children,
}: {
  index: number;
  step: PublishStepKey;
  state: ReturnType<typeof stepState>;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const title = PUBLISH_STEPS.find((item) => item.key === step)?.title ?? step;
  return (
    <section id={publishStepId(step)} className={classes.step} aria-labelledby={`${publishStepId(step)}-title`}>
      <div className={classes.stepHead}>
        <span className={classes.stepNumber} data-state={state} aria-hidden>
          {state === "done" ? <Icons.done size={ICON_SIZE.button} /> : index}
        </span>
        <Text id={`${publishStepId(step)}-title`} className={classes.stepTitle}>
          {title}
        </Text>
        {state !== "done" && <StatusBadge status={STEP_STATUS[state]} />}
        {actions && <div className={classes.stepActions}>{actions}</div>}
      </div>
      <div className={classes.stepBody}>{children}</div>
    </section>
  );
}

/** One of the two declarations YouTube asks for every video. */
function Declaration({
  label,
  question,
  value,
  onChange,
}: {
  label: string;
  question: string;
  value: Answer;
  onChange: (value: Answer) => void;
}) {
  return (
    <Radio.Group label={label} description={question} value={value} onChange={(next) => onChange(next as Answer)}>
      <Group mt={6} gap="lg">
        <Radio value="yes" label="Yes" />
        <Radio value="no" label="No" />
      </Group>
    </Radio.Group>
  );
}

/** The checklist: one line per thing Upload needs, each a link to its step. */
function Checklist({ items }: { items: readonly CheckItem[] }) {
  return (
    <ul className={classes.checklist} aria-label="Before uploading">
      {items.map((item) => {
        const status: StatusKey = item.ok ? (item.warning ? "warning" : "done") : item.working ? "running" : "needs_you";
        return (
          <li key={item.key} className={classes.checkItem} data-ok={item.ok || undefined}>
            <StatusIcon status={status} size={ICON_SIZE.inline} />
            <Anchor
              href={`#${publishStepId(item.step)}`}
              className={classes.checkText}
              onClick={(event) => {
                event.preventDefault();
                document.getElementById(publishStepId(item.step))?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              {item.text}
            </Anchor>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Publishing a finished render to YouTube (UX-023), as four steps on the left (Render → Text →
 * Thumbnail → Settings and upload) and a summary on the right that stays in view: the thumbnail
 * and title, a checklist of what stops Upload, the choices, and **Upload**, which asks once
 * with everything that is sent. The app writes the draft and the thumbnails; the owner edits
 * everything, picks the channel and visibility, and may change the two declarations, which start
 * at No and Yes and are kept per render (UX-001). The uploads are on their own tab.
 */
export function YouTubePublishPanel({ projectId }: YouTubePublishPanelProps) {
  const [renderNumber, setRenderNumber] = useState<number | null>(null);
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useYouTubePanel(projectId, renderNumber);
  const thumbnails = useThumbnails(projectId);
  const draftRun = useDraftForYouTube(projectId);
  const save = useSaveYouTubeDraft(projectId);
  const upload = useUploadToYouTube(projectId);
  const retry = useRetryYouTubeUpload(projectId);
  const send = useSendYouTubeStep(projectId);
  const [tab, setTab] = useUrlParam("publish", TAB_CODEC);
  const [drafting, setDrafting] = useState(false);
  const [notify, setNotify] = useState(true);
  // The owner's choice for the captions box, kept with the render it was made for.
  const [captionsChoice, setCaptionsChoice] = useState<{ renderNumber: number; value: boolean } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [answers, setAnswers] = useState<Answers>(DEFAULT_ANSWERS);
  const [channelChoice, setChannelChoice] = useState<string | null>(null);
  const [privacyChoice, setPrivacyChoice] = useState<YouTubePrivacy | null>(null);
  const onDirtyChange = useCallback((value: boolean) => setDirty(value), []);

  const draft = data?.draft ?? null;
  const selected = data?.renders.find((render) => render.render_number === data.render_number);
  const writing = isJobActive(data?.job);
  const blocked = data?.blocked_reason ?? null;
  const job = data?.job ?? null;
  // The story render that is waiting or running: its draft and thumbnails are already being
  // made, and the panel shows them while Upload waits for the video.
  const rendering = data?.rendering ?? null;
  const showingRendering = data?.render_number === null && rendering !== null;
  const hasSomethingToPublish = data !== undefined && (data.renders.length > 0 || rendering !== null);

  // The answers belong to the render they were given for: another render starts again at the
  // defaults, and a line says so when the owner had changed them.
  const shownRender = renderKey(data);
  const current: Answers = shownRender !== null && answers.render === shownRender ? answers : DEFAULT_ANSWERS;
  const answersReset =
    answers.render !== null &&
    answers.render !== shownRender &&
    (answers.kids !== DEFAULT_ANSWERS.kids || answers.synthetic !== DEFAULT_ANSWERS.synthetic);
  const answer = (patch: Partial<Answers>) => setAnswers({ ...current, render: shownRender, ...patch });

  // The draft is one model call. With no current thumbnail it also makes one: four ideas, their
  // prompts and their pictures (or only what the current ideas still lack), so those are a most.
  const makesThumbnail = data !== undefined && data.thumbnail.status !== "ready" && data.thumbnail.status !== "making";
  const draftCost: Cost = makesThumbnail ? { paidCalls: 7, remoteJobs: 4, remoteUnit: "picture", upTo: true } : { paidCalls: 1 };
  const pressDraft = async () => {
    // The new version replaces the editor's content: ask before edits are thrown away.
    if (dirty && !(await confirmAction(DRAFT_AGAIN_UNSAVED))) {
      return;
    }
    setDrafting(true);
  };

  const channels = data?.channels ?? [];
  const connected = channels.filter((channel) => channel.status === "connected");
  const defaultChannel = data?.default_channel_row_id != null ? String(data.default_channel_row_id) : null;
  const channelValue =
    channelChoice !== null && connected.some((channel) => String(channel.id) === channelChoice) ? channelChoice : defaultChannel;
  const privacy = privacyChoice ?? data?.default_privacy ?? "private";
  const channelTitle = connected.find((channel) => String(channel.id) === channelValue)?.title ?? null;

  // Captions: off without a caption track; otherwise on unless the track is drawn on the picture
  // (viewers with captions on would see them twice), until the owner chooses.
  const hasCaptions = selected?.has_captions ?? false;
  const captionsDefault = hasCaptions && !(selected?.captions_burned ?? false);
  const captions =
    hasCaptions &&
    (captionsChoice !== null && captionsChoice.renderNumber === data?.render_number ? captionsChoice.value : captionsDefault);

  // Thumbnail ideas, prompts or pictures that are still being made. The server checks the
  // pictures being made, and those a running ideas or prompt job will make, when Upload is
  // pressed.
  const picturesMaking = thumbnails.data !== undefined && isThumbnailWorkActive(thumbnails.data);
  const checklist: CheckItem[] = data
    ? publishChecklist({
        data,
        draft,
        dirty,
        writing,
        picturesMaking,
        channelValue,
        channelTitle,
        rendering: rendering !== null,
      })
    : [];
  const blockers = data ? checklist.filter((item) => !item.ok) : [{ key: "loading", step: "render" as const, ok: false, text: "Loading." }];

  const pressUpload = async () => {
    if (data?.render_number == null || draft === null || channelValue === null) {
      return;
    }
    const renderNo = data.render_number;
    const confirmed = await confirmAction({
      title: "Upload to YouTube?",
      body: (
        <Stack gap="sm">
          <KeyValueList
            labelWidth={150}
            items={[
              { label: "Video", value: `Render ${renderNo}${selected?.duration_s ? `, ${formatClock(selected.duration_s)}` : ""}` },
              { label: "Title", value: draft.title },
              { label: "Channel", value: channelTitle ?? "The chosen channel" },
              { label: "Visibility", value: PRIVACY_OPTIONS.find((option) => option.value === privacy)?.label },
              { label: "Subscribers", value: notify ? "Notified" : "Not notified" },
              { label: "Captions", value: captions ? "Uploaded too" : "Not uploaded" },
              { label: "Made for kids", value: current.kids === "yes" ? "Yes" : "No" },
              { label: "Realistic AI content", value: current.synthetic === "yes" ? "Yes" : "No" },
            ]}
          />
          <Text size="sm" c="dimmed">
            The two answers are sent with the video, and YouTube may act on them. The upload is followed on the
            Uploads tab.
          </Text>
        </Stack>
      ),
      confirmLabel: "Upload",
    });
    if (!confirmed) {
      return;
    }
    upload.mutate(
      {
        renderNumber: renderNo,
        channelRowId: Number(channelValue),
        draftVersion: draft.version,
        privacy,
        madeForKids: current.kids === "yes",
        syntheticMedia: current.synthetic === "yes",
        notifySubscribers: notify,
        captions,
      },
      { onSuccess: () => setTab("uploads") },
    );
  };

  const notes: StepNote[] = [];
  if (job?.status === "failed" && !writing) {
    notes.push({ tone: "warning", key: "draft-job", text: `The last draft failed: ${job.error ?? "the job failed."}` });
  }
  if (draftRun.data?.thumbnail_note != null) {
    notes.push({ tone: "warning", key: "thumbnail-note", text: `The thumbnail was not started: ${draftRun.data.thumbnail_note}` });
  }

  const uploads = data?.uploads ?? [];
  const activeUploads = uploads.filter(isUploadActive).length;
  const earlier = data?.render_number != null ? uploads.filter((item) => item.render_number === data.render_number) : [];

  const draftButton = (
    <PaidButton
      variant={draft ? "default" : "filled"}
      cost={draftCost}
      confirm={{ title: draft ? "Regenerate the draft?" : "Generate the draft?", confirmLabel: draft ? "Regenerate" : "Generate" }}
      onConfirm={() => setDrafting(true)}
      // The note dialog states the cost and is the one question.
      askInstead={() => void pressDraft()}
      tooltip={
        makesThumbnail ? "There is no thumbnail in use, so it also writes 4 thumbnail ideas and draws them." : undefined
      }
      loading={draftRun.isPending || writing}
      disabled={isLoading || isError || blocked !== null}
      disabledReason={blocked}
      size="xs"
      leftSection={<Icons.generate size={ICON_SIZE.inline} />}
    >
      {draft ? "Regenerate the draft…" : "Generate the draft…"}
    </PaidButton>
  );

  return (
    <Stack gap="md">
      <PanelHeader title="Publish to YouTube" help={stepHelp("youtube")} updatedAt={dataUpdatedAt} blocked={blocked} notes={notes} />
      {isLoading && <SkeletonRows count={4} />}
      {isError && (
        <ErrorState size="sm" title="Could not load the YouTube draft" error={error} onRetry={refetch} retrying={isRefetching} />
      )}

      {data && (hasSomethingToPublish || uploads.length > 0) && (
        <Tabs value={tab} onChange={(value) => setTab(value === "uploads" ? "uploads" : "publish")}>
          <Tabs.List>
            <Tabs.Tab value="publish" leftSection={<Icons.publish size={ICON_SIZE.inline} />}>
              Publish
            </Tabs.Tab>
            <Tabs.Tab
              value="uploads"
              leftSection={<Icons.upload size={ICON_SIZE.inline} />}
              rightSection={
                activeUploads > 0 ? (
                  <StatusBadge status="running" label={`${activeUploads} uploading`} />
                ) : uploads.length > 0 ? (
                  <Badge variant="light" color="gray" size="sm">
                    {uploads.length}
                  </Badge>
                ) : undefined
              }
            >
              Uploads
            </Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="publish" pt="md">
            {!hasSomethingToPublish ? (
              <EmptyState
                icon={Icons.render}
                title="Nothing to publish yet"
                description="Render the video first: its draft and thumbnails are made when Render is pressed."
              />
            ) : (
              <div className={classes.layout}>
                <div className={classes.columns}>
                  <Stack gap="md" className={classes.steps}>
                    <PublishStep index={1} step="render" state={stepState(checklist, "render")}>
                      <Stack gap="xs">
                        <Group gap="sm" align="flex-end" wrap="wrap">
                          <Select
                            label="Render to publish"
                            allowDeselect={false}
                            data={[
                              ...(rendering !== null ? [{ value: RENDERING_VALUE, label: "Render being made now" }] : []),
                              ...data.renders.map((render) => ({
                                value: String(render.render_number),
                                label: [
                                  `Render ${render.render_number}`,
                                  render.is_short ? "a Short" : null,
                                  render.status === "out_of_date" ? "out of date" : null,
                                ]
                                  .filter((part) => part !== null)
                                  .join(", "),
                              })),
                            ]}
                            value={showingRendering ? RENDERING_VALUE : data.render_number === null ? null : String(data.render_number)}
                            onChange={async (value) => {
                              // Another render has its own draft: edits to this one would be lost.
                              if (dirty && !(await confirmAction(DISCARD_CHANGES))) {
                                return;
                              }
                              if (value === RENDERING_VALUE) {
                                // Back to the default, which is the render being made.
                                setRenderNumber(null);
                              } else if (value) {
                                setRenderNumber(Number(value));
                              }
                            }}
                            w={300}
                          />
                          <Button
                            component={Link}
                            to={stepPath(projectId, "render")}
                            variant="subtle"
                            size="xs"
                            mb={4}
                            leftSection={<Icons.play size={ICON_SIZE.inline} />}
                          >
                            Watch it in Render the video
                          </Button>
                        </Group>
                        {selected && (
                          <Text size="sm" c="dimmed" className={classes.facts}>
                            {selected.duration_s !== null ? `${formatClock(selected.duration_s)} · ` : ""}
                            {selected.width !== null && selected.height !== null ? `${selected.width} × ${selected.height} · ` : ""}
                            {selected.has_captions ? "with captions · " : "no captions · "}
                            <TimeAgo time={selected.created_at} prefix="made" size="sm" c="inherit" />
                          </Text>
                        )}
                        {showingRendering && rendering !== null && (
                          <Text size="sm" c="dimmed">
                            The video is still rendering{rendering.phase ? ` (${rendering.phase})` : ""}. Its draft and
                            thumbnails are being made now, and Upload waits for the video.
                          </Text>
                        )}
                        {selected?.is_short && (
                          <Text size="sm" c="dimmed">
                            It is vertical and at most three minutes, so YouTube will show it as a Short.
                          </Text>
                        )}
                        {selected?.status === "out_of_date" && (
                          <OutOfDateNotice
                            size="item"
                            message="The story has changed since this render was made."
                            hint="You can still publish it."
                            reasons={selected.reasons}
                          />
                        )}
                        {earlier.length > 0 && (
                          <Text size="sm" c="dimmed">
                            Already uploaded {earlier.length === 1 ? "once" : `${earlier.length} times`}, last to{" "}
                            {earlier[0].channel_title ?? "a channel that was disconnected"}{" "}
                            <TimeAgo time={earlier[0].created_at} size="sm" c="inherit" />.{" "}
                            <Anchor component="button" type="button" size="sm" onClick={() => setTab("uploads")}>
                              See the uploads
                            </Anchor>
                          </Text>
                        )}
                      </Stack>
                    </PublishStep>

                    <PublishStep index={2} step="text" state={stepState(checklist, "text")} actions={draftButton}>
                      <Stack gap="sm">
                        {draft && (
                          <Group gap="xs">
                            <Badge variant="light" color={draft.source === "manual" ? "blue" : "gray"}>
                              Version {draft.version}, {draft.source === "manual" ? "written by you" : "written by the model"}
                            </Badge>
                            <TimeAgo time={draft.created_at} size="xs" />
                            {draftOrigin(draft) !== null && (
                              <Text size="xs" c="dimmed">
                                {draftOrigin(draft)}
                              </Text>
                            )}
                          </Group>
                        )}
                        {draft?.feedback && (
                          <Text size="xs" c="dimmed">
                            Written with your note: {draft.feedback}
                          </Text>
                        )}
                        {makesThumbnail && (
                          <Text size="xs" c="dimmed">
                            There is no thumbnail in use, so {draft ? "regenerating" : "generating"} the draft also writes 4
                            thumbnail ideas and draws them.
                          </Text>
                        )}
                        {job && writing && <JobStatusBadge job={job} />}
                        {!draft && !writing && (
                          <EmptyState
                            size="sm"
                            title="No draft yet"
                            description="Generate the draft… writes the title, description, hashtags and tags from the story."
                          />
                        )}
                        {draft?.out_of_date && (
                          <OutOfDateNotice
                            size="item"
                            message="Something this draft was written from has changed."
                            hint="You can still use it, or regenerate it."
                            reasons={draft.reasons}
                          />
                        )}
                        {draft && (
                          <YouTubeDraftEditor
                            key={`${shownRender}-${draft.version}`}
                            draft={draft}
                            busy={writing}
                            saving={save.isPending}
                            saveError={save.error}
                            onSave={(edit) => save.mutate({ renderNumber: data.render_number, ...edit })}
                            onDirtyChange={onDirtyChange}
                          />
                        )}
                      </Stack>
                    </PublishStep>

                    <PublishStep index={3} step="thumbnail" state={stepState(checklist, "thumbnail")}>
                      <YouTubeThumbnailsSection
                        projectId={projectId}
                        thumbnail={data.thumbnail}
                        title={draft?.title ?? null}
                        durationS={selected?.duration_s ?? null}
                        channel={channelTitle}
                      />
                    </PublishStep>

                    <PublishStep index={4} step="upload" state={stepState(checklist, "upload")}>
                      {draft === null ? (
                        <Text size="sm" c="dimmed">
                          The choices for the upload appear once the draft is written.
                        </Text>
                      ) : (
                        <Stack gap="md">
                          {answersReset && (
                            <Text size="sm" c="dimmed">
                              Your answers were for another render, so they are back to the defaults for this one.
                            </Text>
                          )}
                          <Declaration
                            label="Made for kids"
                            question="Is this video made for children as its main audience? (YouTube asks this for every video.)"
                            value={current.kids}
                            onChange={(value) => answer({ kids: value })}
                          />
                          <Declaration
                            label="Contains realistic AI content"
                            question="Does it show realistic people, places, events or voices that were made or changed by AI, so that a viewer could take them for real?"
                            value={current.synthetic}
                            onChange={(value) => answer({ synthetic: value })}
                          />
                          {channels.length === 0 ? (
                            <Text size="sm" c="dimmed">
                              No YouTube channel is connected.{" "}
                              <Anchor component={Link} to="/settings?tab=YouTube" size="sm">
                                Connect one in Settings
                              </Anchor>
                              .
                            </Text>
                          ) : (
                            <Select
                              label="Channel"
                              allowDeselect={false}
                              data={channels.map((channel) => ({
                                value: String(channel.id),
                                label: channel.status === "connected" ? channel.title : `${channel.title} (reconnect it in Settings)`,
                                disabled: channel.status !== "connected",
                              }))}
                              value={channelValue}
                              onChange={setChannelChoice}
                              maw={360}
                            />
                          )}
                          <Stack gap={4}>
                            <Text size="sm" fw={500}>
                              Visibility
                            </Text>
                            <SegmentedControl
                              data={PRIVACY_OPTIONS}
                              value={privacy}
                              onChange={(value) => setPrivacyChoice(value as YouTubePrivacy)}
                              w="fit-content"
                            />
                          </Stack>
                          <Checkbox
                            label="Notify subscribers"
                            description="YouTube tells the channel's subscribers about the new video. It has no effect on a private video."
                            checked={notify}
                            onChange={(event) => setNotify(event.currentTarget.checked)}
                          />
                          <Checkbox
                            label="Upload captions"
                            description={
                              !hasCaptions
                                ? "This render has no caption track, so there is nothing to upload."
                                : selected?.captions_burned
                                  ? "The captions are already drawn on the picture. Uploading them too would show them twice to viewers who turn captions on."
                                  : "Sends the render's words and timing to YouTube as an English caption track (SRT)."
                            }
                            checked={captions}
                            disabled={!hasCaptions}
                            onChange={(event) =>
                              data.render_number != null &&
                              setCaptionsChoice({ renderNumber: data.render_number, value: event.currentTarget.checked })
                            }
                          />
                        </Stack>
                      )}
                    </PublishStep>
                  </Stack>

                  <aside className={classes.summary} aria-label="Upload summary">
                    <Paper withBorder p="md">
                      <Stack gap="sm">
                        <Text fw={600}>Upload</Text>
                        {data.thumbnail.url && (
                          <img src={smallPictureUrl(data.thumbnail.url)} alt="" loading="lazy" className={classes.summaryThumb} />
                        )}
                        <Text size="sm" fw={500} lineClamp={2}>
                          {draft?.title ?? "No title yet"}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {showingRendering ? "The render being made" : `Render ${data.render_number}`}
                          {selected?.duration_s ? ` · ${formatClock(selected.duration_s)}` : ""} ·{" "}
                          {PRIVACY_OPTIONS.find((option) => option.value === privacy)?.label}
                          {channelTitle ? ` · ${channelTitle}` : ""}
                        </Text>
                        <Checklist items={checklist} />
                        <Tooltip
                          label={blockers.map((item) => item.text).join(" ")}
                          disabled={blockers.length === 0}
                          multiline
                          maw={280}
                        >
                          <span className={classes.uploadWrap}>
                            <Button
                              fullWidth
                              disabled={blockers.length > 0}
                              loading={upload.isPending}
                              onClick={() => void pressUpload()}
                              leftSection={<Icons.upload size={ICON_SIZE.button} />}
                            >
                              Upload…
                            </Button>
                          </span>
                        </Tooltip>
                        <Text size="xs" c="dimmed">
                          {blockers.length > 0
                            ? `${blockers.length} ${blockers.length === 1 ? "thing stops" : "things stop"} the upload.`
                            : "Nothing is sent until you confirm."}
                        </Text>
                      </Stack>
                    </Paper>
                  </aside>
                </div>
              </div>
            )}
          </Tabs.Panel>

          <Tabs.Panel value="uploads" pt="md">
            <YouTubeUploads
              uploads={uploads}
              retrying={retry.isPending ? retry.variables : null}
              retryError={retry.isError ? describeError(retry.error) : null}
              onRetry={(request) => retry.mutate(request)}
              sending={send.isPending ? send.variables : null}
              sendError={send.isError ? describeError(send.error) : null}
              onSend={(request) => send.mutate(request)}
            />
          </Tabs.Panel>
        </Tabs>
      )}

      {data && !hasSomethingToPublish && uploads.length === 0 && blocked === null && (
        <EmptyState
          icon={Icons.render}
          title="Nothing to publish yet"
          description="Render the video first: its draft and thumbnails are made when Render is pressed."
        />
      )}

      {data && (
        <RegenerateDialog
          opened={drafting}
          onClose={() => setDrafting(false)}
          title={draft ? "Regenerate the draft for YouTube" : "Generate the draft for YouTube"}
          description={
            makesThumbnail
              ? "The model writes the title, description, hashtags and tags from the story. There is no thumbnail in use, so 4 thumbnail ideas are written and drawn too, and the first picture to finish is put in use."
              : "The model writes the title, description, hashtags and tags from the story. Earlier drafts stay in the history."
          }
          note="optional"
          noteLabel="A note for the model (optional)"
          notePlaceholder="For example: shorter title, more about the ending, no spoilers"
          notice={draft?.source === "manual" ? "The newest version is the one you wrote. It stays in the history." : undefined}
          overwrite={draft?.source === "manual" ? "Put the model's new draft above mine (mine stays in the history)" : undefined}
          cost={draftCost}
          submitLabel={draft ? "Regenerate" : "Generate"}
          onSubmit={(note) => draftRun.mutateAsync({ renderNumber: data.render_number, feedback: note ?? null })}
        />
      )}
    </Stack>
  );
}

