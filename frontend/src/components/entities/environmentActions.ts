import { useCallback } from "react";

import {
  useDefineOneEnvironment,
  useReplaceEnvironmentPicture,
  useRetryEnvironmentPicture,
  type EnvironmentDefinitionEntry,
} from "../../api/environmentDefinitions";
import {
  useMakeViewPictures,
  usePlanEnvironmentViews,
  useRemakeProjectView,
  type EnvironmentView,
  type EnvironmentViewsEntry,
} from "../../api/environmentViews";
import { confirmAction, confirmThen } from "../../ui/confirmAction";
import type { Cost } from "../../ui/cost";
import { countOf, runBulk, type BulkNoun } from "../../ui/selection";

/**
 * What defining environments starts: the definition and the picture's prompt (two model calls
 * each), then the reference picture on the remote server.
 */
export function defineEnvironmentCost(environments: number): Cost {
  return { paidCalls: environments * 2, remoteJobs: environments, remoteUnit: "picture" };
}

/** Making or replacing one reference picture: its prompt, then the picture. */
export const PICTURE_COST: Cost = { paidCalls: 1, remoteJobs: 1, remoteUnit: "picture" };

/** Planning the views of one place is one model call. */
export const PLAN_COST: Cost = { paidCalls: 1 };

/** Each view picture: the model writes its edit prompt, then the remote server draws it. */
export function viewCost(views: number): Cost {
  return { paidCalls: views, remoteJobs: views, remoteUnit: "picture" };
}

const STARTED = { label: "Start", doing: "Starting", done: "started" } as const;
const PLACES: BulkNoun = ["place", "places"];

export function environmentName(entry: { name: string; environment_name?: string | null }): string {
  return entry.environment_name ?? entry.name;
}

export function isEnvironmentDefined(entry: EnvironmentDefinitionEntry): boolean {
  return entry.definition !== null || entry.status === "defined" || entry.status === "out_of_date";
}

/** The views of a plan that have no picture yet, or whose picture failed. */
export function viewsToDraw(entry: EnvironmentViewsEntry): EnvironmentView[] {
  return entry.views.filter((view) => view.status === "none" || view.status === "failed");
}

/**
 * Everything that can be started for one place (D-11: each asks with what it starts), and the
 * bulk versions over the per-place endpoints (D-8). A place chosen from the library is defined only
 * on its own, after its own question; the bulk actions skip it.
 */
