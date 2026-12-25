import { Badge, Button, Group, Stack, Text } from "@mantine/core";
import { useMemo, useState } from "react";

import { useSceneSpeechWords, type TakeSource } from "../../../api/speechAudio";
import type { SpeechUnitInput } from "../../../api/speechUnits";
import { formatSeconds } from "../../../format";
import { IconAction } from "../../../ui/IconAction";
import { AudioPlayer } from "../../../ui/media";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { ShortcutHint } from "../../../ui/ShortcutHint";
import { StatusBadge } from "../../../ui/status";
import { OutOfDateNotice } from "../../../ui/step";
import { PromptHoverCard } from "../PromptHoverCard";
import { SpeechUnitsEditor } from "../SpeechUnitsEditor";
import classes from "../speech.module.css";
import { SceneTakes } from "./SceneTakes";
import { SceneUnits, type UnitSpan } from "./SceneUnits";
import { SceneWords } from "./SceneWords";
import { hasAudio, takesOf, type SpeechPart, type SpeechScene } from "./speechModel";
import { useTakePlayer } from "./useTakePlayer";

export type SceneSpeechProps = {
  projectId: number;
  part: SpeechPart;
  scene: SpeechScene;
  /** Where this scene is in the list shown, for the previous and next buttons. */
  position: number;
  count: number;
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
  characterNames: Record<string, string>;
  /** Nothing can be planned or spoken for the whole project; the reason is in the header. */
  projectBlocked: boolean;
  continuous: boolean;
  /** A person records the takes (REC-002); each scene can also be generated (REC-007). */
  recordedProject: boolean;

  // Planning (per scene; the pending state is this scene's only).
  planning: boolean;
  onPlan: () => void;
  saving: boolean;
  saveError: unknown;
  onStartEdit: () => void;
  onSave: (units: SpeechUnitInput[], done: () => void) => void;

  // Speaking.
  making: boolean;
  onMakeTake: () => void;
  startingUnit: string | null;
  onMakeUnit: (unitId: string) => void;
  switching: boolean;
  onUse: (source: TakeSource) => void;
  uploading: boolean;
  onRecord: () => void;
  onUpload: (file: File) => void;
};

/**
 * One scene of the speech workspace, the way the open step looks at it:
 * - **Plan the speech:** its units and their splits, each playable from the scene's take, and
 *   **Edit the cuts** in place;
 * - **Speak the lines:** its takes (recorded and generated, both playable, **Use this**), then
 *   its units, playable from the take in use;
 * - **Time the words:** the take's timing and its words, lit as they are said.
 */
