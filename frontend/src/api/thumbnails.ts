import { useRef } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";

import { api } from "./client";
import { ApiError, detailMessage } from "./errors";
import { invalidateAfterJobAction } from "./jobs";
import { ACTIVE_POLL_MS, isJobActive } from "./polling";
import { PROJECTS_KEY, isValidProjectId } from "./projects";
import type { components } from "./schema";

export type ThumbnailsState = components["schemas"]["ThumbnailsState"];
export type ThumbnailIdea = components["schemas"]["IdeaOut"];
export type ThumbnailIdeaContent = components["schemas"]["IdeaContentOut"];
export type ThumbnailIdeaInput = components["schemas"]["IdeaIn"];
export type ThumbnailPrompt = components["schemas"]["PromptOut"];
export type ThumbnailHooks = components["schemas"]["HooksOut"];
export type ThumbnailHook = components["schemas"]["HookOut"];
export type ThumbnailCastOption = components["schemas"]["CastOptionOut"];
export type ThumbnailPlaceOption = components["schemas"]["PlaceOptionOut"];
export type Thumbnail = components["schemas"]["ThumbnailOut"];
export type ThumbnailSource = components["schemas"]["ThumbnailSourceOut"];
export type ThumbnailOrigin = Thumbnail["origin"];
export type ThumbnailTextArea = ThumbnailIdeaContent["text_area"];
export type ThumbnailPresenter =
  components["schemas"]["IdeasRunIn"]["presenter"];

/** Every thumbnail query of a project starts with this key, so refreshing the project refreshes it. */
export function thumbnailsKey(projectId: number) {
  return [...PROJECTS_KEY, projectId, "thumbnails"] as const;
}

/**
 * Every Publish panel query of a project starts with this key, whatever render it shows. It is
 * defined here, and not in `youtube.ts`, because a change to a thumbnail also refreshes the
 * Publish panel (its chosen thumbnail and whether Upload is possible), and `youtube.ts` already
 * imports this file.
 */
export function youtubePanelKey(projectId: number) {
  return [...PROJECTS_KEY, projectId, "youtube"] as const;
}

async function fetchThumbnails(projectId: number) {
  const { data, error, response } = await api.GET(
    "/api/projects/{project_id}/thumbnails",
    {
      params: { path: { project_id: projectId } },
    },
  );
  if (!data) {
    throw new ApiError(
      detailMessage(
        error,
        `Could not load the thumbnails (HTTP ${response.status}).`,
      ),
      response.status,
    );
  }
  return data;
}

/** Whether an ideas job, a prompt job or a picture of the project is waiting or running. */
export function isThumbnailWorkActive(state: ThumbnailsState): boolean {
  return (
    isJobActive(state.job) ||
    state.ideas.some((idea) => isJobActive(idea.prompt_job)) ||
    state.thumbnails.some((thumbnail) => isJobActive(thumbnail.job))
  );
}

/**
 * Extra loads after the last busy one: a prompt starts a moment after its idea is stored, and a
 * picture a moment after its prompt.
 */
const GRACE_POLLS = 2;

/**
 * The thumbnail ideas with their prompts, the pictures drawn from them and why any is out of
 * date. It is loaded again every few seconds while ideas, a prompt or a picture are being made,
 * and twice more after that, because the next step starts just after the last one is stored and
 * nothing is "busy" in between.
 */
export function useThumbnails(projectId: number) {
  const gracePolls = useRef(0);
  return useQuery({
    queryKey: thumbnailsKey(projectId),
    queryFn: () => fetchThumbnails(projectId),
    enabled: isValidProjectId(projectId),
    refetchInterval: (query) => {
      const state = query.state.data;
      const busy = state !== undefined && isThumbnailWorkActive(state);
      if (busy) {
        gracePolls.current = GRACE_POLLS;
        return ACTIVE_POLL_MS;
      }
      if (gracePolls.current > 0) {
        gracePolls.current -= 1;
        return ACTIVE_POLL_MS;
      }
      return false;
    },
  });
}

