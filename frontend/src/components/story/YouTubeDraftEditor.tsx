import { useEffect, useState } from "react";
import { Stack, TagsInput, TextInput, Textarea } from "@mantine/core";

import { describeError } from "../../api/errors";
import type { YouTubeDraft } from "../../api/youtube";
import { FormShell } from "../../ui/forms";
import {
  DESCRIPTION_MAX_BYTES,
  HASHTAGS_MAX,
  TAGS_MAX_CHARS,
  TITLE_MAX_CHARS,
  descriptionBytes,
  draftProblems,
  normalizedDescription,
  normalizedHashtag,
  normalizedTitle,
  tagsLength,
  titleLength,
} from "./youtubeLimits";

export type YouTubeDraftEdit = {
  title: string;
  description: string;
  hashtags: string[];
  tags: string[];
};

type YouTubeDraftEditorProps = {
  draft: YouTubeDraft;
  /** True while the draft is being written: nothing can be changed. */
  busy: boolean;
  saving: boolean;
  saveError: unknown;
  onSave: (edit: YouTubeDraftEdit) => void;
  /** Tells the panel whether there are edits that are not saved yet. */
  onDirtyChange: (dirty: boolean) => void;
};

/** A tag as it is saved: blank space collapsed and trimmed. */
function normalizedTag(tag: string): string {
  return tag.split(/\s+/).filter(Boolean).join(" ");
}

/**
 * The title, the description, the hashtags and the tags of a draft, with YouTube's limits shown
 * as the owner types. Hashtags and tags use the same input (UX-023): type one and press Enter or a
 * comma. Saving adds a version written by the owner; the save bar says why a draft that breaks a
 * limit cannot be saved, and leaving with edits asks first (`FormShell`). The panel remounts it
 * with the render and the draft's version as the key, so a new version starts clean; Regenerate
 * the draft asks first when there are edits (UX-001).
 */
export function YouTubeDraftEditor({ draft, busy, saving, saveError, onSave, onDirtyChange }: YouTubeDraftEditorProps) {
  const [title, setTitle] = useState(draft.title);
  const [description, setDescription] = useState(draft.description);
  const [hashtags, setHashtags] = useState<string[]>(draft.hashtags);
  const [tags, setTags] = useState<string[]>(draft.tags);

  const changed =
    normalizedTitle(title) !== draft.title ||
    normalizedDescription(description) !== draft.description ||
    hashtags.join(" ") !== draft.hashtags.join(" ") ||
    tags.join(",") !== draft.tags.join(",");
  useEffect(() => {
    onDirtyChange(changed);
  }, [changed, onDirtyChange]);
  // Gone, it holds no edits any more (a stale "dirty" could block Upload).
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  const problems = draftProblems({ title, description, hashtags, tags });
  const tagChars = tagsLength(tags);
  const titleChars = titleLength(title);
  const bytes = descriptionBytes(description, hashtags);

  const discard = () => {
    setTitle(draft.title);
    setDescription(draft.description);
    setHashtags(draft.hashtags);
    setTags(draft.tags);
  };

  return (
    <FormShell
      dirty={changed}
      onSave={() => onSave({ title, description, hashtags, tags })}
      onDiscard={discard}
      saving={saving}
      problems={busy ? ["The draft is being written now."] : problems}
      error={saveError ? describeError(saveError) : null}
      saveLabel="Save as my version"
    >
      <Stack gap="sm">
        <TextInput
          label="Title"
          description={`${titleChars} of ${TITLE_MAX_CHARS} characters`}
          value={title}
          disabled={busy}
          error={titleChars > TITLE_MAX_CHARS || /[<>]/.test(title)}
          onChange={(event) => setTitle(event.currentTarget.value)}
        />
        <Textarea
          label="Description"
          description={`${bytes.toLocaleString()} of ${DESCRIPTION_MAX_BYTES.toLocaleString()} bytes, counting the hashtags`}
          autosize
          minRows={4}
          maxRows={14}
          value={description}
          disabled={busy}
          error={bytes > DESCRIPTION_MAX_BYTES || /[<>]/.test(description)}
          onChange={(event) => setDescription(event.currentTarget.value)}
        />
        <TagsInput
          label="Hashtags"
          description={`${hashtags.length} of ${HASHTAGS_MAX}, one word each. The # is added when the video is sent.`}
          value={hashtags}
          splitChars={[",", " "]}
          acceptValueOnBlur
          disabled={busy}
          error={hashtags.length > HASHTAGS_MAX}
          onChange={(values) => setHashtags(values.map(normalizedHashtag).filter((tag) => tag !== ""))}
        />
        <TagsInput
          label="Tags"
          description={`${tagChars} of ${TAGS_MAX_CHARS} characters, as YouTube counts them. They help people find the video and are not shown on it.`}
          value={tags}
          splitChars={[","]}
          acceptValueOnBlur
          disabled={busy}
          error={tagChars > TAGS_MAX_CHARS}
          onChange={(values) => setTags(values.map(normalizedTag).filter((tag) => tag !== ""))}
        />
      </Stack>
    </FormShell>
  );
}
