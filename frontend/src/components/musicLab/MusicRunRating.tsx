/*
 * What was measured in a Music lab run. The verdict that used to live here is the playgrounds'
 * one `VerdictControl` (UX-029); the project's music panels read `Measurements` from here.
 */
import { Text } from "@mantine/core";

import { useRunMeasurements, useRunOutsideWindow, type LabMusicRun } from "../../api/musicLab";
import { measurementLine, outsideWindowLine } from "./musicEditView";

/** What was measured in the sound (its length, its silences, its loudest moment, its ending). */
export function Measurements({ run }: { run: LabMusicRun }) {
  const measurement = useRunMeasurements(run.id, run.url !== null);
  if (run.url === null) {
    return null;
  }
  return (
    <Text size="xs" c="dimmed">
      {measurement.isLoading && "Measuring the sound…"}
      {measurement.isError && "The sound could not be measured."}
      {measurement.data && measurementLine(measurement.data)}
    </Text>
  );
}

/** For a repaint or an inpaint: whether the sound outside its window stayed the same. */
export function OutsideWindowLine({ run }: { run: LabMusicRun }) {
  const hasWindow = run.operation === "repaint" || run.operation === "inpaint";
  const comparison = useRunOutsideWindow(run.id, hasWindow && run.url !== null);
  if (!hasWindow || run.url === null) {
    return null;
  }
  return (
    <Text size="xs" c={comparison.data && !comparison.data.unchanged ? "orange" : "dimmed"}>
      {comparison.isLoading && "Comparing the sound outside the window with the source…"}
      {comparison.isError && "The sound outside the window could not be compared."}
      {comparison.data && outsideWindowLine(comparison.data)}
    </Text>
  );
}
