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
