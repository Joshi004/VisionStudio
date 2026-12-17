import type { ComponentType } from "react";

import { Icons } from "../../../ui/icons";
import { RegenerateDialog } from "../../../ui/RegenerateDialog";
import type {
  ReviewAdapter,
  ReviewBulkAction,
  ReviewDecision,
  ReviewDialogProps,
  ReviewItemContext,
  ReviewRunContext,
} from "../../../ui/review";
import type { BulkNoun } from "../../../ui/selection";
import {
  focusedTake,
  hasSound,
  listenState,
  newestUsable,
  selectedTake,
  type ListenApi,
  type ListenItem,
  type TakeFocus,
} from "./listenItems";

/*
 * The listening review (UX-022, §4.14): music cues and hits, and the sound effects, chosen by
 * ear. The takes of the focused item share one transport; 1–9 focus a take (the transport plays
 * on from the same second), S uses it, L locks the take in use, R rejects the focused take with
 * a note. Decisions keep their homes (D-17): `…/select`, `…/lock`, `…/reject` and `…/run`.
 */

/** The longest note the server accepts (`NOTE_MAX_CHARS` of the music and sound takes). */
const NOTE_MAX_CHARS = 1000;

export type ListenKind = {
  kind: ListenItem["kind"];
  title: string;
  noun: BulkNoun;
  stepKey: string;
  useItems: ReviewAdapter<ListenItem>["useItems"];
  api: ListenApi;
  /** What happens on Reject, for its dialog. */
  rejectDescription: string;
  store: TakeFocus;
  Focus: ComponentType<{ item: ListenItem; context: ReviewItemContext<ListenItem> }>;
  Details: ComponentType<{ item: ListenItem; context: ReviewItemContext<ListenItem> }>;
};

/** Why the focused take cannot be used now, or null. */
function pickRefusal(item: ListenItem, store: TakeFocus): string | null {
  const take = focusedTake(store, item);
  if (take === null) return "There is no take yet.";
  if (item.locked) return "The take in use is locked. Unlock it first (L).";
  if (!hasSound(take)) return take.waiting ? "This take is still being recorded." : "This take has no recording.";
  if (take.rejected) return "This take was rejected.";
  if (take.inherited) return "This take was carried over from an earlier plan.";
  if (!take.current) return "This take was made for an earlier version of the cue.";
  if (take.selected && take.selectedBy === "owner") return "This take is in use already (your pick).";
  return null;
}

/** Why the focused take cannot be rejected now, or null. */
function rejectRefusal(item: ListenItem, store: TakeFocus): string | null {
  const take = focusedTake(store, item);
  if (take === null) return "There is no take yet.";
  if (item.locked) return "The take in use is locked. Unlock it first (L).";
  if (!hasSound(take)) return "This take has no recording to judge.";
  if (take.rejected) return "This take was rejected already.";
  if (take.inherited || !take.current) return "This take was made for an earlier version of the cue.";
  if (item.active) return "A take is being made. Wait for it to finish.";
  return null;
}

/** Selects the take that was in use before a decision, when there was one. */
function selectPrevious(api: ListenApi, before: ListenItem, context: ReviewRunContext): Promise<unknown> {
  if (before.selectedTakeId === null) return Promise.reject(new Error("No take was in use before."));
  return api.select(context.queryClient, context.projectId, before.selectedTakeId);
}

function makeRejectDialog(config: ListenKind) {
  /** **Reject…** (R): a note, then the model rewrites the prompt and a new take is made. */
  return function RejectTake({ item, onClose, onRun }: ReviewDialogProps<ListenItem>) {
    const take = focusedTake(config.store, item);
    return (
      <RegenerateDialog
        opened
        onClose={onClose}
        title={`Reject ${take ? take.label.toLowerCase() : "this take"} and regenerate`}
        description={config.rejectDescription}
        note="required"
        noteLabel="What is wrong"
        noteDescription="The model reads it once, for the new prompt."
        maxLength={NOTE_MAX_CHARS}
        cost={config.api.rejectCost}
        submitLabel="Reject and regenerate"
        onSubmit={(note = "") => {
          if (take === null) return;
          onRun((context) => config.api.reject(context.queryClient, context.projectId, take.id, note));
        }}
      />
    );
  };
}

