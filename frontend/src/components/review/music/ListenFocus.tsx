import { useEffect, useRef } from "react";
import { Alert, Group, Loader, Stack, Text } from "@mantine/core";

import { formatClock, formatClockRange } from "../../../format";
import { AudioPlayer, type AudioPlayerHandle } from "../../../ui/media";
import type { ReviewItemContext } from "../../../ui/review";
import { StatusBadge } from "../../../ui/status";
import { OutOfDateNotice } from "../../../ui/step";
import { JobStatusBadge } from "../../jobs/JobStatusBadge";
import { MusicPreviewPlayer } from "../../music/MusicPreviewPlayer";
import classes from "./listen.module.css";
import { hasSound, listenState, pickedBy, useFocusedTake, type ListenItem, type ListenTake, type TakeFocus } from "./listenItems";

/** How far ← → (and Shift) move the transport, in seconds. */
const STEP_S = 1;
const JUMP_S = 5;

export type ListenViewProps = {
  item: ListenItem;
  context: ReviewItemContext<ListenItem>;
  store: TakeFocus;
};

/** The badges of one take: in use or locked, rejected, being made, its check. */
function TakeBadges({ take }: { take: ListenTake }) {
  return (
    <span className={classes.takeBadges}>
      {take.selected &&
        (take.locked ? (
          <StatusBadge status="locked" size="sm" detail={`In use. ${pickedBy(take)}.`} />
        ) : (
          <StatusBadge status="in_use" size="sm" detail={pickedBy(take)} />
        ))}
      {take.rejected && <StatusBadge status="rejected" size="sm" detail={take.rejectNote ? `Your note: ${take.rejectNote}` : undefined} />}
      {take.waiting && <StatusBadge status="running" size="sm" label={take.status === "checking" ? "Checking" : "Recording"} />}
      {take.status === "failed" && <StatusBadge status="failed" size="sm" />}
      {take.checkPassed === false && !take.rejected && (
        <StatusBadge status="warning" size="sm" label="Did not pass" detail={take.problems.join(" ") || undefined} />
      )}
      {!take.current && !take.inherited && <StatusBadge status="out_of_date" size="sm" label="Earlier cue" detail="Made for an earlier version of the cue." />}
    </span>
  );
}

/** The cue's place in the whole story: a thin bar, and the first line it plays under. */
function Place({ item }: { item: ListenItem }) {
  const place = item.place;
  if (place === null) return null;
  const total = Math.max(place.total, 1);
  const left = (Math.min(place.start, total) / total) * 100;
  const width = place.moment ? 0 : (Math.max(place.end - place.start, 0) / total) * 100;
  const firstLine = place.lines[0]?.lines[0]?.text ?? null;
  const lineCount = place.lines.reduce((sum, group) => sum + group.lines.length, 0);
  return (
    <Stack gap={4}>
      <div className={classes.place}>
        <div className={classes.placeBar} role="img" aria-label={`In the story at ${formatClockRange(place.start, place.end)} of ${formatClock(total)}`}>
          <span className={classes.placeSpan} style={{ left: `${left}%`, width: `${width}%` }} />
        </div>
        <span className={classes.placeText}>
          {place.moment ? formatClock(place.start) : formatClockRange(place.start, place.end)} of {formatClock(total)}
        </span>
      </div>
      {firstLine !== null ? (
        <Text className={classes.lineHint} component="p" m={0}>
          Under &ldquo;{firstLine}&rdquo;
          {lineCount > 1 ? ` and ${lineCount - 1} more ${lineCount === 2 ? "line" : "lines"}` : ""}
        </Text>
      ) : (
        <Text size="sm" c="dimmed">
          No spoken line under it.
        </Text>
      )}
    </Stack>
  );
}

/**
 * The listening review's focus (§4.14 "Music and sounds"): the cue and its place in the story,
 * then its takes on one transport. The transport plays the focused take with its waveform; 1–9
 * (or a click on a take) move it to another take, which plays on from the same second, so takes
 * are compared by ear. Space plays, ← → move a second, Shift five.
 */
