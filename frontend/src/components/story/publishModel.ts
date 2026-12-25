// The publish flow's rules (UX-023), without React: the four steps, the checklist of what stops
// Upload, and the declarations kept per render (UX-001).

import type { YouTubeDraft, YouTubePanel, YouTubeUpload } from "../../api/youtube";

/** The steps of the flow, in order: Render → Text → Thumbnail → Settings and upload. */
export type PublishStepKey = "render" | "text" | "thumbnail" | "upload";

export const PUBLISH_STEPS: { key: PublishStepKey; title: string }[] = [
  { key: "render", title: "Render" },
  { key: "text", title: "Text" },
  { key: "thumbnail", title: "Thumbnail" },
  { key: "upload", title: "Settings and upload" },
];

/** The element id of a step's section, for the checklist's links. */
export function publishStepId(key: PublishStepKey): string {
  return `publish-step-${key}`;
}

/**
 * One line of the checklist. `ok: false` stops Upload; `working` means it stops it only until a
 * job finishes. A `warning` is worth a look but stops nothing.
 */
export type CheckItem = {
  key: string;
  step: PublishStepKey;
  ok: boolean;
  working?: boolean;
  warning?: boolean;
  text: string;
};

export type Answer = "yes" | "no";

/**
 * The owner's answers to the two declarations, for one render (UX-001): a new version of the
 * draft keeps them, another render starts again at the defaults. `render` is `renderKey`'s value.
 */
export type Answers = { render: string | null; kids: Answer; synthetic: Answer };

// The declarations start at "Made for kids: No" and "Contains realistic AI content: Yes" (F-2).
// The owner can change either one; another render starts at these again.
export const DEFAULT_ANSWERS: Answers = { render: null, kids: "no", synthetic: "yes" };

/** Which render the panel shows: its number, or the render being made now. */
export function renderKey(panel: YouTubePanel | undefined): string | null {
  if (panel === undefined) {
    return null;
  }
  if (panel.render_number !== null) {
    return `render-${panel.render_number}`;
  }
  return panel.rendering !== null ? `rendering-${panel.rendering.job_id}` : null;
}

export function isUploadActive(upload: YouTubeUpload): boolean {
  return upload.state === "uploading" || upload.state === "processing" || upload.state === "finishing";
}

/**
 * Everything the owner checks before Upload, one line each, in the order of the steps. The lines
 * that are not `ok` are exactly what stops Upload (the server checks them again when Upload is
 * pressed); the warnings stop nothing.
 */
export function publishChecklist(input: {
  data: YouTubePanel;
  draft: YouTubeDraft | null;
  dirty: boolean;
  writing: boolean;
  picturesMaking: boolean;
  channelValue: string | null;
  channelTitle: string | null;
  rendering: boolean;
}): CheckItem[] {
  const { data, draft, dirty, writing, picturesMaking, channelValue, channelTitle, rendering } = input;
  const items: CheckItem[] = [];
  const selected = data.renders.find((render) => render.render_number === data.render_number);

  if (rendering) {
    items.push({ key: "render", step: "render", ok: false, working: true, text: "The video is still rendering." });
  } else {
    items.push({ key: "render", step: "render", ok: true, text: `Render ${data.render_number} is made.` });
    if (selected?.status === "out_of_date") {
      items.push({
        key: "render-old",
        step: "render",
        ok: true,
        warning: true,
        text: "The story changed since this render. You can still publish it.",
      });
    }
  }

  if (writing) {
    items.push({ key: "draft", step: "text", ok: false, working: true, text: "The draft is being written." });
  } else if (draft === null) {
    items.push({ key: "draft", step: "text", ok: false, text: "Write the draft first." });
  } else {
    items.push({ key: "draft", step: "text", ok: true, text: `Draft version ${draft.version} is ready.` });
  }
  if (dirty) {
    items.push({ key: "dirty", step: "text", ok: false, text: "Save your edits first." });
  }

  if (data.thumbnail.status === "making" || picturesMaking) {
    items.push({
      key: "thumbnail",
      step: "thumbnail",
      ok: false,
      working: true,
      text: "The thumbnails are still being made.",
    });
  } else if (data.thumbnail.thumbnail_id === null) {
    items.push({ key: "thumbnail", step: "thumbnail", ok: false, text: "There is no chosen thumbnail yet." });
  } else {
    items.push({ key: "thumbnail", step: "thumbnail", ok: true, text: "A thumbnail is in use." });
    if (data.thumbnail.status === "out_of_date") {
      items.push({
        key: "thumbnail-old",
        step: "thumbnail",
        ok: true,
        warning: true,
        text: "The thumbnail in use is out of date.",
      });
    }
  }

  if (channelValue === null) {
    items.push({ key: "channel", step: "upload", ok: false, text: "Choose a connected channel." });
  } else if (
    data.uploads.some(
      (upload) =>
        upload.render_number === data.render_number &&
        upload.channel_row_id === Number(channelValue) &&
        isUploadActive(upload),
    )
  ) {
    items.push({
      key: "channel",
      step: "upload",
      ok: false,
      working: true,
      text: "This render is already being uploaded to that channel.",
    });
  } else {
    items.push({ key: "channel", step: "upload", ok: true, text: `It goes to ${channelTitle ?? "the chosen channel"}.` });
  }
  return items;
}

/** How a step stands, from its lines: done, working on it, to do, or done with a warning. */
export function stepState(items: readonly CheckItem[], step: PublishStepKey): "done" | "running" | "needs_you" | "warning" {
  const own = items.filter((item) => item.step === step);
  if (own.some((item) => !item.ok && item.working)) return "running";
  if (own.some((item) => !item.ok)) return "needs_you";
  if (own.some((item) => item.warning)) return "warning";
  return "done";
}

/**
 * Where a draft that was written with its render started (YTF-004) says it came from, or null
 * when there is nothing to say.
 */
export function draftOrigin(draft: YouTubeDraft): string | null {
  if (draft.render_state === "not_made") {
    return "Drafted for a render that was not made.";
  }
  if (!draft.started_at_render) {
    return null;
  }
  if (draft.render_state === "rendering") {
    return "Drafted when this render was started.";
  }
  if (draft.render_state === "made" && draft.render_number !== null) {
    return `Drafted when render ${draft.render_number} was started.`;
  }
  return null;
}
