import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./client";
import { ApiError, detailMessage } from "./errors";
import { invalidateAfterJobAction } from "./jobs";
import { mixKey } from "./mixMeter";
import { ACTIVE_POLL_MS, isJobActive } from "./polling";
import { PROJECTS_KEY, isValidProjectId } from "./projects";
import type { components } from "./schema";

export type GraphicProposalsState =
  components["schemas"]["GraphicProposalsState"];
export type GraphicProposal = components["schemas"]["GraphicProposalOut"];

/**
 * Every graphic proposals query of a project starts with this key. It also starts with the
 * project's own key, so saving the story (which refreshes the project) refreshes the proposals,
 * which are re-anchored on every read.
 */
export function graphicProposalsKey(projectId: number) {
  return [...PROJECTS_KEY, projectId, "graphic-proposals"] as const;
}

async function fetchGraphicProposals(projectId: number) {
  const { data, error, response } = await api.GET(
    "/api/projects/{project_id}/graphic-proposals",
    { params: { path: { project_id: projectId } } },
  );
  if (!data) {
    throw new ApiError(
      detailMessage(
        error,
        `Could not load the graphic proposals (HTTP ${response.status}).`,
      ),
      response.status,
    );
  }
  return data;
}

/**
 * The graphics GLM proposed, as they stand in the story, and the newest job. It is loaded again
 * every few seconds while the job is waiting or running.
 */
export function useGraphicProposals(projectId: number, enabled = true) {
  return useQuery({
    queryKey: graphicProposalsKey(projectId),
    queryFn: () => fetchGraphicProposals(projectId),
    enabled: enabled && isValidProjectId(projectId),
    refetchInterval: (query) =>
      isJobActive(query.state.data?.job) ? ACTIVE_POLL_MS : false,
  });
}

/**
 * Keeps or drops a proposal, or (`kept: null`, the undo of Keep and Dismiss) takes it back to
 * undecided. Keeping one adds its words to the project's suggested graphics, and undoing that
 * takes them out again, so every query of the project is loaded again (a graphic changes the shot
 * plan of its scene).
 */
export function useDecideGraphicProposal(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not change the graphic proposal" },
    mutationFn: async (input: { proposalId: string; kept: boolean | null }) => {
      const { data, error, response } = await api.PATCH(
        "/api/projects/{project_id}/graphic-proposals/{proposal_id}",
        {
          params: {
            path: { project_id: projectId, proposal_id: input.proposalId },
          },
          body: { kept: input.kept },
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(
            error,
            `Could not change the graphic proposal (HTTP ${response.status}).`,
          ),
          response.status,
        );
      }
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(graphicProposalsKey(projectId), data);
      void queryClient.invalidateQueries({ queryKey: PROJECTS_KEY });
      void queryClient.invalidateQueries({ queryKey: mixKey(projectId) });
    },
  });
}

/** Starts the job that asks GLM for graphics (a paid call). */
export function useSuggestGraphicProposals(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not get graphic suggestions" },
    mutationFn: async () => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/graphic-proposals/suggest",
        { params: { path: { project_id: projectId } } },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(
            error,
            `Could not get graphic suggestions (HTTP ${response.status}).`,
          ),
          response.status,
        );
      }
      return data;
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: graphicProposalsKey(projectId),
        }),
        queryClient.invalidateQueries({ queryKey: mixKey(projectId) }),
        invalidateAfterJobAction(queryClient),
      ]),
  });
}
