import { useEffect, useState } from "react";
import { Button, Group, Kbd, SegmentedControl, Stack, Text, Tooltip } from "@mantine/core";

import type { ShotTake } from "../../../api/shotTakes";
import { formatSeconds } from "../../../format";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { CompareTransport, SyncedVideo, ratioOf, useSyncedVideos } from "../../../ui/media";
import type { ReviewItemContext } from "../../../ui/review";
import { StatusBadge } from "../../../ui/status";
import { FlagIcons } from "../../story/takes/ShotCard";
import { ShotNotes } from "../../story/takes/ShotListRow";
import { shotFlags, shotStatus } from "../../story/takes/shotFlags";
import { HeardWords } from "../../story/takes/HeardWords";
import { CheckBadge, DialogueBadge } from "../../story/takes/TakeBadges";
import { sceneLabel, type ShotItem } from "../../story/takes/shotItems";
import { shotLabel, shownTake, takeChoice, takeFps, takesInOrder } from "../../story/takes/takeRules";
import { USE_ANYWAY_HINT, USE_TAKE_HINT } from "../../story/takes/useShotTakesActions";
import classes from "./clipsReview.module.css";

/** Compare shows the four newest takes that have a clip. */
const COMPARE_MAX = 4;

/**
 * The clips review's focus (§4.14): the shot's take with its own sound on the docked transport
 * the keys drive (Space, ← →, Shift+← → by a second), the heard words set against the line, and
 * the takes. **C** puts every take that has a clip side by side on the one transport, each with
 * its checks and **Use this take**.
 */
