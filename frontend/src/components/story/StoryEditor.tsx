import { useState } from "react";
import { Alert, Button, Group, Stack, Tabs, Text, Textarea } from "@mantine/core";

import { describeError } from "../../api/errors";
import { usePipelineBoard } from "../../api/pipelineBoard";
import { useUpdateProject, type ProjectDetail } from "../../api/projects";
import { fetchStoryPreview, type StoryPreview } from "../../api/storyPreview";
import { formatDuration } from "../../format";
import { stepHelp } from "../../help";
import { confirmAction } from "../../ui/confirmAction";
import { useFormDraft, useUnsavedChanges } from "../../ui/forms";
import { Icons, ICON_SIZE } from "../../ui/icons";
import { InfoHint } from "../../ui/InfoHint";
import { useShortcut } from "../../ui/keyboard";
import { shortcutText } from "../../ui/shortcuts";
import { notify } from "../../ui/notify";
import { PanelHeader, StepSection } from "../../ui/step";
import { urlParam, useUrlState } from "../../ui/useUrlState";
import { KEY_SCOPES } from "../shell/keyboardMap";
import { StoryMarkup } from "./StoryMarkup";
import { hasEffects, storyEffects } from "./storyEffects";
import { StorySaveEffects } from "./StorySaveEffects";
import { countWords, estimateSeconds } from "./storyLength";
import classes from "./markup/markup.module.css";

/** The open tab in the address: `?mode=write`. "auto" opens Mark up once there is a story. */
const STORY_URL = { mode: urlParam.oneOf(["auto", "write", "markup"], "auto") };

const DISCARD_STORY = {
  title: "Discard your changes to the story?",
  body: "The story goes back to the saved text. What you typed since the last save is lost.",
  confirmLabel: "Discard changes",
  cancelLabel: "Keep editing",
  destructive: true,
};

/**
 * The project's story text (UX-024). **Write**: a full-height editor with its word count and
 * length, **Save story** (also ⌘S) and **Discard changes**; leaving with changes asks first, and a
 * change saved elsewhere never replaces the draft (it offers **Load the newer version**). Before
 * saving, a question says what the save will do: the steps that go out of date, the graphics it
 * drops and the marks that lose their words (B-7, `POST /api/projects/{id}/story-preview`).
 * **Mark up**: the saved story with its marks (`StoryMarkup`).
 */
