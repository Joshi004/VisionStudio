import { useState } from "react";
import { Badge, Button, Group, Text } from "@mantine/core";

import { isJobActive } from "../../../api/polling";
import { useCheckSceneContinuity, useRepairCut, type ContinuityMismatch, type SceneContinuity } from "../../../api/shotContinuity";
import { confirmThen } from "../../../ui/confirmAction";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { StatusBadge, toStatus } from "../../../ui/status";
import { CardSection } from "../../entities/CardSection";
import { useInspector } from "../../board/useInspector";
import { JobStatusBadge } from "../../jobs/JobStatusBadge";
import { ReplaceManualModal } from "../ReplaceManualModal";
import { CheckBadge, DialogueBadge } from "../takes/TakeBadges";
import { selectedTake, shotLabel } from "../takes/takeRules";
import { ActionButton, PartMissing, PartSection } from "./parts";
import type { ShotRef } from "./shotItem";
import classes from "./shot.module.css";
import { useCharacterNames, useShotContinuityOf, useShotPlan, useShotTakeItem } from "./useShotData";

const CHECK_COST = { paidJobs: 1 };

/** A side of a cut as a person reads it: a shot, or the scene's start or end. */
function sideName(side: string): string {
  if (side === "previous_scene") return "the end of the scene before";
  if (side === "scene_start") return "the scene's start";
  if (side === "scene_end") return "the scene's end";
  return shotLabel(side).toLowerCase();
}

/** The scene's continuity in a few words. */
function continuityLabel(scene: SceneContinuity): string {
  switch (scene.status) {
    case "reconciling":
      return `Repairing cuts (round ${scene.round} of ${scene.max_rounds})`;
    case "checking":
      return "Checking continuity";
    case "mismatches":
      return `${scene.mismatches.length} ${scene.mismatches.length === 1 ? "cut does" : "cuts do"} not line up`;
    case "consistent":
      return "Every cut lines up";
    default:
      return "Not checked";
  }
}

type Cut = { key: string; label: string; mismatch: ContinuityMismatch | null };

/**
 * The checks of the shot (the Shot continuity step's part, and the clip's checks): the cut into
 * the shot and the cut out of it, each with **Fix this cut** when it does not line up, and
 * **Fix all** for the scene (its check repairs every cut that does not line up, a few rounds at
 * most: the only way the server fixes more than one cut at once).
 */
