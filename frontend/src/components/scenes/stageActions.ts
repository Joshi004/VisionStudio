import { useDefineOneScene } from "../../api/sceneDefinitions";
import { useExtractOneSceneEvents } from "../../api/sceneEvents";
import { useStageOneScene } from "../../api/sceneStaging";
import type { components } from "../../api/schema";
import { isJobActive } from "../../api/polling";
import { confirmAction } from "../../ui/confirmAction";
import type { Cost } from "../../ui/cost";
import { countOf, runBulk } from "../../ui/selection";
import type { StatusWord } from "../../ui/status";

/*
 * Making one scene's definition, events or staging (UX-026): the same question and the same bulk
 * run for the three per-scene steps, from the step lists and the scene workspace.
 */

type DiscoveryJob = components["schemas"]["DiscoveryJobOut"];

/** The three steps made scene by scene, each with one paid model call per scene. */
export type SceneStageKey = "definition" | "events" | "staging";

/** What the three steps' entries share (`SceneDefinitionEntryOut`, `SceneEventsEntryOut`, `StagingEntryOut`). */
export type StageEntry = {
  id: string;
  index: number;
  title: string;
  description: string;
  status: StatusWord;
  reasons: string[];
  version: { version: number; source: string; job_id: number | null; created_at: string } | null;
  job: DiscoveryJob | null;
  can_run: boolean;
  blocked_reason: string | null;
  needs_confirmation: boolean;
};

type StageSpec = {
  /** "definition", "events", "staging": what is made. */
  noun: string;
  /** "the definition of", "the events of". */
  of: string;
  /** For several scenes: "the definitions of". */
  ofMany: string;
  /** The status word of a scene that has none yet. */
  notMade: string;
  /** The board's step key. */
  step: string;
};

export const STAGE: Record<SceneStageKey, StageSpec> = {
  definition: { noun: "definition", of: "the definition of", ofMany: "the definitions of", notMade: "not_defined", step: "scene_definitions" },
  events: { noun: "events", of: "the events of", ofMany: "the events of", notMade: "not_extracted", step: "events" },
  staging: { noun: "staging", of: "the staging of", ofMany: "the staging of", notMade: "not_staged", step: "scene_staging" },
};

/** One scene's stage is one paid model call. */
export const ONE_COST: Cost = { paidCalls: 1 };

export function isMade(stage: SceneStageKey, entry: StageEntry): boolean {
  return entry.status !== STAGE[stage].notMade;
}

/** The entry can be started now (by itself, or in a bulk run). */
export function canStart(entry: StageEntry): boolean {
  return entry.can_run && !isJobActive(entry.job);
}

export type StageRunner = {
  stage: SceneStageKey;
  /** Asks (with the cost, and whether it writes over a version by hand), then starts one scene. */
  ask: (entry: StageEntry) => Promise<void>;
  /** Asks once for several scenes, then starts them as a bulk run. */
  askMany: (entries: readonly StageEntry[]) => Promise<void>;
  /** A request is on its way for this scene. */
  starting: (sceneId: string) => boolean;
};

type Mutation = {
  mutate: (input: { sceneId: string; confirmReplaceManual: boolean }) => void;
  mutateAsync: (input: { sceneId: string; confirmReplaceManual: boolean }) => Promise<unknown>;
  isPending: boolean;
  variables: { sceneId: string } | undefined;
};

function runner(stage: SceneStageKey, loud: Mutation, quiet: Mutation): StageRunner {
  const spec = STAGE[stage];
  return {
    stage,
    starting: (sceneId) =>
      (loud.isPending && loud.variables?.sceneId === sceneId) || (quiet.isPending && quiet.variables?.sceneId === sceneId),
    ask: async (entry) => {
      const made = isMade(stage, entry);
      const verb = made ? "Regenerate" : "Generate";
      const ok = await confirmAction({
        title: `${verb} ${spec.of} scene ${entry.index}?`,
        body: entry.needs_confirmation
          ? `The newest ${spec.noun} of “${entry.title}” was written by you. The model adds a new version on top; yours stays in the list of versions.`
          : `The model writes ${spec.of} “${entry.title}”. Earlier versions stay.`,
        cost: ONE_COST,
        confirmLabel: verb,
      });
      if (ok) {
        loud.mutate({ sceneId: entry.id, confirmReplaceManual: entry.needs_confirmation });
      }
    },
    askMany: async (entries) => {
      const anyMade = entries.some((entry) => isMade(stage, entry));
      const byHand = entries.filter((entry) => entry.needs_confirmation).length;
      const verb = anyMade ? "Regenerate" : "Generate";
      const ok = await confirmAction({
        title: `${verb} ${spec.ofMany} ${countOf(entries.length, ["scene", "scenes"])}?`,
        body:
          `The model writes ${spec.of} each scene, as a new version. Earlier versions stay.` +
          (byHand > 0 ? ` ${countOf(byHand, ["of them has", "of them have"])} a version written by you; it stays in the list of versions.` : ""),
        cost: { paidCalls: entries.length },
        confirmLabel: `${verb} ${entries.length}`,
      });
      if (!ok) {
        return;
      }
      await runBulk({
        verb: { label: "Start", doing: "Starting", done: "started" },
        noun: ["scene", "scenes"],
        items: entries,
        keyOf: (entry) => entry.id,
        labelOf: (entry) => `Scene ${entry.index}: ${entry.title}`,
        run: (entry) => quiet.mutateAsync({ sceneId: entry.id, confirmReplaceManual: entry.needs_confirmation }),
      });
    },
  };
}

/** Defining scenes, one or many. */
export function useDefinitionRunner(projectId: number): StageRunner {
  const loud = useDefineOneScene(projectId);
  const quiet = useDefineOneScene(projectId, { errorShownInline: true });
  return runner("definition", loud, quiet);
}

/** Extracting the events of scenes, one or many. */
export function useEventsRunner(projectId: number): StageRunner {
  const loud = useExtractOneSceneEvents(projectId);
  const quiet = useExtractOneSceneEvents(projectId, { errorShownInline: true });
  return runner("events", loud, quiet);
}

/** Staging scenes, one or many. */
export function useStagingRunner(projectId: number): StageRunner {
  const loud = useStageOneScene(projectId);
  const quiet = useStageOneScene(projectId, { errorShownInline: true });
  return runner("staging", loud, quiet);
}