export function StoryEditor({ project }: { project: ProjectDetail }) {
  const update = useUpdateProject(project.id);
  const board = usePipelineBoard(project.id);
  const form = useFormDraft(project.script_text ?? "");
  const draft = form.draft;
  const dirty = form.dirty;
  useUnsavedChanges(dirty);
  const [checking, setChecking] = useState(false);

  // Only a continuous explainer with graphics, evidence or footage on has words to mark.
  const marksUp =
    project.voice_track === "continuous" && (project.graphics || project.evidence || project.footage);
  const [url, setUrl] = useUrlState(STORY_URL);
  const tab = !marksUp ? "write" : url.mode === "auto" ? (project.script_text !== null ? "markup" : "write") : url.mode;

  const words = countWords(draft);
  const { words_per_minute: wordsPerMinute, limit_seconds: limitSeconds } = project.story_length;
  const seconds = estimateSeconds(words, wordsPerMinute);
  const overLimit = seconds > limitSeconds;
  const saving = checking || update.isPending;

  async function save() {
    if (!dirty || saving) {
      return;
    }
    const text = draft;
    setChecking(true);
    let preview: StoryPreview | null = null;
    let previewError: string | null = null;
    try {
      preview = await fetchStoryPreview(project.id, text);
    } catch (error) {
      previewError = describeError(error);
    } finally {
      setChecking(false);
    }
    const effects = storyEffects(board.data, preview, previewError);
    if (
      hasEffects(effects) &&
      !(await confirmAction({
        title: "Save the story?",
        body: <StorySaveEffects effects={effects} />,
        confirmLabel: "Save story",
        cancelLabel: "Keep editing",
      }))
    ) {
      return;
    }
    update.mutate(
      { script_text: text },
      {
        onSuccess: (saved) => {
          form.acceptSaved(saved.script_text ?? "");
          const parts = [
            effects.steps.length > 0
              ? `${effects.steps.length} ${effects.steps.length === 1 ? "step is" : "steps are"} out of date now.`
              : null,
            effects.graphicsDropped.length > 0
              ? `${effects.graphicsDropped.length} ${effects.graphicsDropped.length === 1 ? "graphic was" : "graphics were"} removed.`
              : null,
          ].filter(Boolean);
          notify.success(parts.length > 0 ? parts.join(" ") : undefined, {
            title: "Story saved",
            action:
              effects.steps.length > 0
                ? { label: "Out of date", to: `/projects/${project.id}/pipeline/out_of_date` }
                : undefined,
          });
        },
      },
    );
  }

  async function discard() {
    if (dirty && (await confirmAction(DISCARD_STORY))) {
      form.discard();
      update.reset();
    }
  }

  // ⌘S saves from anywhere on the step, also while typing; it never opens the browser's own Save.
  useShortcut(
    "mod+s",
    (event) => {
      event.preventDefault();
      void save();
    },
    { scope: KEY_SCOPES.project, description: "Save the story", inFields: true },
  );

  const writeView = (
    <div className={classes.editor}>
      {form.hasNewer && (
        <Alert color="yellow" variant="light" icon={<Icons.changed size={ICON_SIZE.button} />} py={8}>
          <Group justify="space-between" gap="xs">
            <Text size="sm">The story was saved somewhere else while you were editing it.</Text>
            <Button size="compact-sm" variant="default" onClick={form.loadNewer}>
              Load the newer version
            </Button>
          </Group>
        </Alert>
      )}
      <Textarea
        className={classes.editorBox}
        aria-label="Story"
        placeholder="Paste or write the story here."
        value={draft}
        onChange={(event) => {
          const text = event.currentTarget.value;
          form.update(() => text);
          if (update.isError) {
            update.reset();
          }
        }}
        error={update.isError ? `Not saved: ${describeError(update.error)}` : undefined}
      />
      <div className={classes.editorFoot}>
        <span>
          {words.toLocaleString()} {words === 1 ? "word" : "words"} · about {formatDuration(seconds)} at{" "}
          {wordsPerMinute} words per minute
          {overLimit && (
            <Text span size="xs" c="yellow.8" fw={500}>
              {" "}
              · above the limit of {formatDuration(limitSeconds)}{" "}
              <InfoHint label="About the length limit" size="xs">
                {
                  "You can still save it, but the planning steps are designed for stories of about the limit or shorter, so later steps may struggle. The limit and the pace are in Settings, under Story."
                }
              </InfoHint>
            </Text>
          )}
        </span>
        <span>
          {dirty
            ? `Unsaved changes · ${shortcutText("mod+s")} saves`
            : project.script_text === null
              ? "Not saved yet"
              : "Saved"}
        </span>
      </div>
    </div>
  );

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Story text"
        help={stepHelp("story_text")}
        primary={
          <Button onClick={() => void save()} disabled={!dirty} loading={saving}>
            Save story
          </Button>
        }
        secondary={
          <Button variant="default" onClick={() => void discard()} disabled={!dirty || saving}>
            Discard changes
          </Button>
        }
      />
      {marksUp ? (
        <Tabs
          value={tab}
          keepMounted={false}
          onChange={(value) => setUrl({ mode: value === "write" ? "write" : "markup" })}
        >
          <Tabs.List mb="sm">
            <Tabs.Tab value="write">Write{dirty ? " ●" : ""}</Tabs.Tab>
            <Tabs.Tab value="markup">Mark up</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="write">{writeView}</Tabs.Panel>
          <Tabs.Panel value="markup">
            {/* The mark-up's own heading and actions stay in the panel; the step header holds the story's. */}
            <StepSection>
              <StoryMarkup project={project} hasUnsavedStory={dirty} onGoToWrite={() => setUrl({ mode: "write" })} />
            </StepSection>
          </Tabs.Panel>
        </Tabs>
      ) : (
        writeView
      )}
    </Stack>
  );
}
