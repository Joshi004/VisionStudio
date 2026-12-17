// The thumbnail step's rules (UX-023), without React: what a run of ideas costs, what a picture is
// called, and which pictures the gallery shows.

import type { Thumbnail, ThumbnailIdea, ThumbnailsState } from "../../api/thumbnails";
import type { Cost } from "../../ui/cost";

/**
 * What a run of ideas starts: up to two calls for the ideas (the hooks are skipped when they are
 * still current), one prompt call for each idea, and each picture when it goes on to draw.
 */
export function ideasCost(count: 1 | 4, draw: boolean): Cost {
  return {
    paidCalls: 2 + count,
    upTo: true,
    ...(draw ? { remoteJobs: count, remoteUnit: "picture" } : {}),
  };
}

/** What a picture is called in the gallery: "Idea 3", "Idea 3 · prompt 2", "Your picture". */
export function pictureLabeler(ideas: readonly ThumbnailIdea[]) {
  const byId = new Map(ideas.map((idea) => [idea.id, idea]));
  return (picture: Thumbnail): string => {
    if (picture.origin === "upload") {
      return "Your picture";
    }
    const idea = picture.idea_id !== null ? byId.get(picture.idea_id) : undefined;
    if (idea === undefined) {
      return "Picture";
    }
    const version = idea.prompts.length > 1 && picture.prompt_version !== null ? ` · prompt ${picture.prompt_version}` : "";
    return `Idea ${idea.number}${version}`;
  };
}

/**
 * The pictures the gallery shows, the one in use first: those of the visible ideas and the
 * owner's own (with the hidden ideas' too when they are shown). The one in use is always there.
 */
export function galleryPictures(state: ThumbnailsState, withHidden: boolean): Thumbnail[] {
  const hiddenIdeas = new Set(state.ideas.filter((idea) => idea.hidden).map((idea) => idea.id));
  const shown = state.thumbnails.filter(
    (picture) => picture.chosen || withHidden || picture.idea_id === null || !hiddenIdeas.has(picture.idea_id),
  );
  return [...shown.filter((picture) => picture.chosen), ...shown.filter((picture) => !picture.chosen)];
}
