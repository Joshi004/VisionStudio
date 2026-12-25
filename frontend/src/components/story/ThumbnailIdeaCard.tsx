import { useState } from "react";
import { Badge, Button, Checkbox, Group, Menu, Paper, Select, Stack, Text, Textarea } from "@mantine/core";

import { isJobActive } from "../../api/polling";
import {
  useDrawThumbnail,
  useHideThumbnailIdea,
  useRunThumbnailPrompt,
  useSaveThumbnailIdea,
  useSaveThumbnailPrompt,
  type Thumbnail,
  type ThumbnailCastOption,
  type ThumbnailIdea,
  type ThumbnailPlaceOption,
} from "../../api/thumbnails";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { ThumbnailIdeaEditor } from "./ThumbnailIdeaEditor";
import { strategyLabel, TEXT_AREA_LABELS } from "./thumbnailLabels";
import { Disclosure } from "../../ui/Disclosure";
import { IconAction } from "../../ui/IconAction";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { PaidButton } from "../../ui/PaidButton";
import { RegenerateDialog } from "../../ui/RegenerateDialog";
import { StatusBadge } from "../../ui/StatusBadge";
import { reasonsDetail } from "./renderModel";

/** The longest image prompt the backend accepts. */
const MAX_PROMPT_CHARS = 1200;

type ThumbnailIdeaCardProps = {
  projectId: number;
  idea: ThumbnailIdea;
  /** The pictures drawn from this idea, newest first. */
  pictures: Thumbnail[];
  cast: ThumbnailCastOption[];
  places: ThumbnailPlaceOption[];
};

/**
 * One thumbnail idea (UX-023): what the picture shows, its headline and who is on it; the image
 * prompt folded underneath (every version, or the owner's own); and drawing the picture. The
 * pictures themselves are in the gallery above, so the card only counts them.
 */