export function ListenFocus({ item, context, store }: ListenViewProps) {
  const take = useFocusedTake(store, item);
  const handle = useRef<AudioPlayerHandle | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  // Where the transport was when the take changed, to play on from there.
  const resume = useRef<{ at: number; play: boolean } | null>(null);
  const src = take?.url ?? null;

  useEffect(() => {
    store.onBeforeChange(() => {
      const element = audio.current;
      resume.current = element !== null && element.currentSrc !== "" ? { at: element.currentTime, play: !element.paused } : null;
    });
    return () => store.onBeforeChange(null);
  }, [store]);

  useEffect(() => {
    const want = resume.current;
    const element = audio.current;
    if (want === null || element === null || src === null) return;
    resume.current = null;
    const apply = () => {
      const limit = Number.isFinite(element.duration) ? element.duration : want.at;
      handle.current?.seek(Math.min(want.at, Math.max(limit - 0.05, 0)));
      if (want.play) handle.current?.play();
    };
    if (element.readyState >= 1) {
      apply();
      return;
    }
    element.addEventListener("loadedmetadata", apply, { once: true });
    if (element.preload === "none") element.load();
    return () => element.removeEventListener("loadedmetadata", apply);
  }, [src]);

  // The review keys drive this transport.
  const { setPlayer } = context;
  useEffect(() => {
    const seekBy = (seconds: number) => {
      const element = audio.current;
      if (element !== null) handle.current?.seek(element.currentTime + seconds);
    };
    setPlayer({
      toggle: () => {
        const element = audio.current;
        if (element === null) return;
        if (element.paused) handle.current?.play();
        else handle.current?.pause();
      },
      step: (direction) => seekBy(direction * STEP_S),
      jump: (direction) => seekBy(direction * JUMP_S),
    });
    return () => setPlayer(null);
  }, [setPlayer]);

  const state = listenState(item);
  const index = take ? item.takes.indexOf(take) : -1;

  return (
    <Stack gap="sm">
      <div className={classes.focusHead}>
        <div className={classes.focusTitle}>
          <Text size="xs" c="dimmed" truncate>
            {item.group.label} · {item.meta}
          </Text>
          <Group gap="xs" wrap="nowrap">
            <h2 className={classes.name}>{item.label}</h2>
            {state === "decided" ? (
              <StatusBadge status={item.locked ? "locked" : "reviewed"} label={item.locked ? undefined : "Chosen"} />
            ) : state === "changed" ? (
              <StatusBadge status="changed" detail="You picked a take, and what the cue is made from has changed since." />
            ) : state === "working" ? (
              <StatusBadge status="running" />
            ) : state === "failed" ? (
              <StatusBadge status="failed" />
            ) : (
              <StatusBadge status="to_review" detail="Listen to the takes and use one." />
            )}
          </Group>
        </div>
      </div>

      <p className={classes.words}>{item.words}</p>
      <Place item={item} />

      <div className={classes.transport}>
        <div className={classes.transportHead}>
          <Text size="sm" fw={500}>
            {take ? `${take.label}${index >= 0 && item.takes.length > 1 ? ` · ${index + 1} of ${item.takes.length}` : ""}` : "No take"}
          </Text>
          {item.takes.length > 1 && (
            <Text size="xs" c="dimmed">
              1–{Math.min(item.takes.length, 9)} switch takes at the same second
            </Text>
          )}
        </div>
        {src !== null ? (
          <AudioPlayer
            src={src}
            label={take?.label ?? "Take"}
            duration={take?.duration ?? null}
            preload="metadata"
            handleRef={handle}
            audioRef={audio}
          />
        ) : (
          <div className={classes.transportEmpty}>
            {take?.waiting ? (
              <Group gap="xs">
                <Loader size="xs" />
                <span>Being recorded. This updates by itself.</span>
              </Group>
            ) : item.takes.length === 0 ? (
              "No take yet."
            ) : (
              "This take has no recording."
            )}
          </div>
        )}
      </div>

      {item.takes.length > 0 && (
        <div className={classes.takes} role="group" aria-label="The takes">
          {item.takes.map((one, position) => (
            <button
              key={one.id}
              type="button"
              className={classes.take}
              aria-pressed={one.id === take?.id}
              data-rejected={one.rejected || undefined}
              onClick={() => context.decide("focusTake", position)}
            >
              <span className={classes.takeKey} aria-hidden>
                {position < 9 ? position + 1 : ""}
              </span>
              <span className={classes.takeText}>
                <span className={classes.takeLabel}>{one.label}</span>
                <span className={classes.takeMeta}>
                  {one.duration !== null ? formatClock(one.duration) : ""}
                  {one.checkPassed === true ? " · passed its check" : ""}
                </span>
              </span>
              <TakeBadges take={one} />
            </button>
          ))}
        </div>
      )}

      {item.previewCueId !== null && take !== null && hasSound(take) && take.current && !take.rejected && (
        <MusicPreviewPlayer
          projectId={context.projectId}
          target={{ cueId: item.previewCueId, takeId: take.id }}
          label="Hear it in the story"
        />
      )}

      <Problems item={item} />
    </Stack>
  );
}

/** What is wrong or going on with the item, on the item. */
function Problems({ item }: { item: ListenItem }) {
  const job = item.job;
  return (
    <>
      {job && job.status !== "succeeded" && job.status !== "failed" && (
        <Group gap="xs">
          <Text size="sm" c="dimmed">
            The prompt:
          </Text>
          <JobStatusBadge job={job} />
        </Group>
      )}
      {job?.status === "failed" && (
        <Alert color="red" p="xs" title="The prompt could not be written">
          <Text size="sm" className={classes.wrap}>
            {job.error ?? "The job failed."}
          </Text>
        </Alert>
      )}
      {item.outOfDate && (
        <OutOfDateNotice size="item" message="Something these takes were made from has changed." reasons={item.reasons} />
      )}
      {!item.outOfDate && item.lastError !== null && (
        <Text size="sm" c="orange" className={classes.wrap}>
          {item.lastError}
        </Text>
      )}
      {item.blockedReason !== null && listenState(item) !== "decided" && (
        <Text size="sm" c="dimmed" className={classes.wrap}>
          {item.blockedReason}
        </Text>
      )}
    </>
  );
}
