import { useState, type CSSProperties, type ReactNode } from "react";
import { Button, Group, Stack, Text, Tooltip } from "@mantine/core";

import { ICON_SIZE, Icons } from "../../../ui/icons";
import { AudioPlayer, ImageThumb, ratioValue, type LightboxItem, type MediaRatio } from "../../../ui/media";
import { StatusBadge } from "../../../ui/StatusBadge";
import { MAX_COMPARE, RunCompare } from "../playground";
import classes from "./library.module.css";

/** One option of a candidate picker: a picture or a sound, or what stands in while it is made. */
export type Candidate = {
  key: number;
  /** "Candidate 2", "Sample 1", "Look 3". */
  label: string;
  /** The picture or the sound; null while it is being made, or when it failed. */
  src: string | null;
  /** While there is no media: a job's status, a loader, a line. */
  pending?: ReactNode;
  /** Why it could not be made. */
  error?: string | null;
  /** It is the one in use: marked, and it has no **Use this**. */
  chosen?: boolean;
  /** Under it: a prompt, a note, an action of its own. */
  footer?: ReactNode;
};

export type CandidatePickerProps = {
  kind: "image" | "audio";
  candidates: Candidate[];
  /** The pictures' frame (they are shown whole inside it). */
  ratio?: MediaRatio;
  /** **Use this** on each option that has its media; left out, the options are only shown. */
  onUse?: (key: number) => void;
  /** The option whose **Use this** is running. */
  usingKey?: number | null;
  /** Why no option can be used now (a frozen version, a name to give first). */
  useDisabledReason?: string | null;
  /** "Use this" when left out. */
  useLabel?: string;
  /** What the in-use option says: "In use". */
  chosenLabel?: string;
  /** What the options are, for Compare's title: "candidates", "samples". */
  noun?: string;
  /** The narrowest an option may get, in pixels. */
  minWidth?: number;
};

/**
 * The one picker of the libraries (§4.16, UX-030): a grid of options with **Use this**, the
 * Lightbox for pictures (it steps through every option) and **Compare** (two to four side by
 * side, or sounds heard in turn at the same place). Looks, environment pictures and voice
 * auditions use it alike.
 */
export function CandidatePicker({
  kind,
  candidates,
  ratio = "1:1",
  onUse,
  usingKey = null,
  useDisabledReason = null,
  useLabel = "Use this",
  chosenLabel = "In use",
  noun = "candidates",
  minWidth = 160,
}: CandidatePickerProps) {
  const [comparing, setComparing] = useState(false);
  const ready = candidates.filter((candidate) => candidate.src !== null);
  const gallery: LightboxItem[] = ready.map((candidate) => ({
    src: candidate.src as string,
    alt: candidate.label,
    title: candidate.label,
  }));
  const style = {
    "--candidate-min": `${minWidth}px`,
    "--candidate-ratio": String(ratioValue(ratio)),
  } as CSSProperties;

  return (
    <Stack gap="xs">
      {ready.length >= 2 && (
        <Group justify="flex-end">
          <Tooltip
            label={
              ready.length > MAX_COMPARE
                ? `Compare shows the first ${MAX_COMPARE} that are ready.`
                : `Every ${noun.replace(/s$/, "")} that is ready, side by side.`
            }
          >
            <Button
              size="compact-sm"
              variant="default"
              leftSection={<Icons.compare size={ICON_SIZE.button} />}
              onClick={() => setComparing(true)}
            >
              Compare
            </Button>
          </Tooltip>
        </Group>
      )}
      <div className={classes.candidates} style={style}>
        {candidates.map((candidate) => (
          <div
            key={candidate.key}
            className={candidate.chosen ? `${classes.candidate} ${classes.candidateChosen}` : classes.candidate}
          >
            {candidate.src !== null ? (
              kind === "image" ? (
                <ImageThumb
                  src={candidate.src}
                  alt={candidate.label}
                  ratio={ratio}
                  gallery={gallery}
                  galleryIndex={gallery.findIndex((item) => item.src === candidate.src)}
                />
              ) : (
                <AudioPlayer src={candidate.src} label={candidate.label} preload="metadata" />
              )
            ) : (
              <div
                className={
                  kind === "audio"
                    ? `${classes.candidatePending} ${classes.candidatePendingAudio}`
                    : classes.candidatePending
                }
              >
                {candidate.pending}
                {candidate.error && (
                  <Text size="xs" c="red" lineClamp={3} title={candidate.error}>
                    {candidate.error}
                  </Text>
                )}
              </div>
            )}
            <Group gap={6} justify="space-between" wrap="nowrap" miw={0}>
              <Text size="sm" fw={500} truncate>
                {candidate.label}
              </Text>
              {candidate.chosen ? (
                <StatusBadge status="in_use" label={chosenLabel} />
              ) : (
                onUse !== undefined && (
                  <Tooltip
                    label={candidate.src === null ? "It is not ready yet." : useDisabledReason}
                    disabled={candidate.src !== null && useDisabledReason === null}
                  >
                    <span>
                      <Button
                        size="compact-sm"
                        leftSection={<Icons.useThis size={ICON_SIZE.inline} />}
                        disabled={candidate.src === null || useDisabledReason !== null}
                        loading={usingKey === candidate.key}
                        onClick={() => onUse(candidate.key)}
                      >
                        {useLabel}
                      </Button>
                    </span>
                  </Tooltip>
                )
              )}
            </Group>
            {candidate.footer}
          </div>
        ))}
      </div>
      <RunCompare
        kind={kind}
        title={`Compare ${Math.min(ready.length, MAX_COMPARE)} ${noun}`}
        runs={
          comparing
            ? ready.slice(0, MAX_COMPARE).map((candidate) => ({
                key: candidate.key,
                label: candidate.label,
                src: candidate.src,
                // The frame of the pictures: their shape, as a size.
                width: Math.round(ratioValue(ratio) * 1000),
                height: 1000,
              }))
            : []
        }
        onClose={() => setComparing(false)}
      />
    </Stack>
  );
}