/**
 * What the mutations that return the whole state do: show it at once, and refresh the job list
 * and the Publish panel (its chosen thumbnail and whether Upload is possible).
 */
function showState(
  queryClient: QueryClient,
  projectId: number,
  state: ThumbnailsState,
) {
  queryClient.setQueryData(thumbnailsKey(projectId), state);
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: youtubePanelKey(projectId) }),
    invalidateAfterJobAction(queryClient),
  ]);
}

/** What every mutation does when it fails: an error with the server's sentence. */
function failure(error: unknown, status: number, what: string): ApiError {
  return new ApiError(
    detailMessage(error, `Could not ${what} (HTTP ${status}).`),
    status,
  );
}

/** Refreshes everything a started job changes: the thumbnails, the Publish panel and the jobs. */
function refreshAfterStart(queryClient: QueryClient, projectId: number) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: thumbnailsKey(projectId) }),
    queryClient.invalidateQueries({ queryKey: youtubePanelKey(projectId) }),
    invalidateAfterJobAction(queryClient),
  ]);
}

export type RunIdeasInput = {
  /** One idea, or a set of four with four different strategies. */
  count: 1 | 4;
  /** What the owner would like, or null. */
  hint: string | null;
  presenter: ThumbnailPresenter;
  /** `prompt`: stop once each idea's prompt is written. `picture`: also draw it. */
  then: "prompt" | "picture";
};

/** Starts the job that writes one idea or four, and goes on to the prompt or the picture. */
export function useRunThumbnailIdeas(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not start the thumbnail ideas" },
    mutationFn: async (input: RunIdeasInput) => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/thumbnail-ideas/run",
        { params: { path: { project_id: projectId } }, body: input },
      );
      if (!data) {
        throw failure(error, response.status, "start the thumbnail ideas");
      }
      return data;
    },
    onSuccess: () => refreshAfterStart(queryClient, projectId),
  });
}

/** Saves the owner's edit of one idea as a new idea; the edited one is hidden. */
export function useSaveThumbnailIdea(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not save the idea", errorShownInline: true },
    mutationFn: async (input: {
      ideaId: number;
      content: ThumbnailIdeaInput;
    }) => {
      const { data, error, response } = await api.PUT(
        "/api/projects/{project_id}/thumbnail-ideas/{idea_id}",
        {
          params: { path: { project_id: projectId, idea_id: input.ideaId } },
          body: input.content,
        },
      );
      if (!data) {
        throw failure(error, response.status, "save the idea");
      }
      return data;
    },
    onSuccess: (state) => showState(queryClient, projectId, state),
  });
}

/** Hides an idea from the list, or shows it again. */
export function useHideThumbnailIdea(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not hide the idea" },
    mutationFn: async (input: { ideaId: number; hidden: boolean }) => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/thumbnail-ideas/{idea_id}/hidden",
        {
          params: { path: { project_id: projectId, idea_id: input.ideaId } },
          body: { hidden: input.hidden },
        },
      );
      if (!data) {
        throw failure(error, response.status, "hide the idea");
      }
      return data;
    },
    onSuccess: (state) => showState(queryClient, projectId, state),
  });
}

/** Starts the job that writes an idea's next prompt, with an optional note, and maybe draws it. */
export function useRunThumbnailPrompt(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not start the prompt" },
    mutationFn: async (input: {
      ideaId: number;
      note: string | null;
      draw: boolean;
    }) => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/thumbnail-ideas/{idea_id}/prompts/run",
        {
          params: { path: { project_id: projectId, idea_id: input.ideaId } },
          body: { note: input.note, then: input.draw ? "picture" : null },
        },
      );
      if (!data) {
        throw failure(error, response.status, "start the prompt");
      }
      return data;
    },
    onSuccess: (state) => showState(queryClient, projectId, state),
  });
}