export function useEnvironmentActions(projectId: number) {
  const defineOne = useDefineOneEnvironment(projectId);
  const defineQuiet = useDefineOneEnvironment(projectId, { errorShownInline: true });
  const retryOne = useRetryEnvironmentPicture(projectId);
  const retryQuiet = useRetryEnvironmentPicture(projectId, { errorShownInline: true });
  const replace = useReplaceEnvironmentPicture(projectId);
  const planOne = usePlanEnvironmentViews(projectId);
  const planQuiet = usePlanEnvironmentViews(projectId, { errorShownInline: true });
  const drawOne = useMakeViewPictures(projectId);
  const drawQuiet = useMakeViewPictures(projectId, { errorShownInline: true });
  const remake = useRemakeProjectView(projectId);

  const define = useCallback(
    (entry: EnvironmentDefinitionEntry) => {
      const name = environmentName(entry);
      const again = isEnvironmentDefined(entry);
      if (entry.needs_confirmation) {
        confirmThen(
          {
            title: `Overwrite ${name}?`,
            body: `${name} was chosen from the Environment library. Generating its definition replaces its description, atmosphere and era and adds a new version; its picture, views and the shots made from them will be out of date. What it has now stays readable in its version history.`,
            cost: defineEnvironmentCost(1),
            confirmLabel: again ? "Regenerate and overwrite" : "Generate and overwrite",
          },
          () => defineOne.mutate({ discoveryId: entry.id, confirmOverwrite: true }),
        );
        return;
      }
      confirmThen(
        {
          title: again ? `Regenerate the definition of ${name}?` : `Generate the definition of ${name}?`,
          body: "The model writes the place's architecture, layout, look and mood, then its reference picture is drawn. Earlier versions stay in its version history.",
          cost: defineEnvironmentCost(1),
          confirmLabel: again ? "Regenerate" : "Generate",
        },
        () => defineOne.mutate({ discoveryId: entry.id, confirmOverwrite: false }),
      );
    },
    [defineOne],
  );

  const defineMany = useCallback(
    async (entries: readonly EnvironmentDefinitionEntry[]) => {
      const again = entries.some(isEnvironmentDefined);
      const ok = await confirmAction({
        title: `${again ? "Regenerate" : "Generate"} the definitions of ${countOf(entries.length, PLACES)}?`,
        body: "The model writes each place, then its reference picture is drawn. Earlier versions stay.",
        cost: defineEnvironmentCost(entries.length),
        confirmLabel: `${again ? "Regenerate" : "Generate"} ${entries.length}`,
      });
      if (!ok) {
        return;
      }
      await runBulk({
        verb: STARTED,
        noun: ["definition", "definitions"],
        items: entries,
        keyOf: (entry) => entry.id,
        labelOf: environmentName,
        run: (entry) => defineQuiet.mutateAsync({ discoveryId: entry.id, confirmOverwrite: false }),
      });
    },
    [defineQuiet],
  );

  const retryPicture = useCallback(
    (entry: EnvironmentDefinitionEntry) => {
      const failed = entry.picture.status === "failed";
      confirmThen(
        {
          title: `${failed ? "Retry" : "Generate"} the picture of ${environmentName(entry)}?`,
          body: "The model writes the picture's prompt and the remote server draws it.",
          cost: PICTURE_COST,
          confirmLabel: failed ? "Retry" : "Generate",
        },
        () => retryOne.mutate(entry.id),
      );
    },
    [retryOne],
  );

  const retryPicturesMany = useCallback(
    async (entries: readonly EnvironmentDefinitionEntry[]) => {
      const ok = await confirmAction({
        title: `Retry the pictures of ${countOf(entries.length, PLACES)}?`,
        body: "For each, the model writes the picture's prompt and the remote server draws it.",
        cost: { paidCalls: entries.length, remoteJobs: entries.length, remoteUnit: "picture" },
        confirmLabel: `Retry ${entries.length}`,
      });
      if (!ok) {
        return;
      }
      await runBulk({
        verb: STARTED,
        noun: ["picture", "pictures"],
        items: entries,
        keyOf: (entry) => entry.id,
        labelOf: environmentName,
        run: (entry) => retryQuiet.mutateAsync(entry.id),
      });
    },
    [retryQuiet],
  );

  const replacePicture = useCallback(
    (entry: EnvironmentDefinitionEntry) =>
      confirmThen(
        {
          title: `Replace the picture of ${environmentName(entry)}?`,
          body: "A new reference picture is drawn. The project then uses a new version of the place, and the old picture stays with its old version. The pictures of its views and states and the shots that used the old picture will be out of date; nothing is made again by itself.",
          cost: PICTURE_COST,
          confirmLabel: "Replace picture",
        },
        () => replace.mutate(entry.id),
      ),
    [replace],
  );

  const planViews = useCallback(
    (entry: EnvironmentViewsEntry) => {
      const again = entry.status !== "not_planned";
      confirmThen(
        {
          title: `${again ? "Regenerate" : "Generate"} the view plan of ${entry.name}?`,
          body: "The model plans which views of this place its scenes need. Earlier plans stay.",
          cost: PLAN_COST,
          confirmLabel: again ? "Regenerate" : "Generate",
        },
        () => planOne.mutate(entry.id),
      );
    },
    [planOne],
  );

  const planViewsMany = useCallback(
    async (entries: readonly EnvironmentViewsEntry[]) => {
      const ok = await confirmAction({
        title: `Plan the views of ${countOf(entries.length, PLACES)}?`,
        body: "The model plans which views each place's scenes need. Pictures are made separately. Earlier plans stay.",
        cost: { paidCalls: entries.length },
        confirmLabel: `Plan ${entries.length}`,
      });
      if (!ok) {
        return;
      }
      await runBulk({
        verb: STARTED,
        noun: ["view plan", "view plans"],
        items: entries,
        keyOf: (entry) => entry.id,
        labelOf: (entry) => entry.name,
        run: (entry) => planQuiet.mutateAsync(entry.id),
      });
    },
    [planQuiet],
  );

  const drawViews = useCallback(
    (entry: EnvironmentViewsEntry) => {
      const count = viewsToDraw(entry).length;
      confirmThen(
        {
          title: `Generate the ${count === 1 ? "missing view picture" : `${count} missing view pictures`} of ${entry.name}?`,
          body: "For each view without a picture, the model writes an edit prompt and the remote server edits the reference picture. Views that are done stay as they are.",
          cost: viewCost(count),
          confirmLabel: "Generate",
        },
        () => drawOne.mutate(entry.id),
      );
    },
    [drawOne],
  );

  const drawViewsMany = useCallback(
    async (entries: readonly EnvironmentViewsEntry[]) => {
      const views = entries.reduce((sum, entry) => sum + viewsToDraw(entry).length, 0);
      const ok = await confirmAction({
        title: `Generate the missing view pictures of ${countOf(entries.length, PLACES)}?`,
        body: `${countOf(views, ["view has", "views have"])} no picture yet. For each, the model writes an edit prompt and the remote server edits the reference picture.`,
        cost: viewCost(views),
        confirmLabel: `Generate ${views}`,
      });
      if (!ok) {
        return;
      }
      await runBulk({
        verb: STARTED,
        noun: PLACES,
        items: entries,
        keyOf: (entry) => entry.id,
        labelOf: (entry) => entry.name,
        run: (entry) => drawQuiet.mutateAsync(entry.id),
      });
    },
    [drawQuiet],
  );

  const remakeView = useCallback(
    (view: EnvironmentView) =>
      confirmThen(
        {
          title: `${view.status === "ready" ? "Regenerate" : "Generate"} the view "${view.name}"?`,
          body: "The model writes a new edit prompt and the remote server draws the view again. The earlier picture stays with the place's older version; the shots made from it will be out of date.",
          cost: viewCost(1),
          confirmLabel: view.status === "ready" ? "Regenerate" : "Generate",
        },
        () => remake.mutate(view.id),
      ),
    [remake],
  );

  return {
    /** The requests alone, for a bulk action that has asked already (failures shown by the runner). */
    quiet: {
      define: (entry: EnvironmentDefinitionEntry) => defineQuiet.mutateAsync({ discoveryId: entry.id, confirmOverwrite: false }),
      retryPicture: (entry: EnvironmentDefinitionEntry) => retryQuiet.mutateAsync(entry.id),
      plan: (entry: EnvironmentViewsEntry) => planQuiet.mutateAsync(entry.id),
      drawViews: (entry: EnvironmentViewsEntry) => drawQuiet.mutateAsync(entry.id),
    },
    define,
    defineMany,
    defining: (id: string) => defineOne.isPending && defineOne.variables?.discoveryId === id,
    retryPicture,
    retryPicturesMany,
    replacePicture,
    pictureStarting: (id: string) =>
      (retryOne.isPending && retryOne.variables === id) || (replace.isPending && replace.variables === id),
    planViews,
    planViewsMany,
    planning: (id: string) => planOne.isPending && planOne.variables === id,
    drawViews,
    drawViewsMany,
    drawing: (id: string) => drawOne.isPending && drawOne.variables === id,
    remakeView,
    remaking: (viewId: number) => remake.isPending && remake.variables === viewId,
  };
}

export type EnvironmentActions = ReturnType<typeof useEnvironmentActions>;