export function SceneSpeech(props: SceneSpeechProps) {
  const { projectId, part, scene, characterNames, projectBlocked, continuous, recordedProject } = props;
  const [editing, setEditing] = useState(false);
  const player = useTakePlayer();
  const entry = scene.entry;
  const audio = scene.audio;
  const { recorded, generated, inUse } = takesOf(audio);
  const takeInUse = audio?.take ?? null;
  const timed = takeInUse?.word_timing?.status === "timed" || takeInUse?.word_timing?.status === "estimated";
  const words = useSceneSpeechWords(
    projectId,
    scene.id,
    continuous ? hasAudio(takeInUse) && (timed || part === "timings") : part === "timings",
  );
  const spans = useMemo<ReadonlyMap<string, UnitSpan> | undefined>(() => {
    const list = words.data?.take_spans ?? [];
    return list.length > 0 ? new Map(list.map((span) => [span.unit_id, span])) : undefined;
  }, [words.data]);
  const unitAudio = useMemo(
    () => (takeInUse === null && audio !== undefined ? Object.fromEntries(audio.units.map((unit) => [unit.unit_id, unit])) : undefined),
    [audio, takeInUse],
  );

  const planned = entry.status === "planned" || entry.status === "out_of_date";
  // A scene can be recorded once its units are planned and current: the recording is of exactly
  // those words, and the version tells the server which words the owner was shown.
  const recordable = entry.status === "planned" && entry.units !== null && !projectBlocked;
  const recordReason = recordable
    ? null
    : entry.status === "out_of_date"
      ? "Regenerate this scene's speech units first: its plan is out of date."
      : "Plan this scene's speech units first.";
  const reason = projectBlocked ? null : entry.blocked_reason;

  const unitList =
    entry.units !== null ? (
      <SceneUnits
        units={entry.units}
        characterNames={characterNames}
        spans={spans}
        player={spans !== undefined && hasAudio(takeInUse) ? player : null}
        unitAudio={part === "units" ? undefined : unitAudio}
        onMakeUnit={props.onMakeUnit}
        startingUnit={props.startingUnit}
        busy={projectBlocked}
      />
    ) : null;

  // In "Plan the speech" the units play from a small player of the take in use.
  const takePlayerForUnits =
    part === "units" && hasAudio(takeInUse) && spans !== undefined ? (
      <Group gap="xs" wrap="nowrap">
        <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>
          {recordedProject ? (inUse === "recorded" ? "Recorded take" : "Generated take") : "Take"}
        </Text>
        <div style={{ flex: 1, minWidth: 0 }}>
          <AudioPlayer
            src={takeInUse.audio.url}
            duration={takeInUse.audio.measured_seconds}
            variant="compact"
            preload="metadata"
            label="The take of this scene"
            handleRef={player.handleRef}
            onPlayingChange={player.onPlayingChange}
          />
        </div>
      </Group>
    ) : null;

  return (
    <Stack gap="sm" className={classes.scene}>
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
        <Stack gap={2} miw={0}>
          <Group gap="xs" wrap="wrap">
            <Text fw={600} size="md">
              Scene {scene.index} · {scene.title}
            </Text>
            <StatusBadge status={scene.status} detail={scene.detail} />
          </Group>
          <Group gap="xs" wrap="wrap">
            {entry.version !== null && (
              <PromptHoverCard jobId={entry.version.job_id} source={entry.version.source}>
                <Badge variant="light" color="gray" style={{ cursor: "help", textTransform: "none" }}>
                  v{entry.version.version}
                  {entry.version.source === "manual" ? " · cut by you" : ""}
                </Badge>
              </PromptHoverCard>
            )}
            {entry.units !== null && (
              <Text size="xs" c="dimmed">
                {entry.units.units.length} {entry.units.units.length === 1 ? "unit" : "units"}, about{" "}
                {formatSeconds(entry.units.units.reduce((sum, unit) => sum + unit.estimated_seconds, 0))}
                {hasAudio(takeInUse) ? ` · take ${formatSeconds(takeInUse.audio.measured_seconds)}` : ""}
              </Text>
            )}
          </Group>
        </Stack>
        <Group gap={4} wrap="nowrap">
          <Text size="xs" c="dimmed" className="tabular-nums" mr={4}>
            {props.position + 1} of {props.count}
          </Text>
          <IconAction
            icon={Icons.previous}
            label="Previous scene"
            tooltip={<ShortcutHint label="Previous scene" shortcut="k" />}
            disabledReason={props.onPrevious === null ? "This is the first scene shown" : undefined}
            onClick={() => props.onPrevious?.()}
          />
          <IconAction
            icon={Icons.next}
            label="Next scene"
            tooltip={<ShortcutHint label="Next scene" shortcut="j" />}
            disabledReason={props.onNext === null ? "This is the last scene shown" : undefined}
            onClick={() => props.onNext?.()}
          />
        </Group>
      </Group>

      {entry.description !== "" && (
        <Text size="sm" c="dimmed" lineClamp={2} title={entry.description}>
          {entry.description}
        </Text>
      )}
      {reason !== null && (
        <Text size="xs" c="dimmed">
          {reason}
        </Text>
      )}
      {entry.reasons.length > 0 && (
        <OutOfDateNotice size="item" message="The speech units are out of date." reasons={entry.reasons} />
      )}

      {part === "units" && (
        <Stack gap="sm">
          <Group gap="xs">
            {entry.units !== null && (
              <Button
                size="compact-sm"
                variant="default"
                leftSection={<Icons.edit size={ICON_SIZE.inline} />}
                disabled={editing || props.planning}
                onClick={() => {
                  props.onStartEdit();
                  setEditing(true);
                }}
              >
                Edit the cuts
              </Button>
            )}
            <Button
              size="compact-sm"
              variant={planned ? "default" : "filled"}
              leftSection={planned ? <Icons.regenerate size={ICON_SIZE.inline} /> : <Icons.generate size={ICON_SIZE.inline} />}
              loading={props.planning}
              disabled={!entry.can_run || editing}
              title={entry.blocked_reason ?? "Cut this scene's words into units again. It is plain code: nothing is paid."}
              onClick={props.onPlan}
            >
              {planned ? "Regenerate" : "Generate"}
            </Button>
          </Group>
          {editing && entry.units !== null ? (
            <SpeechUnitsEditor
              initial={entry.units.units}
              characterNames={characterNames}
              saving={props.saving}
              error={props.saveError}
              onSave={(units) => props.onSave(units, () => setEditing(false))}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <>
              {takePlayerForUnits}
              {unitList ?? (
                <Text size="sm" c="dimmed">
                  This scene has no speech units yet.
                </Text>
              )}
            </>
          )}
        </Stack>
      )}

      {part === "synthesis" && (
        <Stack gap="sm">
          {continuous && (
            <SceneTakes
              recorded={recorded}
              generated={generated}
              inUse={inUse}
              recordedProject={recordedProject}
              player={player}
              switching={props.switching}
              onUse={props.onUse}
              making={props.making}
              onMake={props.onMakeTake}
              canRecord={recordable}
              recordDisabledReason={recordReason}
              uploading={props.uploading}
              onRecord={props.onRecord}
              onUpload={props.onUpload}
            />
          )}
          {unitList !== null && (
            <Stack gap={4}>
              <Text size="xs" fw={600} c="dimmed" tt="uppercase">
                What is said
              </Text>
              {unitList}
            </Stack>
          )}
        </Stack>
      )}

      {part === "timings" && (
        <SceneWords
          units={entry.units}
          words={words.data}
          loading={words.isLoading}
          takeInUse={takeInUse}
          otherTake={audio?.other_take ?? null}
          source={inUse}
          recordedProject={recordedProject}
          unitAudio={audio?.units ?? []}
        />
      )}
    </Stack>
  );
}
