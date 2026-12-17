import { useState } from "react";
import {
  Alert,
  Button,
  Group,
  Loader,
  Menu,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  Title,
} from "@mantine/core";

import { describeError } from "../../api/errors";
import { isJobActive } from "../../api/polling";
import {
  useRunThumbnailIdeas,
  useThumbnails,
  type RunIdeasInput,
  type Thumbnail,
  type ThumbnailPresenter,
} from "../../api/thumbnails";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { ThumbnailCard } from "./ThumbnailCard";
import { ThumbnailIdeaCard } from "./ThumbnailIdeaCard";
import { ThumbnailOwnPicture } from "./ThumbnailOwnPicture";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { CostIcon } from "../../ui/CostLine";
import { confirmThen } from "../../ui/confirmAction";
import type { Cost } from "../../ui/cost";

/** The longest hint the backend accepts. */
const MAX_HINT_CHARS = 1000;

/**
 * What a run of ideas starts: up to two calls for the ideas (the hooks are skipped when they are
 * still current), one prompt call for each idea, and each picture when it goes on to draw.
 */
function ideasCost(count: 1 | 4, then: RunIdeasInput["then"]): Cost {
  return {
    paidCalls: 2 + count,
    upTo: true,
    ...(then === "picture"
      ? { remoteJobs: count, remoteUnit: "picture" }
      : {}),
  };
}

type ThumbnailStudioProps = {
  projectId: number;
};

/**
 * The thumbnail ideas of a project, used by the Publish panel and the Thumbnails step. A
 * thumbnail is made in three steps: an idea (what the picture shows), the idea's image prompt
 * (written by the image-prompt model), and the picture. The owner asks for one new idea from a
 * hint, with or without the presenter, and either stops once its prompt is written (Generate
 * idea) or has it drawn too (Generate idea & draw). Four ideas at once are also possible. Each
 * idea's card has its prompts, a note for a new one, Draw and its pictures. The owner can also
 * bring a picture of their own (`ThumbnailOwnPicture`), which needs no Story Bible.
 */
