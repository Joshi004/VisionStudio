import { api } from "../../../api/client";
import { ApiError, detailMessage } from "../../../api/errors";
import type { GraphicSuggestion, GraphicSuggestionInput } from "../../../api/projects";
import type { MarkEntry } from "./markModel";

/**
 * The per-item requests the bulk actions loop over (D-8). They are plain requests, not
 * mutations: the runner reports each failure in its result dialog, so no error toast should come
 * from every item too. The caller loads the lists again once the run has ended.
 */

function failed(error: unknown, what: string, status: number): never {
  throw new ApiError(detailMessage(error, `${what} (HTTP ${status}).`), status);
}

/**
 * Keeps or dismisses a suggestion, or takes it back to undecided (`kept` null, the undo of Keep
 * and Dismiss).
 */
export async function setKept(projectId: number, entry: MarkEntry, kept: boolean | null): Promise<void> {
  const { kind, id } = entry.ref;
  if (kind === "claim") {
    const { data, error, response } = await api.PATCH("/api/projects/{project_id}/evidence-claims/{claim_id}", {
      params: { path: { project_id: projectId, claim_id: id } },
      body: { kept },
    });
    if (!data) {
      failed(error, "Could not change the claim", response.status);
    }
    return;
  }
  if (kind === "footage") {
    const { data, error, response } = await api.PATCH("/api/projects/{project_id}/footage-marks/{mark_id}", {
      params: { path: { project_id: projectId, mark_id: id } },
      body: { kept },
    });
    if (!data) {
      failed(error, "Could not change the footage mark", response.status);
    }
    return;
  }
  if (kind === "proposal") {
    const { data, error, response } = await api.PATCH(
      "/api/projects/{project_id}/graphic-proposals/{proposal_id}",
      { params: { path: { project_id: projectId, proposal_id: id } }, body: { kept } },
    );
    if (!data) {
      failed(error, "Could not change the graphic suggestion", response.status);
    }
    return;
  }
  throw new Error("Your own graphics are always kept.");
}

/**
 * Puts a suggestion back where it was before Keep or Dismiss. A dismissed graphic suggestion
 * that was kept goes back to undecided first: a kept one cannot be dismissed directly.
 */
export async function restoreKept(projectId: number, entry: MarkEntry): Promise<void> {
  if (entry.kept === null) {
    await setKept(projectId, entry, null);
    return;
  }
  if (entry.ref.kind === "proposal" && entry.kept === false) {
    await setKept(projectId, entry, null);
  }
  await setKept(projectId, entry, entry.kept);
}

/** Removes one of the owner's claims or footage marks. */
export async function removeMark(projectId: number, entry: MarkEntry): Promise<void> {
  const { kind, id } = entry.ref;
  if (kind === "claim") {
    const { data, error, response } = await api.DELETE("/api/projects/{project_id}/evidence-claims/{claim_id}", {
      params: { path: { project_id: projectId, claim_id: id } },
    });
    if (!data) {
      failed(error, "Could not remove the claim", response.status);
    }
    return;
  }
  if (kind === "footage") {
    const { data, error, response } = await api.DELETE("/api/projects/{project_id}/footage-marks/{mark_id}", {
      params: { path: { project_id: projectId, mark_id: id } },
    });
    if (!data) {
      failed(error, "Could not remove the footage mark", response.status);
    }
    return;
  }
  throw new Error("Only your own marks can be removed.");
}

/** Replaces the owner's graphics; answers the list as saved. */
export async function putGraphics(
  projectId: number,
  suggestions: GraphicSuggestionInput[],
): Promise<GraphicSuggestion[]> {
  const { data, error, response } = await api.PUT("/api/projects/{project_id}/graphic-suggestions", {
    params: { path: { project_id: projectId } },
    body: { suggestions },
  });
  if (!data) {
    failed(error, "Could not save the graphics", response.status);
  }
  return data.graphic_suggestions;
}
