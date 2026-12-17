/**
 * What an action starts (§4.12, D-11): paid model calls, jobs on the remote server, or both, with
 * the time and the price when the app knows them. Shown in words by `CostLine`, in a paid
 * button's tooltip and in its confirmation.
 *
 * ```ts
 * { paidCalls: 5 }                                   // "Starts 5 paid model calls"
 * { remoteJobs: 12, remoteUnit: "clip", minutes: 9 } // "Starts 12 clips on the remote server, about 9 min"
 * { dollars: 0.42 }                                  // "Costs about $0.42"
 * ```
 */
export type Cost = {
  /** Language-model calls (the story, prompt and description models). */
  paidCalls?: number;
  /**
   * Language-model jobs whose number of calls is not known before they run (a plan reviewed by
   * critics, a cue with its hits): "1 paid model job".
   */
  paidJobs?: number;
  /** Jobs on the remote GPU server. */
  remoteJobs?: number;
  /** What one remote job makes, singular: "clip", "picture", "take". "job" when left out. */
  remoteUnit?: string;
  /** The plural when it is not the singular plus "s". */
  remoteUnitPlural?: string;
  /** About how long the work takes, in minutes. */
  minutes?: number;
  /** The price in US dollars, when the app knows it (Seedream's price is known). */
  dollars?: number;
  /** The counts are the most it starts ("up to 6"), for example when finished work is skipped. */
  upTo?: boolean;
};

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function money(dollars: number): string {
  // Small prices keep three decimals ("$0.035"); larger ones two.
  return `$${dollars < 0.1 ? dollars.toFixed(3) : dollars.toFixed(2)}`;
}

/** Whether a cost starts anything: no count, no time and no price is no cost. */
export function hasCost(cost: Cost | undefined): cost is Cost {
  return (
    cost !== undefined &&
    ((cost.paidCalls ?? 0) > 0 ||
      (cost.paidJobs ?? 0) > 0 ||
      (cost.remoteJobs ?? 0) > 0 ||
      (cost.dollars ?? 0) > 0)
  );
}

/**
 * The cost in one sentence: "Starts 5 paid model calls", "Starts 12 clips on the remote server,
 * about 9 min", "Starts 1 paid model call and 4 pictures on the remote server, about $0.14".
 */
export function costText(cost: Cost): string {
  const upTo = cost.upTo ? "up to " : "";
  const parts: string[] = [];
  if ((cost.paidCalls ?? 0) > 0) {
    parts.push(`${upTo}${plural(cost.paidCalls ?? 0, "paid model call")}`);
  }
  if ((cost.paidJobs ?? 0) > 0) {
    parts.push(`${parts.length === 0 ? upTo : ""}${plural(cost.paidJobs ?? 0, "paid model job")}`);
  }
  if ((cost.remoteJobs ?? 0) > 0) {
    const unit = cost.remoteUnit ?? "job";
    const what = plural(cost.remoteJobs ?? 0, unit, cost.remoteUnitPlural);
    parts.push(`${parts.length === 0 ? upTo : ""}${what} on the remote server`);
  }
  const extras: string[] = [];
  if (cost.minutes !== undefined && cost.minutes > 0) {
    extras.push(`about ${Math.max(1, Math.round(cost.minutes))} min`);
  }
  if (cost.dollars !== undefined && cost.dollars > 0) {
    extras.push(`about ${money(cost.dollars)}`);
  }
  if (parts.length === 0) {
    return extras.length > 0 ? `Costs ${upTo}${extras.join(", ")}` : "";
  }
  const sentence = `Starts ${parts.join(" and ")}`;
  return extras.length > 0 ? `${sentence}, ${extras.join(", ")}` : sentence;
}

/** Whether a cost spends money (paid calls or a price), not only remote-server time. */
export function isPaidCost(cost: Cost): boolean {
  return (cost.paidCalls ?? 0) > 0 || (cost.paidJobs ?? 0) > 0 || (cost.dollars ?? 0) > 0;
}