export function ThumbnailStudio({ projectId }: ThumbnailStudioProps) {
  const { data, isLoading, isError, error } = useThumbnails(projectId);
  const run = useRunThumbnailIdeas(projectId);
  const [hint, setHint] = useState("");
  const [presenter, setPresenter] = useState<ThumbnailPresenter>("auto");
  const [showHidden, setShowHidden] = useState(false);

  if (isLoading) {
    return <Loader size="sm" />;
  }
  if (isError || !data) {
    return (
      <Alert color="red" title="Could not load the thumbnails">
        {describeError(error)}
      </Alert>
    );
  }

  const job = data.job;
  const writing = isJobActive(job);
  const blocked = data.blocked_reason;
  const cast = data.cast;
  const withLabel =
    cast.length === 1 ? `With ${cast[0].name}` : "With a person";
  // "With" needs someone who can appear.
  const chosenPresenter =
    presenter === "with" && cast.length === 0 ? "auto" : presenter;

  const visible = data.ideas.filter((idea) => !idea.hidden);
  const hidden = data.ideas.filter((idea) => idea.hidden);
  const picturesOf = (ideaId: number): Thumbnail[] =>
    data.thumbnails.filter((picture) => picture.idea_id === ideaId);
  // The chosen picture is always in view: in its idea's card, or here when that idea is hidden.
  const visibleIds = new Set(visible.map((idea) => idea.id));
  const chosenElsewhere = data.thumbnails.find(
    (picture) =>
      picture.chosen &&
      (picture.idea_id === null || !visibleIds.has(picture.idea_id)),
  );
  const loose = data.thumbnails.filter(
    (picture) => picture.idea_id === null && !picture.chosen,
  );

  const start = (input: Omit<RunIdeasInput, "hint" | "presenter">) => {
    const trimmed = hint.trim();
    const several = input.count > 1;
    confirmThen(
      {
        title: several
          ? `Generate ${input.count} thumbnail ideas?`
          : "Generate a thumbnail idea?",
        body:
          (several
            ? "The model writes four ideas, then a prompt for each"
            : "The model writes one idea, then its prompt") +
          (input.then === "picture"
            ? ", and each prompt is drawn on the remote server."
            : ". Nothing is drawn until you press Generate picture.") +
          " Your other ideas stay.",
        cost: ideasCost(input.count, input.then),
        confirmLabel: "Generate",
      },
      () =>
        run.mutate(
          {
            ...input,
            hint: trimmed === "" ? null : trimmed,
            presenter: chosenPresenter,
          },
          { onSuccess: () => setHint("") },
        ),
    );
  };
  const disabled = blocked !== null || writing || run.isPending;

  return (
    <Stack gap="sm">
      <ThumbnailOwnPicture
        projectId={projectId}
        targetWidth={data.width}
        targetHeight={data.height}
      />

      {blocked !== null ? (
        <Text size="sm" c="dimmed">
          {blocked}
        </Text>
      ) : (
        <Stack gap="xs">
          <Textarea
            label="Hint for a new idea (optional)"
            description="What the picture could be about or look like. The model follows it as far as the click rules allow."
            placeholder="For example: the presenter holding the broken lock, shocked"
            autosize
            minRows={1}
            maxRows={4}
            maxLength={MAX_HINT_CHARS}
            value={hint}
            onChange={(event) => setHint(event.currentTarget.value)}
          />
          <Group gap="xs" align="center">
            <SegmentedControl
              size="xs"
              value={chosenPresenter}
              onChange={(value) => setPresenter(value as ThumbnailPresenter)}
              data={[
                {
                  value: "with",
                  label: withLabel,
                  disabled: cast.length === 0,
                },
                { value: "without", label: "Without people" },
                { value: "auto", label: "Model decides" },
              ]}
            />
          </Group>
          <Group gap="xs">
            <Button
              variant="default"
              disabled={disabled}
              loading={run.isPending && run.variables?.then === "prompt"}
              onClick={() => start({ count: 1, then: "prompt" })}
              rightSection={<CostIcon cost={ideasCost(1, "prompt")} />}
            >
              Generate idea
            </Button>
            <Button
              disabled={disabled}
              loading={run.isPending && run.variables?.then === "picture"}
              onClick={() => start({ count: 1, then: "picture" })}
              rightSection={<CostIcon cost={ideasCost(1, "picture")} />}
            >
              Generate idea and picture
            </Button>
            <Menu position="bottom-start" withinPortal>
              <Menu.Target>
                <Button
                  variant="subtle"
                  disabled={disabled}
                  rightSection={<Icons.menu size={ICON_SIZE.button} />}
                >
                  4 new ideas
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item
                  onClick={() => start({ count: 4, then: "prompt" })}
                  rightSection={<CostIcon cost={ideasCost(4, "prompt")} />}
                >
                  4 ideas with their prompts
                </Menu.Item>
                <Menu.Item
                  onClick={() => start({ count: 4, then: "picture" })}
                  rightSection={<CostIcon cost={ideasCost(4, "picture")} />}
                >
                  4 ideas, prompts and pictures
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
          <Text size="xs" c="dimmed">
            Generate idea stops once the idea's prompt is written, so you can
            read it before drawing. Generate idea and picture goes on to the picture.
          </Text>
        </Stack>
      )}

      {job && job.status !== "succeeded" && job.status !== "failed" && (
        <JobStatusBadge job={job} />
      )}
      {job?.status === "failed" && !writing && (
        <Alert color="red" title="The last ideas could not be written">
          {job.error ?? "The job failed."}
        </Alert>
      )}

      {chosenElsewhere && (
        <Stack gap="xs">
          <Title order={6}>Chosen thumbnail</Title>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
            <ThumbnailCard projectId={projectId} thumbnail={chosenElsewhere} />
          </SimpleGrid>
        </Stack>
      )}

      {visible.length === 0 && !writing && blocked === null && (
        <Text size="sm" c="dimmed">
          There are no thumbnail ideas yet. Generate one, ask for four, or use your own picture.
        </Text>
      )}
      {visible.map((idea) => (
        <ThumbnailIdeaCard
          key={idea.id}
          projectId={projectId}
          idea={idea}
          pictures={picturesOf(idea.id)}
          cast={cast}
          places={data.places}
        />
      ))}

      {hidden.length > 0 && (
        <Stack gap="xs">
          <Group>
            <Button
              variant="subtle"
              size="compact-sm"
              onClick={() => setShowHidden((open) => !open)}
            >
              {showHidden
                ? "Hide the hidden ideas"
                : `Hidden ideas (${hidden.length})`}
            </Button>
          </Group>
          {showHidden &&
            hidden.map((idea) => (
              <ThumbnailIdeaCard
                key={idea.id}
                projectId={projectId}
                idea={idea}
                pictures={picturesOf(idea.id)}
                cast={cast}
                places={data.places}
              />
            ))}
        </Stack>
      )}

      {loose.length > 0 && (
        <Stack gap="xs">
          <Title order={6}>Other pictures</Title>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
            {loose.map((picture) => (
              <ThumbnailCard
                key={picture.id}
                projectId={projectId}
                thumbnail={picture}
              />
            ))}
          </SimpleGrid>
        </Stack>
      )}
    </Stack>
  );
}