/** Saves a prompt the owner wrote as the idea's next version. */
export function useSaveThumbnailPrompt(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not save the prompt" },
    mutationFn: async (input: { ideaId: number; prompt: string }) => {
      const { data, error, response } = await api.PUT(
        "/api/projects/{project_id}/thumbnail-ideas/{idea_id}/prompt",
        {
          params: { path: { project_id: projectId, idea_id: input.ideaId } },
          body: { prompt: input.prompt },
        },
      );
      if (!data) {
        throw failure(error, response.status, "save the prompt");
      }
      return data;
    },
    onSuccess: (state) => showState(queryClient, projectId, state),
  });
}

/** Draws one prompt of an idea (its newest when `promptId` is null). */
export function useDrawThumbnail(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not start the picture" },
    mutationFn: async (input: { ideaId: number; promptId: number | null }) => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/thumbnail-ideas/{idea_id}/pictures",
        {
          params: { path: { project_id: projectId, idea_id: input.ideaId } },
          body: { prompt_id: input.promptId },
        },
      );
      if (!data) {
        throw failure(error, response.status, "start the picture");
      }
      return data;
    },
    onSuccess: (state) => showState(queryClient, projectId, state),
  });
}

/** Changes the headline of one thumbnail. The text is drawn on the picture again. */
export function useSetThumbnailHeadline(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not change the headline" },
    mutationFn: async (input: { thumbnailId: number; headline: string }) => {
      const { data, error, response } = await api.PUT(
        "/api/projects/{project_id}/thumbnails/{thumbnail_id}/headline",
        {
          params: {
            path: { project_id: projectId, thumbnail_id: input.thumbnailId },
          },
          body: { headline: input.headline },
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(
            error,
            `Could not change the headline (HTTP ${response.status}).`,
          ),
          response.status,
        );
      }
      return data;
    },
    onSuccess: (state) => showState(queryClient, projectId, state),
  });
}

/** Marks one thumbnail as the chosen one, or takes the mark off. */
export function useChooseThumbnail(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not use this thumbnail" },
    mutationFn: async (input: { thumbnailId: number; chosen: boolean }) => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/thumbnails/{thumbnail_id}/choose",
        {
          params: {
            path: { project_id: projectId, thumbnail_id: input.thumbnailId },
          },
          body: { chosen: input.chosen },
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(
            error,
            `Could not choose the thumbnail (HTTP ${response.status}).`,
          ),
          response.status,
        );
      }
      return data;
    },
    onSuccess: (state) => showState(queryClient, projectId, state),
  });
}

/** Where a crop sits along each side, 0 to 1; null for the middle. */
export type ThumbnailCrop = { cropX: number | null; cropY: number | null };

/**
 * Makes a picture the owner uploaded (to the Image lab, with `useLabUpload`) a thumbnail, cropped
 * to the thumbnail size where the crop was placed, and puts it in use. Answers the whole state
 * and what the owner should know about the fit (`warnings`).
 */
export function useAddThumbnailUpload(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not use your picture" },
    mutationFn: async (input: { imageId: number } & ThumbnailCrop) => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/thumbnails/uploads",
        {
          params: { path: { project_id: projectId } },
          body: {
            image_id: input.imageId,
            crop_x: input.cropX,
            crop_y: input.cropY,
          },
        },
      );
      if (!data) {
        throw failure(error, response.status, "use your picture");
      }
      return data;
    },
    // The answer is the whole state with `warnings` added, which the cache can hold as it is.
    onSuccess: (state) => showState(queryClient, projectId, state),
  });
}

/** Moves the crop of an uploaded thumbnail. The picture is drawn again. */
export function useSetThumbnailCrop(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not change the crop" },
    mutationFn: async (input: { thumbnailId: number } & ThumbnailCrop) => {
      const { data, error, response } = await api.PUT(
        "/api/projects/{project_id}/thumbnails/{thumbnail_id}/crop",
        {
          params: {
            path: { project_id: projectId, thumbnail_id: input.thumbnailId },
          },
          body: { crop_x: input.cropX, crop_y: input.cropY },
        },
      );
      if (!data) {
        throw failure(error, response.status, "change the crop");
      }
      return data;
    },
    onSuccess: (state) => showState(queryClient, projectId, state),
  });
}
