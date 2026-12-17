import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Group,
  List,
  Loader,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";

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
import { ThumbnailCard } from "./ThumbnailCard";
import { ThumbnailIdeaEditor } from "./ThumbnailIdeaEditor";
import { strategyLabel, TEXT_AREA_LABELS } from "./thumbnailLabels";
import { CostIcon } from "../../ui/CostLine";
import { confirmThen } from "../../ui/confirmAction";
import { StatusBadge } from "../../ui/status";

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
 * One thumbnail idea and its three steps: the idea (what the picture shows, the headline, who is
 * on it), the prompt the image model draws from (every version, a note for a new one, or the
 * owner's own), and the pictures drawn from it.
 */
export function ThumbnailIdeaCard({
  projectId,
  idea,
  pictures,
  cast,
  places,
}: ThumbnailIdeaCardProps) {
  const saveIdea = useSaveThumbnailIdea(projectId);
  const hide = useHideThumbnailIdea(projectId);
  const runPrompt = useRunThumbnailPrompt(projectId);
  const savePrompt = useSaveThumbnailPrompt(projectId);
  const draw = useDrawThumbnail(projectId);

  const [editingIdea, setEditingIdea] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState(false);
  const [promptText, setPromptText] = useState("");
  const [note, setNote] = useState("");
  // The prompt version shown; null shows the newest.
  const [shownPromptId, setShownPromptId] = useState<number | null>(null);

  const content = idea.content;
  const person = content.people[0];
  const personName = person
    ? (cast.find((option) => option.id === person.id)?.name ?? person.id)
    : null;
  const place = content.environment
    ? (places.find((option) => option.id === content.environment)?.name ??
      content.environment)
    : null;
  const writingPrompt = isJobActive(idea.prompt_job);
  const promptFailed = idea.prompt_job?.status === "failed";
  const shownPrompt =
    idea.prompts.find((prompt) => prompt.id === shownPromptId) ??
    idea.prompts[0] ??
    null;
  const newestPromptId = idea.prompts[0]?.id ?? null;
  const drawing = pictures.some((picture) => isJobActive(picture.job));

  const askForPrompt = (andDraw: boolean) => {
    const trimmed = note.trim();
    confirmThen(
      {
        title: andDraw
          ? `${idea.prompts.length > 0 ? "Regenerate" : "Generate"} the prompt and the picture?`
          : `${idea.prompts.length > 0 ? "Regenerate" : "Generate"} the prompt?`,
        body: andDraw
          ? "The model writes the idea's next prompt, then it is drawn on the remote server. Earlier prompts and pictures stay."
          : "The model writes the idea's next prompt. Earlier prompts stay. Nothing is drawn until you press Generate picture.",
        cost: andDraw ? { paidCalls: 1, remoteJobs: 1, remoteUnit: "picture" } : { paidCalls: 1 },
        confirmLabel: idea.prompts.length > 0 ? "Regenerate" : "Generate",
      },
      () =>
        runPrompt.mutate(
          { ideaId: idea.id, note: trimmed === "" ? null : trimmed, draw: andDraw },
          {
            onSuccess: () => {
              setNote("");
              setShownPromptId(null);
            },
          },
        ),
    );
  };

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start" wrap="nowrap">
          <Stack gap={4}>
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
              {idea.reasons.length > 0 && (
                <StatusBadge status="out_of_date" detail={idea.reasons.join(" ")} />
              )}
            </Group>
          </Stack>
          <Button
            variant="subtle"
            color="gray"
            size="compact-sm"
            loading={hide.isPending}
            onClick={() =>
              hide.mutate({ ideaId: idea.id, hidden: !idea.hidden })
            }
          >
            {idea.hidden ? "Show" : "Hide"}
          </Button>
        </Group>

        {/* 1. The idea */}
        {editingIdea ? (
          <ThumbnailIdeaEditor
            content={content}
            cast={cast}
            places={places}
            saving={saveIdea.isPending}
            saveError={saveIdea.error}
            onSave={(edited) =>
              saveIdea.mutate(
                { ideaId: idea.id, content: edited },
                { onSuccess: () => setEditingIdea(false) },
              )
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
              Headline: {content.headline ? `"${content.headline}"` : "none"} (
              {TEXT_AREA_LABELS[content.text_area].toLowerCase()})
            </Text>
            {idea.request?.hint && (
              <Text size="xs" c="dimmed">
                Your hint: {idea.request.hint}
              </Text>
            )}
            <Group>
              <Button
                variant="subtle"
                size="compact-xs"
                onClick={() => setEditingIdea(true)}
              >
                Edit idea
              </Button>
            </Group>
          </Stack>
        )}

        {/* 2. The prompt */}
        <Stack gap="xs">
          <Group gap="xs">
            <Text size="sm" fw={500}>
              Image prompt
            </Text>
            {idea.prompts.length > 1 && (
              <Select
                size="xs"
                w={170}
                allowDeselect={false}
                aria-label="Prompt version"
                data={idea.prompts.map((prompt) => ({
                  value: String(prompt.id),
                  label: `Version ${prompt.version}${prompt.source === "manual" ? " (yours)" : ""}${prompt.id === newestPromptId ? ", newest" : ""}`,
                }))}
                value={shownPrompt ? String(shownPrompt.id) : null}
                onChange={(value) => value && setShownPromptId(Number(value))}
              />
            )}
            {writingPrompt && <Loader size="xs" />}
            {idea.prompt_job && writingPrompt && (
              <JobStatusBadge job={idea.prompt_job} />
            )}
          </Group>
          {promptFailed && !writingPrompt && (
            <Alert color="red" title="The last prompt could not be written">
              {idea.prompt_job?.error ?? "The job failed."}
            </Alert>
          )}
          {editingPrompt ? (
            <Stack gap="xs">
              <Textarea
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
                  size="compact-sm"
                  loading={savePrompt.isPending}
                  disabled={
                    promptText.trim() === "" ||
                    promptText.trim() === shownPrompt?.prompt
                  }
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
                <Button
                  size="compact-sm"
                  variant="subtle"
                  color="gray"
                  onClick={() => setEditingPrompt(false)}
                >
                  {promptText.trim() === shownPrompt?.prompt ? "Cancel" : "Discard changes"}
                </Button>
              </Group>
            </Stack>
          ) : shownPrompt ? (
            <Stack gap={4}>
              <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
                {shownPrompt.prompt}
              </Text>
              {shownPrompt.note && (
                <Text size="xs" c="dimmed">
                  Written with your note: {shownPrompt.note}
                </Text>
              )}
              <Group>
                <Button
                  variant="subtle"
                  size="compact-xs"
                  onClick={() => {
                    setPromptText(shownPrompt.prompt);
                    setEditingPrompt(true);
                  }}
                >
                  Edit prompt
                </Button>
              </Group>
            </Stack>
          ) : (
            !writingPrompt && (
              <Text size="sm" c="dimmed">
                No prompt yet.
              </Text>
            )
          )}

          <Group align="flex-end" gap="xs">
            <TextInput
              style={{ flex: 1 }}
              size="xs"
              label={
                idea.prompts.length > 0
                  ? "A note for a new prompt (optional)"
                  : "A note for the prompt (optional)"
              }
              placeholder="For example: darker, closer on the face, more surprised"
              value={note}
              onChange={(event) => setNote(event.currentTarget.value)}
            />
            <Button
              size="xs"
              variant="default"
              loading={runPrompt.isPending && !runPrompt.variables?.draw}
              disabled={writingPrompt || runPrompt.isPending}
              onClick={() => askForPrompt(false)}
              rightSection={<CostIcon cost={{ paidCalls: 1 }} size={12} />}
            >
              {idea.prompts.length > 0 ? "Regenerate prompt" : "Generate prompt"}
            </Button>
            <Button
              size="xs"
              variant="default"
              loading={runPrompt.isPending && runPrompt.variables?.draw}
              disabled={writingPrompt || runPrompt.isPending}
              onClick={() => askForPrompt(true)}
              rightSection={
                <CostIcon cost={{ paidCalls: 1, remoteJobs: 1 }} size={12} />
              }
            >
              {idea.prompts.length > 0
                ? "Regenerate prompt and picture"
                : "Generate prompt and picture"}
            </Button>
          </Group>
        </Stack>

        {/* 3. The pictures */}
        <Stack gap="xs">
          <Group gap="xs">
            <Button
              size="sm"
              disabled={shownPrompt === null || editingPrompt}
              loading={draw.isPending}
              onClick={() =>
                shownPrompt &&
                confirmThen(
                  {
                    title: pictures.length > 0 ? "Regenerate the picture?" : "Generate the picture?",
                    body: "The picture is drawn on the remote server. Earlier pictures stay.",
                    cost: { remoteJobs: 1, remoteUnit: "picture" },
                    confirmLabel: pictures.length > 0 ? "Regenerate" : "Generate",
                  },
                  () => draw.mutate({ ideaId: idea.id, promptId: shownPrompt.id }),
                )
              }
              rightSection={<CostIcon cost={{ remoteJobs: 1, remoteUnit: "picture" }} />}
            >
              {pictures.length > 0 ? "Regenerate picture" : "Generate picture"}
              {shownPrompt && idea.prompts.length > 1
                ? ` (version ${shownPrompt.version})`
                : ""}
            </Button>
            {drawing && (
              <Text size="xs" c="dimmed">
                A picture is being drawn.
              </Text>
            )}
          </Group>
          {pictures.length > 0 && (
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              {pictures.map((picture) => (
                <ThumbnailCard
                  key={picture.id}
                  projectId={projectId}
                  thumbnail={picture}
                  label={
                    picture.prompt_version !== null
                      ? `Prompt version ${picture.prompt_version}`
                      : "Picture"
                  }
                />
              ))}
            </SimpleGrid>
          )}
        </Stack>

        {idea.reasons.length > 0 && (
          <List size="xs" c="dimmed">
            {idea.reasons.map((reason) => (
              <List.Item key={reason}>{reason}</List.Item>
            ))}
          </List>
        )}
      </Stack>
    </Paper>
  );
}
