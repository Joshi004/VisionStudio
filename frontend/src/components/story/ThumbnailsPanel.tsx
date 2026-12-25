import { useState } from "react";
import { Alert, Badge, Button, Checkbox, Group, Menu, Paper, SegmentedControl, Stack, Text } from "@mantine/core";

import { isJobActive } from "../../api/polling";
import {
  useRunThumbnailIdeas,
  useThumbnails,
  type RunIdeasInput,
  type ThumbnailHooks,
  type ThumbnailPresenter,
} from "../../api/thumbnails";
import { useYouTubePanel } from "../../api/youtube";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { ThumbnailGallery } from "./ThumbnailGallery";
import { ThumbnailIdeaCard } from "./ThumbnailIdeaCard";
import { useOwnPicture } from "./useOwnPicture";
import { InUseThumbnail } from "./ThumbnailSizes";
import { galleryPictures, ideasCost, pictureLabeler } from "./thumbnailModel";
import { CostIcon } from "../../ui/CostLine";
import { Disclosure } from "../../ui/Disclosure";
import { EmptyState } from "../../ui/EmptyState";
import { ErrorState } from "../../ui/ErrorState";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { SectionHeader } from "../../ui/PageHeader";
import { RegenerateDialog } from "../../ui/RegenerateDialog";
import { SkeletonCards } from "../../ui/Skeletons";
import { PaidButton } from "../../ui/PaidButton";
import { PanelHeader, type StepNote } from "../../ui/step";
import { stepHelp } from "../../help";
import { strategyLabel } from "./thumbnailLabels";

type ThumbnailsPanelProps = {
  projectId: number;
};

/** The longest hint the backend accepts. */
const MAX_HINT_CHARS = 1000;

/** What the model found clickable in the video: the viewer, the promise and the hooks. */
function HooksSection({ hooks }: { hooks: ThumbnailHooks }) {
  return (
    <Disclosure label="What the model found clickable" count={hooks.hooks.length}>
      <Stack gap="xs">
        <Text size="sm">
          <b>Viewer:</b> {hooks.viewer}
        </Text>
        <Text size="sm">
          <b>Promise:</b> {hooks.promise}
        </Text>
        {hooks.hooks.map((hook) => (
          <Stack key={hook.id} gap={2}>
            <Group gap="xs">
              <Badge variant="light" color="grape">
                {strategyLabel(hook.strategy)}
              </Badge>
              <Text size="xs" c="dimmed">
                {hook.id}, {hook.emotion}
              </Text>
            </Group>
            <Text size="sm">{hook.hook}</Text>
            <Text size="xs" c="dimmed">
              Picture: {hook.visual} Paid off by: {hook.delivered_by}
            </Text>
          </Stack>
        ))}
      </Stack>
    </Disclosure>
  );
}

/**
 * The optional thumbnail step (UX-023). The picture in use comes first, at YouTube's sizes; then
 * every picture as a gallery (Lightbox, compare, **Use this**, and a tile for the owner's own
 * picture); then the ideas the pictures are drawn from. The model writes an idea, its image
 * prompt is written next, and the picture is drawn from the prompt; the app draws the headline on
 * top. Nothing is deleted when the story changes: old ideas and pictures stay, marked out of date.
 */