function decisionsOf(config: ListenKind): ReviewDecision<ListenItem>[] {
  const { api, store } = config;
  return [
    {
      id: "focusTake",
      label: "Focus take",
      verb: { label: "Focus a take", doing: "Focusing", done: "focused" },
      icon: Icons.play,
      numbered: {
        count: (item) => item.takes.length,
        label: (item, index) => `Focus ${item.takes[index]?.label ?? `take ${index + 1}`}`,
      },
      unavailable: (item, index) => (index !== undefined && item.takes[index] !== undefined ? null : "There is no such take."),
      local: (item, index) => {
        const take = index !== undefined ? item.takes[index] : undefined;
        if (take) store.set(item.key, take.id);
      },
    },
    {
      id: "useThis",
      label: "Use this",
      labelFor: (item) => {
        const take = focusedTake(store, item);
        return take?.selected && take.selectedBy === "owner" ? "In use" : "Use this";
      },
      verb: { label: "Use this take", doing: "Changing the take in use", done: "takes chosen" },
      shortcut: "s",
      icon: Icons.useThis,
      main: true,
      decides: true,
      unavailable: (item) => pickRefusal(item, store),
      run: (item, context) => {
        const take = focusedTake(store, item);
        if (take === null) return Promise.reject(new Error("There is no take."));
        return api.select(context.queryClient, context.projectId, take.id);
      },
      inverse: (before, context) => selectPrevious(api, before, context),
    },
    {
      id: "lock",
      label: "Lock",
      labelFor: (item) => (item.locked ? "Unlock" : "Lock"),
      verb: { label: "Lock", doing: "Changing the lock", done: "locks changed" },
      shortcut: "l",
      icon: Icons.lock,
      decidesWhen: (item) => !item.locked,
      advances: false,
      unavailable: (item) => {
        const chosen = selectedTake(item);
        if (chosen === null) return "Use a take first: only the take in use can be locked.";
        if (!hasSound(chosen)) return "The take in use has no recording yet.";
        return null;
      },
      run: (item, context) => {
        const chosen = selectedTake(item);
        if (chosen === null) return Promise.reject(new Error("No take is in use."));
        return api.lock(context.queryClient, context.projectId, chosen.id, !item.locked);
      },
      inverse: (before, context) => {
        const chosen = selectedTake(before);
        if (chosen === null) return Promise.resolve();
        return api.lock(context.queryClient, context.projectId, chosen.id, before.locked);
      },
    },
    {
      id: "reject",
      label: "Reject…",
      verb: { label: "Reject", doing: "Rejecting", done: "rejected" },
      shortcut: "r",
      icon: Icons.reject,
      cost: () => api.rejectCost,
      unavailable: (item) => rejectRefusal(item, store),
      advances: true,
      Dialog: makeRejectDialog(config),
    },
    {
      id: "generate",
      label: "Generate takes",
      labelFor: (item) =>
        item.action === "retry" ? "Retry" : item.action === "regenerate" || item.takes.length > 0 ? "Regenerate takes" : "Generate takes",
      verb: { label: "Generate", doing: "Starting the takes", done: "started" },
      icon: Icons.regenerate,
      inMenu: true,
      cost: () => api.runCost,
      confirm: (item) => ({
        title: item.takes.length > 0 ? "Regenerate the takes of this one?" : "Generate the takes of this one?",
        body: item.needsConfirmation
          ? "You picked a take of this cue and it has changed since. New takes are recorded and checked, and a new take that passes replaces your pick. The earlier takes stay in the lab."
          : "New takes are recorded and checked; the first that passes is used. The earlier takes stay in the lab.",
        confirmLabel: item.takes.length > 0 ? "Regenerate" : "Generate",
      }),
      hidden: (item) => item.action === null,
      unavailable: (item) => (item.active ? "Takes are being made." : item.blockedReason),
      advances: true,
      run: (item, context) => api.run(context.queryClient, context.projectId, item),
    },
  ];
}

function bulkOf(config: ListenKind): ReviewBulkAction<ListenItem>[] {
  const { api } = config;
  return [
    {
      id: "lock",
      label: "Lock the take in use",
      icon: Icons.lock,
      verb: { label: "Lock", doing: "Locking", done: "locked" },
      applies: (item) => {
        const chosen = selectedTake(item);
        return !item.locked && chosen !== null && hasSound(chosen);
      },
      skipReason: "are locked already or have no take in use",
      run: (item, context) => api.lock(context.queryClient, context.projectId, item.selectedTakeId as number, true),
      inverse: {
        verb: { label: "Undo", doing: "Undoing", done: "undone" },
        run: (before, context) => api.lock(context.queryClient, context.projectId, before.selectedTakeId as number, false),
      },
    },
    {
      id: "useNewest",
      label: "Use the newest take",
      icon: Icons.useThis,
      verb: { label: "Use the newest take", doing: "Changing the takes in use", done: "changed to the newest take" },
      applies: (item) => {
        const newest = newestUsable(item);
        return !item.locked && newest !== null && newest.id !== item.selectedTakeId;
      },
      skipReason: "use their newest take already, or are locked",
      run: (item, context) => {
        const newest = newestUsable(item);
        if (newest === null) return Promise.reject(new Error("There is no take to use."));
        return api.select(context.queryClient, context.projectId, newest.id);
      },
      inverse: {
        verb: { label: "Undo", doing: "Undoing", done: "undone" },
        run: (before, context) => selectPrevious(api, before, context),
      },
    },
  ];
}

/** The bulk actions of a kind, for the step's list as well. */
export function listenBulk(config: Pick<ListenKind, "api">): ReviewBulkAction<ListenItem>[] {
  return bulkOf(config as ListenKind);
}

/** One listening kind's adapter (music, sounds). */
export function makeListenAdapter(config: ListenKind): ReviewAdapter<ListenItem> {
  return {
    kind: config.kind,
    title: config.title,
    noun: config.noun,
    stepKey: config.stepKey,
    useItems: config.useItems,
    key: (item) => item.key,
    group: (item) => item.group,
    words: (item) => item.words,
    searchText: (item) => [item.id, item.meta].join(" "),
    label: (item) => item.label,
    thumbnail: () => null,
    noThumbnails: true,
    searchLabel: `Search the ${config.noun[1]}`,
    state: listenState,
    rowDetail: (item) => (item.takes.length > 1 ? `${item.takes.length} takes` : null),
    decisions: decisionsOf(config),
    bulk: bulkOf(config),
    Focus: config.Focus,
    Details: config.Details,
  };
}
