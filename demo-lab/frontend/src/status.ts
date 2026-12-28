/** The colour and meaning of each expected status (Demo_lab_mvp_implementation_phases.md §4.4). */
export const EXPECTED_STATUSES = [
  { key: "stated", label: "Stated", color: "green", meaning: "The contract states it." },
  {
    key: "not_stated",
    label: "Not stated",
    color: "gray",
    meaning: "The contract does not say; the right answer is empty.",
  },
  {
    key: "derived",
    label: "Derived",
    color: "violet",
    meaning: "Worked out from stated values.",
  },
  {
    key: "unlabelled",
    label: "Unlabelled",
    color: "orange",
    meaning: "No reliable answer, so it is not scored.",
  },
] as const;

export function statusInfo(status: string) {
  return (
    EXPECTED_STATUSES.find((entry) => entry.key === status) ?? {
      key: status,
      label: status,
      color: "gray",
      meaning: "",
    }
  );
}

/** What the judge says about one field (§4.7). Always shown as symbol and word, never colour alone. */
export const RESULTS = [
  { key: "right", symbol: "✓", label: "Right", color: "green" },
  { key: "wrong", symbol: "✗", label: "Wrong", color: "red" },
  { key: "made_up", symbol: "✗", label: "Made up", color: "red" },
  { key: "missed", symbol: "✗", label: "Missed", color: "red" },
  { key: "skipped", symbol: "–", label: "Not scored", color: "gray" },
] as const;

export function resultInfo(result: string) {
  return (
    RESULTS.find((entry) => entry.key === result) ?? {
      key: result,
      symbol: "?",
      label: result,
      color: "gray",
    }
  );
}

export const RUN_STATUSES: Record<string, { label: string; color: string }> = {
  running: { label: "Running", color: "blue" },
  stopping: { label: "Stopping", color: "yellow" },
  stopped: { label: "Stopped", color: "orange" },
  done: { label: "Done", color: "green" },
};

/** An attempt's status, in the order of its life. */
export const ATTEMPT_STATUSES = [
  { key: "waiting", label: "Waiting" },
  { key: "running", label: "Running" },
  { key: "done", label: "Done" },
  { key: "failed", label: "Failed" },
  { key: "interrupted", label: "Interrupted" },
] as const;

export function attemptStatusLabel(status: string): string {
  return ATTEMPT_STATUSES.find((entry) => entry.key === status)?.label ?? status;
}

const TRY_OUTCOMES: Record<string, string> = {
  answer: "Answered",
  unreachable: "Could not reach the provider",
  rate_limited: "Too many requests (429)",
  server_error: "Provider error (5xx)",
  cut_off: "The stream was cut off",
  auth: "The key was refused or is missing",
  refused: "The provider refused the request",
  bad_answer: "The answer could not be read",
  interrupted: "Interrupted by a restart",
  lab_error: "An error in the lab",
};

/** How one try of a call ended (`tries[].outcome`), in words. */
export function outcomeLabel(outcome: string): string {
  return TRY_OUTCOMES[outcome] ?? outcome;
}

export function bucketLabel(bucket: string): string {
  const words = bucket.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
