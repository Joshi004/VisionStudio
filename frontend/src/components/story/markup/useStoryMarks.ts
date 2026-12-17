import { useCallback, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import {
  useEditEvidenceClaim,
  useEvidenceClaims,
  useMarkEvidenceClaim,
  useRemoveEvidenceClaim,
  useSuggestEvidenceClaims,
  type EvidenceClaimEdit,
} from "../../../api/evidenceClaims";
import { useFootageFiles, type FootageFile } from "../../../api/footageFiles";
import {
  useEditFootageMark,
  useFootageMarks,
  useMarkFootage,
  useRemoveFootageMark,
  useSuggestFootageMarks,
  type FootageMarkEdit,
} from "../../../api/footageMarks";
import {
  useDecideGraphicProposal,
  useGraphicProposals,
  useSuggestGraphicProposals,
} from "../../../api/graphicProposals";
import type { JobStatus } from "../../../api/jobs";
import { isJobActive } from "../../../api/polling";
import { refreshProject, useSetGraphicSuggestions, type ProjectDetail } from "../../../api/projects";
import type { EvidenceOptions, FootageOptions } from "../SelectionToolbar";
import {
  claimEntry,
  footageEntry,
  graphicEntry,
  proposalEntry,
  suggestionInput,
  type MarkEntry,
  type MarkRef,
  type MarkupLayer,
  type WordRange,
} from "./markModel";

/** The newest suggestion job of a layer, as the lists answer it. */
export type SuggestJob = {
  id: number;
  status: JobStatus;
  phase: string | null;
  error?: string | null;
} | null;

/** What a mark is made with from the selection bar (`SelectionToolbar`). */
export type MarkRequest =
  | { layer: "evidence"; range: WordRange; hint: string; kind: EvidenceOptions["kind"] }
  | { layer: "graphic"; range: WordRange; note: string }
  | { layer: "footage"; range: WordRange; note: string; kind: FootageOptions["kind"] };

const LOCK_REASON: Record<MarkupLayer, string> = {
  evidence: "Claims are being suggested. Wait for them to finish.",
  graphic: "Graphics are being suggested. Wait for them to finish.",
  footage: "Footage is being suggested. Wait for it to finish.",
};

/**
 * Everything the mark-up reads and does (UX-024): the claims, footage marks, graphic suggestions
 * and the owner's graphics of a project as one list of `MarkEntry`, the newest suggestion job of
 * each layer, and the actions. A running suggestion job locks only its own layer: the backend
 * refuses changes to a layer while its job runs (409), and nothing else.
 *
 * Pending state is per mark (`pending`): only the marks being changed wait.
 */
export function useStoryMarks(project: ProjectDetail) {
  const projectId = project.id;
  const queryClient = useQueryClient();
  const continuous = project.voice_track === "continuous";
  const has: Record<MarkupLayer, boolean> = {
    evidence: continuous && project.evidence,
    graphic: continuous && project.graphics,
    footage: continuous && project.footage,
  };

  const claimsQuery = useEvidenceClaims(projectId, has.evidence);
  const footageQuery = useFootageMarks(projectId, has.footage);
  const proposalsQuery = useGraphicProposals(projectId, has.graphic);
  const filesQuery = useFootageFiles(projectId, has.footage);

  const markClaim = useMarkEvidenceClaim(projectId);
  const editClaim = useEditEvidenceClaim(projectId);
  const removeClaim = useRemoveEvidenceClaim(projectId);
  const markFootage = useMarkFootage(projectId);
  const editFootage = useEditFootageMark(projectId);
  const removeFootage = useRemoveFootageMark(projectId);
  const decideProposal = useDecideGraphicProposal(projectId);
  const saveGraphics = useSetGraphicSuggestions(projectId);
  const suggestClaims = useSuggestEvidenceClaims(projectId);
  const suggestFootage = useSuggestFootageMarks(projectId);
  const suggestGraphics = useSuggestGraphicProposals(projectId);

  const [pending, setPending] = useState<ReadonlySet<string>>(() => new Set());
  const [marking, setMarking] = useState(false);

  const graphics = useMemo(
    () => (has.graphic ? project.graphic_suggestions : []),
    [has.graphic, project.graphic_suggestions],
  );

  const entries = useMemo(() => {
    const list: MarkEntry[] = [
      ...(has.evidence ? (claimsQuery.data?.claims ?? []) : []).map(claimEntry),
      ...(has.footage ? (footageQuery.data?.marks ?? []) : []).map(footageEntry),
      ...graphics.map(graphicEntry),
      // A kept graphic suggestion is one of the graphics now, and is shown as one.
      ...(has.graphic ? (proposalsQuery.data?.proposals ?? []) : [])
        .filter((proposal) => proposal.kept !== true)
        .map(proposalEntry),
    ];
    return list.sort((a, b) => a.start - b.start || a.key.localeCompare(b.key));
  }, [has.evidence, has.footage, has.graphic, claimsQuery.data, footageQuery.data, graphics, proposalsQuery.data]);

  const byKey = useMemo(() => new Map(entries.map((entry) => [entry.key, entry])), [entries]);

  const find = useCallback(
    (ref: MarkRef | null): MarkEntry | null =>
      ref === null ? null : (byKey.get(`${ref.kind}-${ref.id}`) ?? null),
    [byKey],
  );

  // The owner's files on each footage mark, in the order they are shown.
  const filesByMark = useMemo(() => {
    const byMark = new Map<string, FootageFile[]>();
    for (const file of has.footage ? (filesQuery.data?.files ?? []) : []) {
      byMark.set(file.mark_id, [...(byMark.get(file.mark_id) ?? []), file]);
    }
    return byMark;
  }, [has.footage, filesQuery.data]);

  const jobs: Record<MarkupLayer, SuggestJob> = {
    evidence: claimsQuery.data?.job ?? null,
    graphic: proposalsQuery.data?.job ?? null,
    footage: footageQuery.data?.job ?? null,
  };
  const locked: Record<MarkupLayer, boolean> = {
    evidence: isJobActive(jobs.evidence) || suggestClaims.isPending,
    graphic: isJobActive(jobs.graphic) || suggestGraphics.isPending,
    footage: isJobActive(jobs.footage) || suggestFootage.isPending,
  };
  /** Why a layer cannot be changed now, or null. */
  const lockReason = (layer: MarkupLayer): string | null => (locked[layer] ? LOCK_REASON[layer] : null);

  function withPending(key: string, run: () => Promise<unknown>) {
    setPending((current) => new Set(current).add(key));
    run()
      .catch(() => {
        // The mutation's own error toast says what went wrong.
      })
      .finally(() =>
        setPending((current) => {
          const next = new Set(current);
          next.delete(key);
          return next;
        }),
      );
  }

  /** Marks the pending state of many marks at once, for the bulk runner. */
  const setManyPending = useCallback((keys: readonly string[], on: boolean) => {
    setPending((current) => {
      const next = new Set(current);
      for (const key of keys) {
        if (on) {
          next.add(key);
        } else {
          next.delete(key);
        }
      }
      return next;
    });
  }, []);

  /** The owner's graphics as they are sent back. */
  const graphicInputs = () => graphics.map((graphic) => suggestionInput(graphic, graphic.note));

  // --- One mark ---

  function setKept(entry: MarkEntry, kept: boolean | null) {
    const { kind, id } = entry.ref;
    withPending(entry.key, () => {
      if (kind === "claim") {
        return editClaim.mutateAsync({ claimId: id, edit: { kept } });
      }
      if (kind === "footage") {
        return editFootage.mutateAsync({ markId: id, edit: { kept } });
      }
      return decideProposal.mutateAsync({ proposalId: id, kept });
    });
  }

  function remove(entry: MarkEntry) {
    const { kind, id } = entry.ref;
    withPending(entry.key, () => {
      if (kind === "claim") {
        return removeClaim.mutateAsync(id);
      }
      if (kind === "footage") {
        return removeFootage.mutateAsync(id);
      }
      return saveGraphics.mutateAsync(
        graphics
          .filter((graphic) => graphic.start !== entry.start)
          .map((graphic) => suggestionInput(graphic, graphic.note)),
      );
    });
  }

  function editClaimFields(entry: MarkEntry, edit: EvidenceClaimEdit) {
    withPending(entry.key, () => editClaim.mutateAsync({ claimId: entry.ref.id, edit }));
  }

  function editFootageFields(entry: MarkEntry, edit: FootageMarkEdit) {
    withPending(entry.key, () => editFootage.mutateAsync({ markId: entry.ref.id, edit }));
  }

  /** Changes the note of one of the owner's graphics: the whole list is sent again (REV-009). */
  function setGraphicNote(entry: MarkEntry, note: string) {
    withPending(entry.key, () =>
      saveGraphics.mutateAsync(
        graphics.map((graphic) =>
          suggestionInput(graphic, graphic.start === entry.start ? note : graphic.note),
        ),
      ),
    );
  }

  /**
   * Marks words: each layer asked for is saved in turn, evidence first (it is the one that can
   * be refused). Resolves with the layers that were saved; a failure is an error toast.
   */
  async function mark(requests: MarkRequest[]): Promise<MarkupLayer[]> {
    setMarking(true);
    const saved: MarkupLayer[] = [];
    try {
      for (const request of requests) {
        if (request.layer === "evidence") {
          await markClaim.mutateAsync({ ...request.range, hint: request.hint, kind_hint: request.kind });
        } else if (request.layer === "footage") {
          await markFootage.mutateAsync({ ...request.range, note: request.note, kind_hint: request.kind });
        } else {
          await saveGraphics.mutateAsync([...graphicInputs(), suggestionInput(request.range, request.note)]);
        }
        saved.push(request.layer);
      }
    } catch {
      // The failed request's error toast says what went wrong.
    } finally {
      setMarking(false);
    }
    return saved;
  }

  const suggest: Record<MarkupLayer, () => void> = {
    evidence: () => suggestClaims.mutate(),
    graphic: () => suggestGraphics.mutate(),
    footage: () => suggestFootage.mutate(),
  };

  /** Loads every list of the project again, after a bulk run. */
  const refresh = useCallback(() => refreshProject(queryClient, projectId), [queryClient, projectId]);

  const queries = {
    evidence: claimsQuery,
    graphic: proposalsQuery,
    footage: footageQuery,
    files: filesQuery,
  };
  const wanted: Record<MarkupLayer, boolean> = {
    evidence: has.evidence && claimsQuery.data?.wanted !== false,
    graphic: has.graphic && proposalsQuery.data?.wanted !== false,
    footage: has.footage && footageQuery.data?.wanted !== false,
  };
  const loading =
    (has.evidence && claimsQuery.isLoading) ||
    (has.footage && footageQuery.isLoading) ||
    (has.graphic && proposalsQuery.isLoading);

  return {
    projectId,
    has,
    wanted,
    entries,
    find,
    filesByMark,
    graphics,
    jobs,
    locked,
    lockReason,
    loading,
    queries,
    pending,
    marking,
    setManyPending,
    setKept,
    remove,
    editClaimFields,
    editFootageFields,
    setGraphicNote,
    mark,
    suggest,
    suggesting: {
      evidence: suggestClaims.isPending,
      graphic: suggestGraphics.isPending,
      footage: suggestFootage.isPending,
    } as Record<MarkupLayer, boolean>,
    refresh,
  };
}

export type StoryMarks = ReturnType<typeof useStoryMarks>;