export function ThumbnailsPanel({ projectId }: ThumbnailsPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useThumbnails(projectId);
  // The draft's title and the video's length, for the preview at YouTube's sizes.
  const youtube = useYouTubePanel(projectId, null);
  const run = useRunThumbnailIdeas(projectId);
  const own = useOwnPicture(projectId, data?.width ?? 1280, data?.height ?? 720);
  const [asking, setAsking] = useState<1 | 4 | null>(null);
  const [draw, setDraw] = useState(true);
  const [presenter, setPresenter] = useState<ThumbnailPresenter>("auto");
  const [showHidden, setShowHidden] = useState(false);

  const job = data?.job ?? null;
  const writing = isJobActive(job);
  const blocked = data?.blocked_reason ?? null;
  const cast = data?.cast ?? [];
  // "With" needs someone who can appear.
  const chosenPresenter = presenter === "with" && cast.length === 0 ? "auto" : presenter;
  const whyNot =
    blocked ?? (writing ? "Ideas are being written now." : isLoading || isError ? "The thumbnails are not loaded." : null);

  const notes: StepNote[] = [];
  if (blocked !== null) {
    notes.push({ tone: "note", key: "blocked", text: `New ideas wait: ${blocked} Your own picture can be used now.` });
  }

  const start = (count: 1 | 4, hint: string | undefined) => {
    const input: RunIdeasInput = {
      count,
      then: draw ? "picture" : "prompt",
      hint: hint ?? null,
      presenter: chosenPresenter,
    };
    return run.mutateAsync(input);
  };

  const newIdeaButton = (
    <PaidButton
      cost={ideasCost(1, true)}
      confirm={{ title: "Generate a thumbnail idea?", confirmLabel: "Generate" }}
      onConfirm={() => setAsking(1)}
      // The idea dialog states the cost and is the one question.
      askInstead={() => setAsking(1)}
      disabled={whyNot !== null}
      disabledReason={whyNot}
      loading={run.isPending}
      tooltip="The model writes an idea from your hint, then its prompt, and draws it."
      leftSection={<Icons.generate size={ICON_SIZE.button} />}
    >
      New idea…
    </PaidButton>
  );

  const ideas = data?.ideas ?? [];
  const visible = ideas.filter((idea) => !idea.hidden);
  const hidden = ideas.filter((idea) => idea.hidden);
  const labelOf = pictureLabeler(ideas);
  const pictures = data ? galleryPictures(data, showHidden) : [];
  const chosen = data?.thumbnails.find((picture) => picture.chosen) ?? null;
  const youtubeRender = youtube.data?.renders.find((render) => render.render_number === youtube.data?.render_number);
  const shownIdeas = showHidden ? [...visible, ...hidden] : visible;

  return (
    <Stack gap="lg">
      <PanelHeader
        title="Thumbnail"
        help={stepHelp("thumbnail")}
        updatedAt={dataUpdatedAt}
        primary={newIdeaButton}
        secondary={
          <Button
            variant="default"
            onClick={own.choose}
            loading={own.uploading}
            leftSection={<Icons.upload size={ICON_SIZE.button} />}
          >
            Upload a picture
          </Button>
        }
        more={
          <Menu.Item
            leftSection={<Icons.generate size={ICON_SIZE.inline} />}
            rightSection={<CostIcon cost={ideasCost(4, true)} />}
            disabled={whyNot !== null}
            onClick={() => setAsking(4)}
          >
            4 ideas…
          </Menu.Item>
        }
        notes={notes}
      />
      {own.element}

      {isLoading && <SkeletonCards count={4} cols={4} mediaRatio={16 / 9} lines={1} />}
      {isError && (
        <ErrorState size="sm" title="Could not load the thumbnails" error={error} onRetry={refetch} retrying={isRefetching} />
      )}

      {data && (
        <>
          {job && writing && (
            <Group gap="xs">
              <JobStatusBadge job={job} />
              <Text size="sm" c="dimmed">
                The model is writing ideas. Their pictures appear below as they are drawn.
              </Text>
            </Group>
          )}
          {job?.status === "failed" && !writing && (
            <Alert color="red" title="The last ideas could not be written">
              {job.error ?? "The job failed."}
            </Alert>
          )}

          <Paper withBorder p="md">
            <Stack gap="sm">
              <SectionHeader level="card" title="In use" description="How it looks where viewers meet it on YouTube." />
              <InUseThumbnail
                picture={chosen}
                label={chosen ? labelOf(chosen) : ""}
                title={youtube.data?.draft?.title ?? null}
                durationS={youtubeRender?.duration_s ?? null}
              />
            </Stack>
          </Paper>

          <Stack gap="sm">
            <SectionHeader
              title="Pictures"
              count={data.thumbnails.length}
              description="Press a picture to see it full size. Tick two to four to compare them."
            />
            <ThumbnailGallery projectId={projectId} pictures={pictures} labelOf={labelOf} own={own} />
          </Stack>

          <Stack gap="sm">
            <SectionHeader
              title="Ideas"
              count={visible.length}
              description="Each picture is drawn from an idea's image prompt."
              actions={
                hidden.length > 0 ? (
                  <Button variant="subtle" size="xs" onClick={() => setShowHidden((value) => !value)}>
                    {showHidden ? "Leave out the hidden ideas" : `Show the hidden ideas (${hidden.length})`}
                  </Button>
                ) : undefined
              }
            />
            {shownIdeas.length === 0 && !writing && (
              <EmptyState
                size="sm"
                icon={Icons.generate}
                title="No ideas yet"
                description={blocked ?? "Press New idea… for one idea from a hint, or ask for four from ⋯."}
              />
            )}
            {shownIdeas.map((idea) => (
              <ThumbnailIdeaCard
                key={idea.id}
                projectId={projectId}
                idea={idea}
                pictures={data.thumbnails.filter((picture) => picture.idea_id === idea.id)}
                cast={cast}
                places={data.places}
              />
            ))}
            {data.hooks && <HooksSection hooks={data.hooks} />}
          </Stack>
        </>
      )}

      <RegenerateDialog
        opened={asking !== null}
        onClose={() => setAsking(null)}
        title={asking === 4 ? "Generate 4 thumbnail ideas" : "Generate a thumbnail idea"}
        description={
          (asking === 4 ? "The model writes four ideas, then a prompt for each" : "The model writes one idea, then its prompt") +
          (draw
            ? ", and each prompt is drawn on the remote server. Your other ideas stay."
            : ". Nothing is drawn until you press Generate the picture. Your other ideas stay.")
        }
        note="optional"
        noteLabel="A hint (optional)"
        noteDescription="What the picture could be about or look like. The model follows it as far as the click rules allow."
        notePlaceholder="For example: the presenter holding the broken lock, shocked"
        maxLength={MAX_HINT_CHARS}
        cost={ideasCost(asking ?? 1, draw)}
        submitLabel={asking === 4 ? "Generate 4 ideas" : "Generate the idea"}
        onSubmit={(hint) => start(asking ?? 1, hint)}
      >
        <Stack gap="xs">
          <SegmentedControl
            size="xs"
            value={chosenPresenter}
            onChange={(value) => setPresenter(value as ThumbnailPresenter)}
            data={[
              {
                value: "with",
                label: cast.length === 1 ? `With ${cast[0].name}` : "With a person",
                disabled: cast.length === 0,
              },
              { value: "without", label: "Without people" },
              { value: "auto", label: "Model decides" },
            ]}
            w="fit-content"
          />
          <Checkbox
            label={asking === 4 ? "Draw the four pictures too" : "Draw the picture too"}
            description="Off: stop once the prompt is written, so you can read it first."
            checked={draw}
            onChange={(event) => setDraw(event.currentTarget.checked)}
          />
        </Stack>
      </RegenerateDialog>
    </Stack>
  );
}