export function ShotChecksTab({ projectId, shotRef }: { projectId: number; shotRef: ShotRef }) {
  const continuity = useShotContinuityOf(projectId, shotRef);
  const plan = useShotPlan(projectId, shotRef);
  const takes = useShotTakeItem(projectId, shotRef);
  const names = useCharacterNames(projectId);
  const inspector = useInspector();
  const checkScene = useCheckSceneContinuity(projectId);
  const repairCut = useRepairCut(projectId);
  const [confirming, setConfirming] = useState<Cut | null>(null);
  const scene = continuity.scene;
  if (scene === null) {
    return (
      <PartMissing query={continuity} what="the continuity">
        <Text size="sm" c="dimmed">
          This scene&apos;s continuity is not known yet: its shots are not defined.
        </Text>
      </PartMissing>
    );
  }

  const busy = scene.status === "checking" || scene.status === "reconciling";
  const name = shotLabel(shotRef.shotId);
  // The cut into the shot and the cut out of it, whether or not they line up.
  const intoSide = plan.previous?.id ?? (scene.previous_scene_id !== null ? "previous_scene" : "scene_start");
  const outSide = plan.next?.id ?? "scene_end";
  const cuts: Cut[] = [
    {
      key: "into",
      label: `${sideName(intoSide)} to ${name.toLowerCase()}`,
      mismatch: scene.mismatches.find((item) => item.after === shotRef.shotId) ?? null,
    },
    {
      key: "out",
      label: `${name.toLowerCase()} to ${sideName(outSide)}`,
      mismatch: scene.mismatches.find((item) => item.before === shotRef.shotId) ?? null,
    },
  ];
  const checked = scene.status === "consistent" || scene.status === "mismatches";
  const sceneRefusal = busy
    ? "The scene's continuity is being checked."
    : checkScene.isPending
      ? "Starting…"
      : scene.can_run
        ? null
        : (scene.blocked_reason ?? "The scene's continuity cannot be checked now.");
  const fixAll = scene.status === "mismatches";
  const repair = (cut: Cut, confirmReplaceManual: boolean) =>
    cut.mismatch && repairCut.mutate({ sceneId: shotRef.sceneId, boundaryId: cut.mismatch.id, confirmReplaceManual });
  const used = takes.item ? selectedTake(takes.item.entry) : null;

  return (
    <div className={classes.tab}>
      <PartSection
        title="Continuity"
        icon={Icons.link}
        status={toStatus(scene.status)}
        statusLabel={continuityLabel(scene)}
        actions={
          <ActionButton
            refusal={sceneRefusal}
            cost={CHECK_COST}
            loading={busy || checkScene.isPending}
            onClick={() =>
              confirmThen(
                fixAll
                  ? {
                      title: `Fix every cut of scene ${scene.index} that does not line up?`,
                      body: "The scene is checked again and each cut that does not line up is repaired, in a few rounds at most. Shot definitions it changes get a new version.",
                      cost: CHECK_COST,
                      confirmLabel: "Fix all",
                    }
                  : {
                      title: `Check the continuity of scene ${scene.index}?`,
                      body: "The model checks that each shot starts where the one before it ends. Cuts that do not line up are repaired in a few rounds at most.",
                      cost: CHECK_COST,
                      confirmLabel: "Check",
                    },
                () => checkScene.mutate(shotRef.sceneId),
              )
            }
            icon={fixAll ? <Icons.retry size={ICON_SIZE.inline} /> : undefined}
          >
            {fixAll ? `Fix all (${scene.mismatches.length})` : "Check the scene"}
          </ActionButton>
        }
      >
        {continuity.flag?.redefined_round != null && (
          <Group gap={6}>
            <Badge variant="light" size="sm" color="grape" style={{ textTransform: "none" }}>
              Repaired for continuity{continuity.flag.redefined_round > 0 ? ` (round ${continuity.flag.redefined_round})` : ""}
            </Badge>
            <Text size="xs" c="dimmed">
              Its definition was rewritten to line up with a neighbour.
            </Text>
          </Group>
        )}
        {scene.status === "mismatches" && scene.round_limit_reached && (
          <Text size="xs" c="dimmed">
            The {scene.max_rounds} automatic rounds are used.
          </Text>
        )}
        {scene.job?.status === "failed" && !busy && (
          <Text size="xs" c="red">
            The last check failed: {scene.job.error ?? "the job failed."}
          </Text>
        )}
        {!scene.can_run && !busy && scene.blocked_reason && (
          <Text size="xs" c="dimmed">
            {scene.blocked_reason}
          </Text>
        )}
        {continuity.previousScene !== null && plan.position === 0 && (
          <Text size="xs" c="dimmed">
            Continues straight from scene {continuity.previousScene.index}: its first cut is checked against that
            scene&apos;s last shot.
          </Text>
        )}
        {scene.look_mismatches.map((item) => (
          <Text key={item.character_id} size="xs" c="orange">
            {names[item.character_id] ?? item.character_id} wears a different look than at the end of the scene before (
            {item.previous_look}, now {item.look}).
          </Text>
        ))}
      </PartSection>

      {cuts.map((cut) => {
        const mismatch = cut.mismatch;
        const repairing = mismatch !== null && isJobActive(mismatch.job);
        const refusal =
          mismatch === null
            ? null
            : repairing
              ? "The cut is being repaired."
              : busy
                ? "The scene's continuity is being checked."
                : repairCut.isPending
                  ? "Starting…"
                  : mismatch.can_repair
                    ? null
                    : (mismatch.blocked_reason ?? "This cut cannot be repaired now.");
        return (
          <div key={cut.key} className={classes.cut} data-problem={mismatch !== null || undefined}>
            <div className={classes.cutHead}>
              <Text size="sm" fw={500}>
                {cut.label.charAt(0).toUpperCase() + cut.label.slice(1)}
              </Text>
              {mismatch !== null ? (
                <StatusBadge status="warning" label="Does not line up" />
              ) : checked ? (
                <StatusBadge status="done" label="Lines up" />
              ) : (
                <StatusBadge status="not_started" label="Not checked" />
              )}
            </div>
            {mismatch !== null && (
              <>
                <Text size="sm" style={{ overflowWrap: "anywhere" }}>
                  {mismatch.problem}
                </Text>
                {mismatch.job?.status === "failed" && (
                  <Text size="xs" c="red">
                    The last repair failed: {mismatch.job.error ?? "the job failed."}
                  </Text>
                )}
                <Group gap="xs">
                  <ActionButton
                    refusal={refusal}
                    cost={CHECK_COST}
                    loading={repairing}
                    onClick={() =>
                      mismatch.needs_confirmation
                        ? setConfirming(cut)
                        : confirmThen(
                            {
                              title: "Fix this cut?",
                              body: `The model sees the shots at the cut from ${cut.label} and changes the one that needs it, in a few rounds at most.`,
                              cost: CHECK_COST,
                              confirmLabel: "Fix the cut",
                            },
                            () => repair(cut, false),
                          )
                    }
                  >
                    Fix this cut
                  </ActionButton>
                  {mismatch.job && mismatch.job.status !== "succeeded" && <JobStatusBadge job={mismatch.job} />}
                </Group>
              </>
            )}
          </div>
        );
      })}

      <CardSection
        title="Clip checks"
        icon={Icons.shots}
        actions={
          <Button size="compact-sm" variant="subtle" onClick={() => inspector.setTab("takes")}>
            Open the takes
          </Button>
        }
      >
        {used !== null ? (
          <Group gap={6}>
            <Text size="sm">Take {used.take_number}, in use:</Text>
            <CheckBadge take={used} />
            <DialogueBadge take={used} />
          </Group>
        ) : (
          <Text size="sm" c="dimmed">
            {takes.item && takes.item.entry.takes.length > 0 ? "No take is in use yet." : "No take yet."}
          </Text>
        )}
      </CardSection>

      <ReplaceManualModal
        opened={confirming !== null}
        title="Fix this cut?"
        what={`A shot at the cut from ${confirming?.label ?? "this cut"}`}
        confirmLabel="Fix the cut"
        cost={CHECK_COST}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming !== null) repair(confirming, true);
          setConfirming(null);
        }}
      />
    </div>
  );
}
