import type { KitRole, KitSource, KitTake, SoundKit } from "../../api/soundKit";
import { formatSeconds } from "../../format";
import type { StatusKey } from "../../ui/status";

/** What the generate form holds for one role. */
export type KitBatchForm = {
  prompt: string;
  calls: number;
  seconds: number;
  energy: "" | "soft" | "medium" | "bold";
};

export const DEFAULT_CALLS = 2;

export function defaultForm(role: KitRole): KitBatchForm {
  return {
    prompt: role.starter_prompt,
    calls: DEFAULT_CALLS,
    seconds: role.default_seconds,
    energy: "",
  };
}

/** Why the form cannot be sent yet, or null. */
export function formProblem(form: KitBatchForm, kit: SoundKit): string | null {
  if (form.prompt.trim() === "") {
    return "Describe the sound first.";
  }
  if (
    !Number.isInteger(form.calls) ||
    form.calls < 1 ||
    form.calls > kit.max_calls_per_batch
  ) {
    return `One batch makes from 1 to ${kit.max_calls_per_batch} calls.`;
  }
  if (
    !Number.isFinite(form.seconds) ||
    form.seconds < kit.min_seconds ||
    form.seconds > kit.max_seconds
  ) {
    return `Each file is ${kit.min_seconds} to ${kit.max_seconds} seconds long.`;
  }
  return null;
}

/** "3 calls to Stable Audio 3" */
export function callsText(calls: number, modelLabel: string): string {
  return `${calls} ${calls === 1 ? "call" : "calls"} to ${modelLabel}`;
}

/** "2 kept of 4–6" */
export function targetText(role: KitRole): string {
  return `${role.kept} kept of ${role.target_min}–${role.target_max}`;
}

/** Where a role stands against its target, as a status key (§4.11); the words are `targetText`. */
export function targetStatus(role: KitRole): StatusKey {
  if (role.kept > role.target_max) {
    return "warning";
  }
  if (role.target_met) {
    return "done";
  }
  return "not_started";
}

export function kindText(role: KitRole): string {
  const kind = role.kind === "hit" ? "Single hits" : "A texture";
  return `${kind}, ${role.min_s}–${role.max_s} s each.`;
}

/** A take's decision, as a status key and its words: kept, dismissed, or still to listen to. */
export function takeStatus(take: KitTake): { status: StatusKey; label?: string } {
  switch (take.state) {
    case "kept":
      return { status: "accepted", label: "Kept" };
    case "dropped":
      return { status: "rejected", label: "Dismissed" };
    default:
      return { status: "to_review" };
  }
}

export function seconds(value: number | null | undefined, digits = 2): string {
  return value === null || value === undefined ? "?" : formatSeconds(value, digits);
}

/** The measured facts of a take, in one line. */
export function factsText(take: KitTake): string {
  const gain = take.gain_db >= 0 ? `+${take.gain_db.toFixed(1)}` : take.gain_db.toFixed(1);
  return `${seconds(take.duration_s)} long, loudest at ${seconds(take.peak_s, 3)}, ${gain} dB to reach the kit level`;
}

/** Where a take or a source came from. */
export function originText(item: Pick<KitTake, "origin" | "seed" | "project_id">): string {
  if (item.origin === "app") {
    return item.project_id === null
      ? "A project's graphic sound effect"
      : `The graphic sound effect of project ${item.project_id}`;
  }
  return item.seed === null ? "Generated" : `Generated, seed ${item.seed}`;
}

/** What a source is doing now, in words, for the detail next to its status. */
export function sourceDetail(source: KitSource): string | undefined {
  switch (source.status) {
    case "generating":
      return "Making the sound";
    case "waiting":
      return "Waiting to be cut into takes";
    case "slicing":
      return "Cutting into takes";
    default:
      return undefined;
  }
}

/** The sources of a role worth showing: those still working, failed or that gave no takes. */
export function sourcesToShow(kit: SoundKit, role: KitRole): KitSource[] {
  return kit.sources.filter(
    (source) =>
      source.role === role.name && (source.status !== "done" || source.problem !== null),
  );
}

/** The takes of a role in the order the page lists them: kept first, then the newest. */
export function takesOf(kit: SoundKit, role: KitRole): { shown: KitTake[]; dropped: KitTake[] } {
  const mine = kit.takes.filter((take) => take.role === role.name);
  const kept = mine.filter((take) => take.state === "kept");
  const candidates = mine.filter((take) => take.state === "candidate");
  return { shown: [...kept, ...candidates], dropped: mine.filter((take) => take.state === "dropped") };
}

/** How many of a role's sources are being made or sliced. */
export function workingCount(kit: SoundKit, role: KitRole): number {
  return kit.sources.filter(
    (source) =>
      source.role === role.name && ["generating", "waiting", "slicing"].includes(source.status),
  ).length;
}