export function ClipFocus({ item, context }: { item: ShotItem; context: ReviewItemContext<ShotItem> }) {
  const entry = item.entry;
  const takes = takesInOrder(entry);
  const [shownId, setShownId] = useState<number | null>(shownTake(entry)?.id ?? null);
  const shown = takes.find((take) => take.id === shownId) ?? shownTake(entry);
  const withClip = takes.filter((take) => take.url !== null);
  const comparing = context.compare && withClip.length >= 2;
  const members: ShotTake[] = comparing ? withClip.slice(-COMPARE_MAX) : shown?.url ? [shown] : [];
  const leader = members[0] ?? shown;
  const fps = leader ? takeFps(leader) : 24;
  const frames = Math.max(1, ...members.map((take) => take.frame_count ?? Math.round((take.duration_s ?? 1) * fps)));
  const sync = useSyncedVideos({ fps, frames, keys: members.map((take) => String(take.id)) });
  const name = shotLabel(entry.shot.id);
  const stageRatio = leader?.width && leader.height ? leader.width / leader.height : 16 / 9;
  const indexOf = (take: ShotTake) => takes.indexOf(take);

  // The review keys drive this player; Shift+← → move a second (a clip has no beats).
  const { setPlayer } = context;
  useEffect(() => {
    setPlayer({
      toggle: () => (sync.playing ? sync.pause() : sync.play()),
      step: (direction) => sync.step(direction),
      seekFrame: (frame) => sync.seekFrame(frame),
      jump: (direction) => sync.seekFrame(sync.frame + direction * Math.round(fps)),
    });
  });
  useEffect(() => () => setPlayer(null), [setPlayer]);

  const takeButton = (take: ShotTake, size: "compact-xs" | "compact-sm") => {
    const action = takeChoice(take);
    if (take.selected) return <StatusBadge status="in_use" size="sm" />;
    if (action === null) return null;
    return (
      <Tooltip label={action.anyway ? USE_ANYWAY_HINT : USE_TAKE_HINT} multiline maw={300} withArrow>
        <Button
          size={size}
          variant={action.anyway ? "default" : "light"}
          disabled={!context.available("useTake", indexOf(take)) || context.pending !== null}
          onClick={() => context.decide("useTake", indexOf(take))}
          rightSection={indexOf(take) < 9 ? <Kbd size="xs">{indexOf(take) + 1}</Kbd> : undefined}
        >
          {action.label}
        </Button>
      </Tooltip>
    );
  };

  return (
    <Stack gap="sm">
      <div className={classes.focusHead}>
        <div className={classes.focusTitle}>
          <Text size="xs" c="dimmed" truncate>
            {sceneLabel(item.scene)} · {formatSeconds(entry.shot.duration_seconds)} in the video
          </Text>
          <Group gap="xs" wrap="nowrap">
            <h2 className={classes.name}>{name}</h2>
            <StatusBadge status={shotStatus(item)} label={shotStatus(item) === "in_use" && shown?.selected ? `Take ${shown.take_number} in use` : undefined} />
            <span className={classes.flags}>
              <FlagIcons flags={shotFlags(item)} />
            </span>
          </Group>
        </div>
        {withClip.length >= 2 && (
          <Button
            size="compact-sm"
            variant={comparing ? "light" : "default"}
            leftSection={<Icons.compare size={ICON_SIZE.inline} />}
            rightSection={<Kbd size="xs">C</Kbd>}
            onClick={() => context.setCompare(!comparing)}
            aria-pressed={comparing}
          >
            {comparing ? "Comparing" : "Compare takes"}
          </Button>
        )}
      </div>

      {!comparing && shown && (
        shown.dialogue_check !== null ? (
          <HeardWords take={shown} />
        ) : (
          <Text size="sm" c="dimmed" className={classes.wrap}>
            {shown.dialogue.length > 0 ? `“${shown.dialogue.map((line) => line.text).join(" ")}” · the speech is not checked yet` : entry.shot.description}
          </Text>
        )
      )}

      {takes.length > 1 && !comparing && shown && (
        <div className={classes.takeSwitch}>
          <Text size="xs" c="dimmed">
            Takes
          </Text>
          <SegmentedControl
            size="xs"
            value={String(shown.id)}
            onChange={(value) => setShownId(Number(value))}
            aria-label="The take shown"
            data={takes.map((take, index) => ({
              value: String(take.id),
              label: (
                <span className={classes.takeLabel}>
                  <span className={classes.takeKey}>{index + 1}</span>
                  Take {take.take_number}
                  {take.selected && <Icons.inUse size={12} aria-label="In use" />}
                  {take.url === null && <Icons.failed size={12} aria-label="No clip" />}
                </span>
              ),
            }))}
          />
          {takeButton(shown, "compact-xs")}
        </div>
      )}

      {members.length === 0 ? (
        <div className={classes.stageEmpty}>
          {entry.takes.some((take) => take.state === "generating") || entry.job?.status === "running"
            ? "The take is being made on the remote server."
            : shown?.state === "failed"
              ? `Take ${shown.take_number} has no clip: it failed before it was made.`
              : "No clip yet."}
        </div>
      ) : (
        <div
          className={comparing ? classes.compareGrid : classes.stage}
          data-count={comparing ? members.length : undefined}
          // One clip: as wide as leaves the words, the takes, the transport and the decision bar on the first screen.
          style={comparing ? undefined : { maxWidth: `max(320px, calc((100dvh - 540px) * ${stageRatio.toFixed(4)}))` }}
        >
          {members.map((take) => (
            <div key={take.id} className={classes.member}>
              <SyncedVideo
                url={take.url}
                poster={take.poster_url}
                ratio={ratioOf(take.width, take.height)}
                emptyText="No clip"
                label={`${name}, take ${take.take_number}`}
                videoRef={sync.register(String(take.id))}
                onLoaded={() => sync.onLoaded(String(take.id))}
              />
              {comparing && (
                <Stack gap={4}>
                  <Group justify="space-between" gap="xs" wrap="nowrap">
                    <Text size="sm" fw={500}>
                      Take {take.take_number} <span className={classes.memberKey}>{indexOf(take) + 1}</span>
                    </Text>
                    {takeButton(take, "compact-xs")}
                  </Group>
                  <Group gap={4}>
                    <CheckBadge take={take} />
                    <DialogueBadge take={take} />
                  </Group>
                  <HeardWords take={take} compact />
                </Stack>
              )}
            </div>
          ))}
        </div>
      )}
      {members.length > 0 && (
        <CompareTransport sync={sync} frames={frames} fps={fps} hasVideos={members.length > 0} sticky={false}>
          {comparing ? (
            <Text size="xs" c="dimmed">
              The sound is take {members[0].take_number}&rsquo;s
            </Text>
          ) : undefined}
        </CompareTransport>
      )}

      <ShotNotes item={item} />
    </Stack>
  );
}
