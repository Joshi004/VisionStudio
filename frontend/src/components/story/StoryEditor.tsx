import { useState } from "react";
import { Alert, Button, Group, Stack, Tabs, Text, Textarea } from "@mantine/core";

import { describeError } from "../../api/errors";
import { useUpdateProject, type ProjectDetail } from "../../api/projects";
import { useUnsavedChanges } from "../../ui/forms/useUnsavedChanges";
import { StoryMarkup } from "./StoryMarkup";
import { countWords, estimateSeconds } from "./storyLength";
import { formatDuration } from "../../format";
import { stepHelp } from "../../help";
import { PanelHeader, StepSection } from "../../ui/step";

type DraftProps = {
  draft: string;
  wordsPerMinute: number;
  limitSeconds: number;
  isSaved: boolean;
  unchanged: boolean;
  error: string | null;
  onChange: (text: string) => void;
};

/** The story box, its length, and what went wrong with the last save. Save is in the header. */
function StoryDraft({
  draft,
  wordsPerMinute,
  limitSeconds,
  isSaved,
  unchanged,
  error,
  onChange,
}: DraftProps) {
  const words = countWords(draft);
  const seconds = estimateSeconds(words, wordsPerMinute);
  const overLimit = seconds > limitSeconds;

  return (
    <Stack gap="sm">
      <Textarea
        aria-label="Story"
        placeholder="Paste the story here."
        value={draft}
        onChange={(event) => onChange(event.currentTarget.value)}
        autosize
        minRows={8}
        maxRows={30}
      />
      <Group justify="space-between">
        <Text size="xs" c="dimmed">
          {words} words · about {formatDuration(seconds)} at {wordsPerMinute} words per minute
        </Text>
        {isSaved && unchanged && (
          <Text size="sm" c="teal">
            Saved
          </Text>
        )}
      </Group>
      {overLimit && (
        <Alert color="yellow" title="This story is long">
          It is estimated at {formatDuration(seconds)}, above the limit of{" "}
          {formatDuration(limitSeconds)}. You can still save it, but the planning stages are
          designed for stories of about that length or shorter, so later stages may struggle. The
          limit and the pace are in Settings, under Story.
        </Alert>
      )}
      {error && !unchanged && (
        <Alert color="red" title="The story was not saved">
          {error}
        </Alert>
      )}
    </Stack>
  );
}

/**
 * The project's story text. Write: paste it, save it, and see its estimated length. Mark up:
 * select words of the saved story and mark them as evidence, a graphic, or both.
 */
export function StoryEditor({ project }: { project: ProjectDetail }) {
  const update = useUpdateProject(project.id);
  const saved = project.script_text ?? "";
  // The draft starts again from the saved text whenever the saved story changes (after a save).
  const [draftState, setDraftState] = useState({ saved, text: saved });
  let draft = draftState.text;
  if (draftState.saved !== saved) {
    draft = saved;
    setDraftState({ saved, text: saved });
  }
  const unchanged = draft === saved;
  // Opening another step or page with a changed story asks first (UX-001).
  useUnsavedChanges(!unchanged);
  // How many suggested graphics the last save could no longer find in the changed story.
  const [droppedSuggestions, setDroppedSuggestions] = useState(0);
  // Only a continuous explainer with graphics, evidence or footage on has words to mark.
  const marksUp =
    project.voice_track === "continuous" &&
    (project.graphics || project.evidence || project.footage);
  // A saved story opens on Mark up; a new project starts on Write.
  const [tab, setTab] = useState<string>(project.script_text !== null && marksUp ? "markup" : "write");

  function save() {
    const before = project.graphic_suggestions.length;
    update.mutate(
      { script_text: draft },
      {
        onSuccess: (updated) =>
          setDroppedSuggestions(Math.max(0, before - updated.graphic_suggestions.length)),
      },
    );
  }

  const draftView = (
    <StoryDraft
      draft={draft}
      wordsPerMinute={project.story_length.words_per_minute}
      limitSeconds={project.story_length.limit_seconds}
      isSaved={update.isSuccess}
      unchanged={unchanged}
      error={update.isError ? describeError(update.error) : null}
      onChange={(text) => {
        setDraftState({ saved, text });
        update.reset();
        setDroppedSuggestions(0);
      }}
    />
  );

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Story text"
        help={stepHelp("story_text")}
        primary={
          <Button onClick={save} disabled={unchanged} loading={update.isPending}>
            Save story
          </Button>
        }
      />
      {marksUp ? (
        // Both panels stay mounted, so a draft is not lost when the reader switches tabs.
        <Tabs value={tab} onChange={(value) => setTab(value ?? "write")} keepMounted>
          <Tabs.List mb="sm">
            <Tabs.Tab value="write">Write</Tabs.Tab>
            <Tabs.Tab value="markup">Mark up</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="write">{draftView}</Tabs.Panel>
          <Tabs.Panel value="markup">
            {/* The mark-up has its own heading and actions; the step header holds the story's. */}
            <StepSection>
              <StoryMarkup
                project={project}
                hasUnsavedStory={!unchanged}
                onGoToWrite={() => setTab("write")}
              />
            </StepSection>
          </Tabs.Panel>
        </Tabs>
      ) : (
        draftView
      )}
      {droppedSuggestions > 0 && (
        <Alert color="yellow" title="Some graphic suggestions were removed">
          {droppedSuggestions === 1
            ? "1 graphic suggestion"
            : `${droppedSuggestions} graphic suggestions`}{" "}
          no longer matched the changed story and were removed.
        </Alert>
      )}
    </Stack>
  );
}
