import { useCallback } from "react";

import type { Angle } from "../../api/characterLab";
import {
  useMakeLookImages,
  useMakeStateImage,
  useMakeViewStateImage,
  useRedoLookAngle,
  type LookStateImageItem,
} from "../../api/lookStateImages";
import { confirmAction, confirmThen } from "../../ui/confirmAction";
import type { Cost } from "../../ui/cost";
import { countOf, runBulk } from "../../ui/selection";
import { ANGLE_COST } from "./pictures";

const ANGLE_COUNT = 5;

/** A new look is one model call for the edit, then its angles; a state or a view in a state is one call and one picture. */
export function lookStateCost(item: LookStateImageItem): Cost {
  return { paidCalls: 1, remoteJobs: item.kind === "look" ? ANGLE_COUNT : 1, remoteUnit: "picture" };
}

/** The costs of several items, added up. */
export function lookStateTotal(items: readonly LookStateImageItem[]): Cost {
  return items.reduce<Cost>(
    (sum, item) => {
      const one = lookStateCost(item);
      return {
        paidCalls: (sum.paidCalls ?? 0) + (one.paidCalls ?? 0),
        remoteJobs: (sum.remoteJobs ?? 0) + (one.remoteJobs ?? 0),
        remoteUnit: "picture",
      };
    },
    { paidCalls: 0, remoteJobs: 0, remoteUnit: "picture" },
  );
}

/** One look, state or view in a state, as a stable key. */
export function lookStateKey(item: LookStateImageItem): string {
  return `${item.kind}-${item.id}-${item.view_id ?? 0}-${item.state_id ?? 0}`;
}

export const LOOK_STATE_KIND_LABELS: Record<LookStateImageItem["kind"], string> = {
  look: "Look",
  state: "State",
  view_state: "View in a state",
};

/** The pictures of the new looks and states, one by one or several at once, each asking first. */
export function useLookStateActions(projectId: number) {
  const makeLook = useMakeLookImages(projectId);
  const makeLookQuiet = useMakeLookImages(projectId, { errorShownInline: true });
  const makeState = useMakeStateImage(projectId);
  const makeStateQuiet = useMakeStateImage(projectId, { errorShownInline: true });
  const makeViewState = useMakeViewStateImage(projectId);
  const makeViewStateQuiet = useMakeViewStateImage(projectId, { errorShownInline: true });
  const redo = useRedoLookAngle(projectId);

  const start = useCallback(
    (item: LookStateImageItem, quiet: boolean): Promise<unknown> => {
      if (item.kind === "look") {
        return (quiet ? makeLookQuiet : makeLook).mutateAsync(item.id);
      }
      if (item.kind === "view_state" && item.view_id !== null && item.state_id !== null) {
        return (quiet ? makeViewStateQuiet : makeViewState).mutateAsync({ viewId: item.view_id, stateId: item.state_id });
      }
      return (quiet ? makeStateQuiet : makeState).mutateAsync(item.id);
    },
    [makeLook, makeLookQuiet, makeState, makeStateQuiet, makeViewState, makeViewStateQuiet],
  );

  const make = useCallback(
    (item: LookStateImageItem) => {
      const verb = item.status === "failed" ? "Retry" : "Generate";
      confirmThen(
        {
          title: `${verb} the pictures of ${item.name}?`,
          body:
            item.kind === "look"
              ? `The picture of ${item.subject_name} in use is edited into this look, then turned to the other angles.`
              : `The picture of ${item.subject_name} in use is edited into this condition.`,
          cost: lookStateCost(item),
          confirmLabel: verb,
        },
        // The failure is shown by the mutation's own toast.
        () => void start(item, false).catch(() => undefined),
      );
    },
    [start],
  );

  const makeMany = useCallback(
    async (items: readonly LookStateImageItem[], retry = false) => {
      const ok = await confirmAction({
        title: `${retry ? "Retry" : "Generate"} the pictures of ${countOf(items.length, ["look or state", "looks and states"])}?`,
        body: "Each is drawn once from the picture in use and shared by every scene that uses it. Pictures already made stay.",
        cost: lookStateTotal(items),
        confirmLabel: `${retry ? "Retry" : "Generate"} ${items.length}`,
      });
      if (!ok) {
        return;
      }
      await runBulk({
        verb: { label: "Start", doing: "Starting", done: "started" },
        noun: ["look or state", "looks and states"],
        items,
        keyOf: lookStateKey,
        labelOf: (item) => `${item.name} (${item.subject_name})`,
        run: (item) => start(item, true),
      });
    },
    [start],
  );

  const redoAngle = useCallback(
    (lookId: number, angle: Angle) =>
      confirmThen(
        {
          title: "Regenerate this angle?",
          body: "The remote server draws this angle again. The other angles stay.",
          cost: ANGLE_COST,
          confirmLabel: "Regenerate",
        },
        () => redo.mutate({ lookId, angle }),
      ),
    [redo],
  );

  const starting = (item: LookStateImageItem): boolean => {
    if (item.kind === "look") {
      return makeLook.isPending && makeLook.variables === item.id;
    }
    if (item.kind === "view_state") {
      return makeViewState.isPending && makeViewState.variables?.viewId === item.view_id && makeViewState.variables.stateId === item.state_id;
    }
    return makeState.isPending && makeState.variables === item.id;
  };

  return {
    make,
    makeMany,
    starting,
    redoAngle,
    redoingAngle: (lookId: number | null): Angle | null =>
      lookId !== null && redo.isPending && redo.variables?.lookId === lookId ? redo.variables.angle : null,
  };
}