export function ThumbnailIdeaCard({ projectId, idea, pictures, cast, places }: ThumbnailIdeaCardProps) {
  const saveIdea = useSaveThumbnailIdea(projectId);
  const hide = useHideThumbnailIdea(projectId);
  const runPrompt = useRunThumbnailPrompt(projectId);
  const savePrompt = useSaveThumbnailPrompt(projectId);
  const draw = useDrawThumbnail(projectId);

  const [editingIdea, setEditingIdea] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState(false);
  const [promptText, setPromptText] = useState("");
  const [asking, setAsking] = useState(false);
  const [andDraw, setAndDraw] = useState(true);
  // The prompt version shown; null shows the newest.
  const [shownPromptId, setShownPromptId] = useState<number | null>(null);

  const content = idea.content;
  const person = content.people[0];
  const personName = person ? (cast.find((option) => option.id === person.id)?.name ?? person.id) : null;
  const place = content.environment
    ? (places.find((option) => option.id === content.environment)?.name ?? content.environment)
    : null;
  const writingPrompt = isJobActive(idea.prompt_job);
  const promptFailed = idea.prompt_job?.status === "failed" && !writingPrompt;
  const shownPrompt = idea.prompts.find((prompt) => prompt.id === shownPromptId) ?? idea.prompts[0] ?? null;
  const newestPromptId = idea.prompts[0]?.id ?? null;
  const drawing = pictures.some((picture) => isJobActive(picture.job));
  const hasPrompts = idea.prompts.length > 0;
  const promptVerb = hasPrompts ? "Regenerate" : "Generate";
  const pictureCost = { remoteJobs: 1, remoteUnit: "picture" } as const;

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start" wrap="nowrap" gap="xs">
          <Stack gap={4} style={{ minWidth: 0 }}>
            <Text fw={600}>
              Idea {idea.number}: {content.label}
            </Text>
            <Group gap={4}>
              {content.strategy && (
                <Badge variant="light" color="grape">
                  {strategyLabel(content.strategy)}
                </Badge>
              )}
              <Badge variant="light" color={personName ? "blue" : "gray"}>
                {personName ? `With ${personName}` : "No people"}
              </Badge>
              {place && (
                <Badge variant="light" color="teal">
                  {place}
                </Badge>
              )}
              {idea.source === "manual" && (
                <Badge variant="light" color="cyan">
                  Your edit
                </Badge>
              )}
              {idea.hidden && (
                <Badge variant="light" color="gray">
                  Hidden
                </Badge>
              )}
              {idea.reasons.length > 0 && <StatusBadge status="out_of_date" detail={reasonsDetail(idea.reasons)} />}
            </Group>
          </Stack>
          <Menu position="bottom-end" shadow="md" withinPortal>
            <Menu.Target>
              <IconAction icon={Icons.moreActions} label={`More for idea ${idea.number}`} />
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item leftSection={<Icons.edit size={ICON_SIZE.inline} />} onClick={() => setEditingIdea(true)}>
                Edit the idea…
              </Menu.Item>
              {shownPrompt && (
                <Menu.Item
                  leftSection={<Icons.edit size={ICON_SIZE.inline} />}
                  onClick={() => {
                    setPromptText(shownPrompt.prompt);
                    setEditingPrompt(true);
                  }}
                >
                  Edit the prompt…
                </Menu.Item>
              )}
              <Menu.Item
                leftSection={<Icons.regenerateWithNote size={ICON_SIZE.inline} />}
                rightSection={<Icons.paid size={ICON_SIZE.inline} />}
                disabled={writingPrompt || runPrompt.isPending}
                onClick={() => setAsking(true)}
              >
                {promptVerb} the prompt with a note…
              </Menu.Item>
              <Menu.Divider />
              <Menu.Item
                leftSection={idea.hidden ? <Icons.unarchive size={ICON_SIZE.inline} /> : <Icons.archive size={ICON_SIZE.inline} />}
                onClick={() => hide.mutate({ ideaId: idea.id, hidden: !idea.hidden })}
              >
                {idea.hidden ? "Show the idea again" : "Hide the idea"}
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>

        {editingIdea ? (
          <ThumbnailIdeaEditor
            content={content}
            cast={cast}
            places={places}
            saving={saveIdea.isPending}
            saveError={saveIdea.error}
            onSave={(edited) =>
              saveIdea.mutate({ ideaId: idea.id, content: edited }, { onSuccess: () => setEditingIdea(false) })
            }
            onCancel={() => setEditingIdea(false)}
          />
        ) : (
          <Stack gap={4}>
            <Text size="sm">{content.scene}</Text>
            {content.click_reason && (
              <Text size="xs" c="dimmed">
                Why it works: {content.click_reason}
              </Text>
            )}
            <Text size="xs" c="dimmed">
              Headline: {content.headline ? `“${content.headline}”` : "none"} (
              {TEXT_AREA_LABELS[content.text_area].toLowerCase()})
              {idea.request?.hint ? ` · Your hint: ${idea.request.hint}` : ""}
            </Text>
          </Stack>
        )}

        {editingPrompt ? (
          <Stack gap="xs">
            <Textarea
              label="Image prompt"
              autosize
              minRows={3}
              maxRows={10}
              maxLength={MAX_PROMPT_CHARS}
              description="Describe the picture only. When a person appears, use their name and do not describe their face or clothes."
              value={promptText}
              onChange={(event) => setPromptText(event.currentTarget.value)}
            />
            <Group gap="xs">
              <Button
                size="xs"
                loading={savePrompt.isPending}
                disabled={promptText.trim() === "" || promptText.trim() === shownPrompt?.prompt}
                onClick={() =>
                  savePrompt.mutate(
                    { ideaId: idea.id, prompt: promptText.trim() },
                    {
                      onSuccess: () => {
                        setEditingPrompt(false);
                        setShownPromptId(null);
                      },
                    },
                  )
                }
              >
                Save as my version
              </Button>
              <Button size="xs" variant="subtle" color="gray" onClick={() => setEditingPrompt(false)}>
                {promptText.trim() === shownPrompt?.prompt ? "Cancel" : "Discard changes"}
              </Button>
            </Group>
          </Stack>
        ) : (
          <Disclosure
            label={
              idea.prompts.length > 1 && shownPrompt
                ? `Image prompt, version ${shownPrompt.version} of ${idea.prompts.length}${shownPrompt.source === "manual" ? " (yours)" : ""}`
                : `Image prompt${shownPrompt?.source === "manual" ? " (yours)" : ""}`
            }
            disabled={idea.prompts.length === 0}
            rightSection={writingPrompt && idea.prompt_job ? <JobStatusBadge job={idea.prompt_job} /> : undefined}
          >
            {shownPrompt && (
              <Stack gap={6}>
                {idea.prompts.length > 1 && (
                  <Select
                    size="xs"
                    w={200}
                    allowDeselect={false}
                    aria-label="Prompt version"
                    data={idea.prompts.map((prompt) => ({
                      value: String(prompt.id),
                      label: `Version ${prompt.version}${prompt.source === "manual" ? " (yours)" : ""}${prompt.id === newestPromptId ? ", newest" : ""}`,
                    }))}
                    value={String(shownPrompt.id)}
                    onChange={(value) => value && setShownPromptId(Number(value))}
                  />
                )}
                <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
                  {shownPrompt.prompt}
                </Text>
                {shownPrompt.note && (
                  <Text size="xs" c="dimmed">
                    Written with your note: {shownPrompt.note}
                  </Text>
                )}
              </Stack>
            )}
          </Disclosure>
        )}
        {promptFailed && (
          <Text size="sm" c="red">
            The last prompt could not be written: {idea.prompt_job?.error ?? "the job failed."}
          </Text>
        )}

        <Group gap="xs">
          {shownPrompt === null && !writingPrompt ? (
            <PaidButton
              size="xs"
              cost={{ paidCalls: 1 }}
              confirm={{ title: "Generate the prompt?", confirmLabel: "Generate" }}
              onConfirm={() => setAsking(true)}
              // The note dialog states the cost and is the one question.
              askInstead={() => setAsking(true)}
              disabled={runPrompt.isPending}
            >
              Generate the prompt…
            </PaidButton>
          ) : (
            <PaidButton
              size="xs"
              variant="default"
              cost={pictureCost}
              disabled={shownPrompt === null || editingPrompt || writingPrompt}
              disabledReason={writingPrompt ? "The prompt is still being written." : null}
              loading={draw.isPending}
              confirm={{
                title: pictures.length > 0 ? "Regenerate the picture?" : "Generate the picture?",
                body: "The picture is drawn on the remote server. Earlier pictures stay.",
                confirmLabel: pictures.length > 0 ? "Regenerate" : "Generate",
              }}
              onConfirm={() => shownPrompt && draw.mutate({ ideaId: idea.id, promptId: shownPrompt.id })}
            >
              {pictures.length > 0 ? "Regenerate the picture" : "Generate the picture"}
              {shownPrompt && idea.prompts.length > 1 ? ` (version ${shownPrompt.version})` : ""}
            </PaidButton>
          )}
          <Text size="xs" c="dimmed">
            {drawing
              ? "A picture is being drawn."
              : pictures.length === 0
                ? "No picture yet."
                : `${pictures.length} ${pictures.length === 1 ? "picture" : "pictures"} in the gallery`}
          </Text>
        </Group>
      </Stack>

      <RegenerateDialog
        opened={asking}
        onClose={() => setAsking(false)}
        title={`${promptVerb} the prompt of idea ${idea.number}`}
        description={
          hasPrompts
            ? "The model writes the idea's next prompt. Earlier prompts and pictures stay."
            : "The model writes the idea's image prompt."
        }
        note="optional"
        noteLabel="A note for the prompt (optional)"
        notePlaceholder="For example: darker, closer on the face, more surprised"
        cost={andDraw ? { paidCalls: 1, remoteJobs: 1, remoteUnit: "picture" } : { paidCalls: 1 }}
        submitLabel={promptVerb}
        onSubmit={(note) =>
          runPrompt.mutateAsync(
            { ideaId: idea.id, note: note ?? null, draw: andDraw },
            { onSuccess: () => setShownPromptId(null) },
          )
        }
      >
        <Checkbox
          label="Draw the picture from it too"
          checked={andDraw}
          onChange={(event) => setAndDraw(event.currentTarget.checked)}
        />
      </RegenerateDialog>
    </Paper>
  );
}
