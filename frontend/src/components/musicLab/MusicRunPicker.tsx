import { useMemo } from "react";
import { Select } from "@mantine/core";

import { useMusicLabRuns, type LabMusicRun } from "../../api/musicLab";
import { runChoiceLabel } from "./musicLabView";
import { useMusicRun } from "./useMusicRun";

type MusicRunPickerProps = {
  label: string;
  description?: string;
  /** The chosen run's id, or null. */
  value: number | null;
  onChange: (runId: number | null) => void;
  placeholder?: string;
};

/**
 * A finished Music lab run, chosen from a searchable list (§4.16: no more typing run numbers):
 * "Run 123 · ACE-Step 1.5 · Quiet, sad piano… · 0:32". The list holds the runs loaded so far with
 * a sound; a chosen run that is older is loaded on its own so it still shows.
 */
export function MusicRunPicker({ label, description, value, onChange, placeholder }: MusicRunPickerProps) {
  const runs = useMusicLabRuns();
  const loaded = useMemo(() => runs.data?.pages.flat() ?? [], [runs.data]);
  const missing = value !== null && !loaded.some((run) => run.id === value);
  const single = useMusicRun(missing ? value : null);

  const choices = useMemo(() => {
    const finished: LabMusicRun[] = loaded.filter((run) => run.url !== null);
    if (single.data && single.data.url !== null && !finished.some((run) => run.id === single.data.id)) {
      finished.unshift(single.data);
    }
    return finished.map((run) => ({ value: String(run.id), label: runChoiceLabel(run) }));
  }, [loaded, single.data]);

  return (
    <Select
      label={label}
      description={description}
      searchable
      clearable
      data={choices}
      value={value === null ? null : String(value)}
      onChange={(next) => onChange(next === null ? null : Number(next))}
      placeholder={runs.isLoading ? "Loading the runs…" : (placeholder ?? "Search the runs by number, model or words")}
      nothingFoundMessage={runs.hasNextPage ? "Not among the runs loaded. Load more in the gallery." : "No finished run matches."}
      maxDropdownHeight={320}
      comboboxProps={{ withinPortal: true }}
    />
  );
}
