import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Stack, Text } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";

import { ErrorState } from "../../ui/ErrorState";
import {
  putSceneTakeSource,
  refreshSpeechAudio,
  startSceneTake,
  useMakeAllSpeech,
  useMakeOneSpeech,
  useMakeSceneTake,
  useSetSceneTakeSource,
  useSpeechAudio,
  type SpeechSceneAudio,
  type TakeSource,
} from "../../api/speechAudio";
import {
  planSceneSpeechUnits,
  refreshSpeechUnits,
  usePlanAllSpeechUnits,
  usePlanOneSceneSpeechUnits,
  useSaveSpeechUnits,
  useSpeechUnits,
  type SpeechUnitsEntry,
} from "../../api/speechUnits";
import { useUploadSceneRecording, type RecordingOrigin } from "../../api/voiceRecordings";
import { FullRecordingPanel } from "./FullRecordingPanel";
import { ReplaceManualModal } from "./ReplaceManualModal";
import { SceneRecordingWindow } from "./recordingWindows";
import { SceneList } from "./speech/SceneList";
import { SceneSpeech } from "./speech/SceneSpeech";
import {
  hasAudio,
  sceneSearchText,
  speechScenes,
  takesOf,
  timingProblem,
  type SpeechPart,
  type SpeechScene,
} from "./speech/speechModel";
import classes from "./speech.module.css";
import { matchesQuery, queryWords } from "../common/spokenMatch";
import { PaidButton } from "../../ui/PaidButton";
import { confirmAction, confirmThen } from "../../ui/confirmAction";
import { EmptyState } from "../../ui/EmptyState";
import { Icons } from "../../ui/icons";
import { SkeletonRows } from "../../ui/Skeletons";
import { BulkActionBar, SelectAllHeader, runBulk, useListKeyboard, useSelection, type BulkAction } from "../../ui/selection";
import { PanelHeader, StepToolbar, type StepNote } from "../../ui/step";
import { urlParam, useUrlState } from "../../ui/useUrlState";
import { stepHelp } from "../../help";

type SpeechUnitsPanelProps = {
  projectId: number;
  /**
   * The board's step this panel is open for: `units` (Plan the speech) shows each scene's units
   * and splits, `synthesis` (Speak the lines) its takes with A/B, and `timings` (Time the words)
   * the take's timed words. A recorded explainer's whole-video recording comes first on
   * `synthesis`, after the scenes on the others. None (the classic view) is `units`, with the
   * whole-video recording first as before.
   */
  part?: SpeechPart;
};

const FILTERS = ["all", "look"] as const;

/** The open scene and the filter live in the address, so a link (the Overview's ?scene=) reopens them. */
const SPEECH_URL = {
  scene: urlParam.string(),
  filter: urlParam.oneOf(FILTERS, "all"),
};

const SCENE_NOUN = ["scene", "scenes"] as const;

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * 1 when "Generate missing scenes" would make this scene's generated take in a recorded
 * explainer, else 0 (REC-007). It mirrors the server's rule: a scene that uses its recorded take
 * is left alone unless that take is missing or out of date and no full recording is about to
 * give it one.
 */
function scenesToGenerate(scene: SpeechSceneAudio): number {
  const { take, other_take: otherTake } = scene;
  if (take === null) {
    return 0;
  }
  if (scene.take_source === "generated") {
    return take.can_run && take.status !== "ready" ? 1 : 0;
  }
  const noUsableRecording = !take.awaiting_recording && (take.status === "none" || take.status === "out_of_date");
  return noUsableRecording && otherTake !== null && otherTake.can_run && otherTake.status !== "in_progress" ? 1 : 0;
}

/** "Time the words": one warning for each take or unit whose word timing needs a look. */
function timingNotes(scenes: readonly SpeechSceneAudio[], titles: Map<string, string>): StepNote[] {
  const notes: StepNote[] = [];
  for (const scene of scenes) {
    const title = titles.get(scene.scene_id) ?? scene.scene_id;
    const takeProblem = scene.take ? timingProblem(scene.take.word_timing) : null;
    if (takeProblem !== null) {
      notes.push({ key: `timing:${scene.scene_id}`, tone: "warning", text: `${title}: ${takeProblem}.` });
    }
    scene.units.forEach((unit, index) => {
      const problem = timingProblem(unit.word_timing);
      if (problem !== null) {
        notes.push({
          key: `timing:${scene.scene_id}:${unit.unit_id}`,
          tone: "warning",
          text: `${title}, unit ${index + 1}: ${problem}.`,
        });
      }
    });
  }
  return notes;
}

/**
 * The speech of a project, scene by scene (UX-021): the scenes on the left (status, length,
 * selection for bulk actions, J/K to move), the open scene on the right, as the open step looks
 * at it (`SceneSpeech`). The open scene is `?scene=`, so the Overview's scene matrix opens it.
 *
 * Speech units are cut by plain code (no model, nothing paid). Speech itself is made on the
 * remote server and asks first with the count. A recorded explainer records its takes; each scene
 * can also be generated, and **Use this** switches between the two takes, both kept.
 */
export function SpeechUnitsPanel({ projectId, part }: SpeechUnitsPanelProps) {
  const view: SpeechPart = part ?? "units";
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useSpeechUnits(projectId);
  const planAll = usePlanAllSpeechUnits(projectId);
  const planOne = usePlanOneSceneSpeechUnits(projectId);
  const save = useSaveSpeechUnits(projectId);
  // The scene whose newest units the owner cut, waiting for "yes, plan them again".
  const [confirming, setConfirming] = useState<SpeechUnitsEntry | null>(null);
  const audio = useSpeechAudio(projectId);
  const makeAll = useMakeAllSpeech(projectId);
  const makeOne = useMakeOneSpeech(projectId);
  const makeTake = useMakeSceneTake(projectId);
  const switchTake = useSetSceneTakeSource(projectId);
  // Recorded voice (REC-003): a file the owner chose, and a recording made in the window. Two
  // mutations so that each one's error shows where the owner is looking.
  const sendFile = useUploadSceneRecording(projectId);
  const sendRecording = useUploadSceneRecording(projectId, { errorShownInline: true });
  const [recordingSceneId, setRecordingSceneId] = useState<string | null>(null);

  const [url, setUrl] = useUrlState(SPEECH_URL);
  const [search, setSearch] = useState("");
  const listRef = useRef<HTMLDivElement | null>(null);

  const entries = useMemo(() => data?.entries ?? [], [data]);
  const projectBlocked = (data?.blocked_reason ?? null) !== null;
  const characterNames = useMemo(
    () => Object.fromEntries((data?.characters ?? []).map((character) => [character.id, character.name])),
    [data],
  );
  const audioByScene = useMemo(
    () => Object.fromEntries((audio.data?.scenes ?? []).map((scene) => [scene.scene_id, scene])),
    [audio.data],
  );
  const continuous = audio.data?.continuous ?? false;
  // A recorded explainer (REC-002): its takes are recorded or uploaded, and each scene can
  // instead be made by the speech model (REC-007).
  const recorded = audio.data?.take_source === "recorded";

  const scenes = useMemo(() => speechScenes(view, entries, audioByScene), [view, entries, audioByScene]);
  const words = useMemo(() => queryWords(search), [search]);
  const lookCount = scenes.filter((scene) => scene.needsLook).length;
  const shown = scenes.filter(
    (scene) => (url.filter === "all" || scene.needsLook) && matchesQuery(words, sceneSearchText(scene)),
  );
  const shownIds = shown.map((scene) => scene.id);
  const allIds = useMemo(() => scenes.map((scene) => scene.id), [scenes]);
  const open: SpeechScene | null =
    scenes.find((scene) => scene.id === url.scene) ?? shown[0] ?? scenes[0] ?? null;
  const openPosition = open === null ? -1 : shownIds.indexOf(open.id);

  const selection = useSelection<string, SpeechScene>({
    orderedKeys: shownIds,
    knownKeys: allIds,
    items: scenes,
    keyOf: (scene) => scene.id,
  });
  const openScene = (sceneId: string) => setUrl({ scene: sceneId });
  const keyboard = useListKeyboard({ keys: shownIds, containerRef: listRef, selection, onOpen: openScene });
  const { focusedKey, setFocusedKey } = keyboard;
  // J and K open the next scene directly, as a review queue does.
  useEffect(() => {
    if (focusedKey !== null && focusedKey !== url.scene) {
      setUrl({ scene: focusedKey });
    }
    // Only the keyboard moves this: a click or a link sets the scene itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedKey]);
  // The other way round: a scene opened by a link, a click or the arrows is where J and K go on from.
  const openId = open?.id ?? null;
  useEffect(() => {
    if (openId !== null && openId !== focusedKey) {
      setFocusedKey(openId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId]);

  const titles = new Map(entries.map((entry) => [entry.id, entry.title]));
  const allCount = entries.filter((entry) => entry.can_run && entry.status !== "planned").length;
  const skipped = planAll.data?.skipped ?? [];

  // What "Generate missing" would speak: the units (or, for a continuous explainer, the scene
  // takes) that may run and have no current audio. In a recorded explainer (REC-007) it is the
  // scenes with no usable recorded take that the speech model can speak, and the scenes already
  // switched to the generated voice that have no current take.
  const speechCount = (audio.data?.scenes ?? []).reduce(
    (sum, scene) =>
      sum +
      (recorded
        ? scenesToGenerate(scene)
        : (continuous ? [scene.take] : scene.units).filter(
            (item) => item !== null && item.can_run && item.status !== "ready" && item.status !== "in_progress",
          ).length),
    0,
  );
  const speechUnit = recorded || continuous ? "scene take" : "speech unit";
  // The units "Generate missing" left alone, one line for each reason.
  const leftAlone = new Map<string, number>();
  for (const item of makeAll.data?.skipped ?? []) {
    leftAlone.set(item.reason, (leftAlone.get(item.reason) ?? 0) + 1);
  }

  const planButton = (
    <Button
      variant={view === "units" ? "filled" : "default"}
      onClick={() => planAll.mutate()}
      loading={planAll.isPending}
      disabled={isLoading || isError || projectBlocked || allCount === 0}
      title="Cut every scene that has no current units. It is plain code: nothing is paid."
    >
      {entries.every((entry) => entry.status === "not_planned") ? "Generate all" : `Generate missing (${allCount})`}
    </Button>
  );
  const speechButton = (
    <PaidButton
      variant={view === "units" ? "default" : "filled"}
      cost={{ remoteJobs: speechCount, remoteUnit: speechUnit }}
      confirm={{
        title: recorded
          ? `Generate the speech of ${plural(speechCount, "scene", "scenes")}?`
          : `Generate ${plural(speechCount, "speech", "speeches")}?`,
        body: recorded
          ? "The speech model speaks each scene that has no usable recording, in the presenter's voice, on the remote server, and switches those scenes to it. Your recordings are kept."
          : "The speech model speaks each item that has no current speech, on the remote server. Earlier speech stays.",
        confirmLabel: "Generate",
      }}
      onConfirm={() => makeAll.mutate()}
      loading={makeAll.isPending}
      disabled={audio.isLoading || audio.isError || projectBlocked || speechCount === 0}
      tooltip={
        recorded
          ? "Generate the speech of every scene that has no usable recording, and switch those scenes to it"
          : "Speak every unit (or every scene, for a continuous explainer) that has no current speech"
      }
    >
      {recorded ? `Generate missing scenes (${speechCount})` : `Generate missing speech (${speechCount})`}
    </PaidButton>
  );
  // The whole-video recording is how the lines are spoken: it leads on "Speak the lines" (and in
  // the classic view, as before) and follows the scenes elsewhere.
  const recordingFirst = part === undefined || part === "synthesis";

  const notes: StepNote[] = [
    ...(view === "timings" ? timingNotes(audio.data?.scenes ?? [], titles) : []),
    ...skipped.map((item) => ({
      key: `skipped:${item.scene_id}`,
      tone: "warning" as const,
      text: `Not planned: ${item.title}: ${item.reason}`,
    })),
    ...(makeAll.data !== undefined
      ? [...leftAlone.entries()].map(([reason, count]) => ({
          key: `left:${reason}`,
          text: `Left alone by the last Generate (${makeAll.data.job_ids.length} started): ${plural(count, "item", "items")}, ${reason}`,
        }))
      : []),
  ];

  // --- Bulk actions on the selected scenes -----------------------------------------------------

  const selected = selection.items;
  const refreshAll = () =>
    Promise.all([refreshSpeechUnits(queryClient, projectId), refreshSpeechAudio(queryClient, projectId)]);

  const plannable = selected.filter((scene) => scene.entry.can_run);
  const handCut = plannable.filter((scene) => scene.entry.needs_confirmation);
  const regenerateUnits: BulkAction = {
    id: "plan",
    label: `Regenerate units (${plannable.length})`,
    icon: Icons.regenerate,
    applies: plannable.length,
    skipReason: "cannot be cut now",
    noneReason: "None of the selected scenes can be cut now.",
    onRun: () =>
      void (async () => {
        if (
          handCut.length > 0 &&
          !(await confirmAction({
            title: `Regenerate the units of ${plural(plannable.length, "scene", "scenes")}?`,
            body: `${plural(handCut.length, "of them was", "of them were")} cut by you; those cuts are replaced. Earlier versions stay.`,
            confirmLabel: "Regenerate",
          }))
        ) {
          return;
        }
        await runBulk({
          verb: { label: "Regenerate", doing: "Regenerating", done: "regenerated" },
          noun: SCENE_NOUN,
          items: plannable,
          keyOf: (scene) => scene.id,
          labelOf: (scene) => `Scene ${scene.index}`,
          run: (scene) => planSceneSpeechUnits(projectId, scene.id, scene.entry.needs_confirmation),
          onSettled: () => void refreshAll(),
        });
      })(),
  };

  // Recorded projects: switch the selected scenes to one take, kept both ways (Undo switches back).
  const switchable = (source: TakeSource) =>
    selected.filter((scene) => {
      const takes = takesOf(scene.audio);
      const target = source === "recorded" ? takes.recorded : takes.generated;
      return scene.audio?.take !== null && takes.inUse !== source && hasAudio(target);
    });
  const switchAction = (source: TakeSource): BulkAction => {
    const items = switchable(source);
    const other: TakeSource = source === "recorded" ? "generated" : "recorded";
    return {
      id: `use-${source}`,
      label: source === "recorded" ? `Use recorded (${items.length})` : `Use generated (${items.length})`,
      icon: Icons.useThis,
      applies: items.length,
      skipReason: `use it already or have no ${source} take`,
      noneReason: `None of the selected scenes can switch to a ${source} take.`,
      onRun: () =>
        void runBulk({
          verb: { label: "Switch", doing: "Switching", done: `switched to the ${source} take` },
          noun: SCENE_NOUN,
          items,
          keyOf: (scene) => scene.id,
          labelOf: (scene) => `Scene ${scene.index}`,
          run: (scene) => putSceneTakeSource(projectId, scene.id, source),
          undo: {
            verb: { label: "Undo", doing: "Switching back", done: "switched back" },
            run: (scene) => putSceneTakeSource(projectId, scene.id, other),
          },
          onSettled: () => void refreshSpeechAudio(queryClient, projectId),
        }),
    };
  };

  // Continuous explainers: generate the selected scenes' takes (paid, asks first with the count).
  const generatable = selected.filter((scene) => {
    const generated = takesOf(scene.audio).generated;
    return generated !== null && generated.can_run && generated.status !== "in_progress";
  });
  const generateTakes: BulkAction = {
    id: "generate",
    label: `Generate (${generatable.length})`,
    icon: Icons.generate,
    applies: generatable.length,
    skipReason: "cannot be generated now",
    noneReason: "None of the selected scenes can be generated now.",
    cost: { remoteJobs: generatable.length, remoteUnit: "scene take" },
    onRun: () =>
      confirmThen(
        {
          title: `Generate the takes of ${plural(generatable.length, "scene", "scenes")}?`,
          body: recorded
            ? "The speech model speaks each scene in the presenter's voice, on the remote server, and the scenes switch to it. Your recordings are kept."
            : "The speech model speaks each scene as one take, on the remote server. Earlier takes stay.",
          cost: { remoteJobs: generatable.length, remoteUnit: "scene take" },
          confirmLabel: `Generate ${generatable.length}`,
        },
        () =>
          void runBulk({
            verb: { label: "Start", doing: "Starting", done: "started" },
            noun: ["scene take", "scene takes"],
            items: generatable,
            keyOf: (scene) => scene.id,
            labelOf: (scene) => `Scene ${scene.index}`,
            run: (scene) => startSceneTake(projectId, scene.id),
            onSettled: () => void refreshSpeechAudio(queryClient, projectId),
          }),
      ),
  };

  const bulkActions: BulkAction[] =
    view === "units"
      ? [regenerateUnits]
      : continuous
        ? [...(recorded ? [switchAction("recorded"), switchAction("generated")] : []), generateTakes]
        : [regenerateUnits];

  // --- The open scene --------------------------------------------------------------------------

  const sendSceneRecording = (scene: SpeechScene, origin: RecordingOrigin, file: Blob, done: () => void) => {
    const unitsVersion =
      scene.entry.status === "planned" && scene.entry.units !== null ? (scene.entry.version?.version ?? null) : null;
    if (unitsVersion === null) {
      return;
    }
    const mutation = origin === "upload" ? sendFile : sendRecording;
    mutation.mutate({ sceneId: scene.id, unitsVersion, origin, file }, { onSuccess: done });
  };
  const recordingScene = scenes.find((scene) => scene.id === recordingSceneId) ?? null;

  const workspace =
    scenes.length === 0 ? null : (
      <Stack gap="sm" className={classes.workspace}>
        <StepToolbar
          search={{
            value: search,
            onChange: setSearch,
            placeholder: "Search the spoken words",
            matched: shown.length,
            total: scenes.length,
          }}
          filters={{
            label: "Scenes",
            value: url.filter,
            onChange: (filter) => setUrl({ filter }),
            options: [
              { value: "all", label: "All", count: scenes.length },
              { value: "look", label: "Needs a look", count: lookCount },
            ],
          }}
          select={<SelectAllHeader selection={selection} noun="scenes" compact />}
        />
        <div className={classes.columns}>
          <SceneList
            scenes={shown}
            openId={open?.id ?? null}
            onOpen={(sceneId) => {
              setFocusedKey(sceneId);
              openScene(sceneId);
            }}
            selection={selection}
            focusedId={focusedKey}
            containerRef={listRef}
          />
          {open !== null && (
            <SceneSpeech
              key={open.id}
              projectId={projectId}
              part={view}
              scene={open}
              position={Math.max(openPosition, 0)}
              count={shown.length}
              onPrevious={openPosition > 0 ? () => openScene(shownIds[openPosition - 1]) : null}
              onNext={
                openPosition >= 0 && openPosition < shownIds.length - 1 ? () => openScene(shownIds[openPosition + 1]) : null
              }
              characterNames={characterNames}
              projectBlocked={projectBlocked}
              continuous={continuous}
              recordedProject={recorded}
              planning={planOne.isPending && planOne.variables?.sceneId === open.id}
              onPlan={() =>
                open.entry.needs_confirmation
                  ? setConfirming(open.entry)
                  : planOne.mutate({ sceneId: open.id, confirmReplaceManual: false })
              }
              saving={save.isPending}
              saveError={save.error}
              onStartEdit={() => save.reset()}
              onSave={(units, done) => save.mutate({ sceneId: open.id, units }, { onSuccess: done })}
              making={makeTake.isPending && makeTake.variables?.sceneId === open.id}
              onMakeTake={() => makeTake.mutate({ sceneId: open.id })}
              startingUnit={makeOne.isPending && makeOne.variables?.sceneId === open.id ? makeOne.variables.unitId : null}
              onMakeUnit={(unitId) =>
                confirmThen(
                  {
                    title: "Speak this unit?",
                    body: "The speech model speaks this unit in its voice, on the remote server. Earlier speech stays.",
                    cost: { remoteJobs: 1, remoteUnit: "speech unit" },
                    confirmLabel: "Generate",
                  },
                  () => makeOne.mutate({ sceneId: open.id, unitId }),
                )
              }
              switching={switchTake.isPending && switchTake.variables?.sceneId === open.id}
              onUse={(source) => switchTake.mutate({ sceneId: open.id, source })}
              uploading={sendFile.isPending && sendFile.variables?.sceneId === open.id}
              onRecord={() => {
                sendRecording.reset();
                setRecordingSceneId(open.id);
              }}
              onUpload={(file) => sendSceneRecording(open, "upload", file, () => undefined)}
            />
          )}
        </div>
        <BulkActionBar selection={selection} actions={bulkActions} />
      </Stack>
    );

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Speech units"
        help={stepHelp(view === "synthesis" ? "speech_synthesis" : view === "timings" ? "word_timings" : "speech_units")}
        updatedAt={dataUpdatedAt}
        blocked={data?.blocked_reason ?? null}
        notes={notes}
        primary={view === "units" ? planButton : speechButton}
        secondary={view === "units" ? speechButton : planButton}
      />
      {isLoading && <SkeletonRows count={6} />}
      {isError && (
        <ErrorState size="sm" title="Could not load the speech units" error={error} onRetry={refetch} retrying={isRefetching} />
      )}
      {audio.isError && (
        <ErrorState
          size="sm"
          title="Could not load the speech audio"
          error={audio.error}
          onRetry={audio.refetch}
          retrying={audio.isRefetching}
        />
      )}
      {recorded && recordingFirst && <FullRecordingPanel projectId={projectId} />}
      {data !== undefined && scenes.length === 0 && !projectBlocked && (
        <EmptyState title="No scenes yet" description="The speech is planned scene by scene once the scenes exist." />
      )}
      {workspace}
      {recorded && !recordingFirst && <FullRecordingPanel projectId={projectId} />}
      {recordingScene !== null && recordingScene.audio?.take != null && (
        <SceneRecordingWindow
          opened
          onClose={() => setRecordingSceneId(null)}
          projectId={projectId}
          sceneId={recordingScene.id}
          sceneTitle={`Scene ${recordingScene.index}`}
          text={recordingScene.audio.take.text}
          sending={sendRecording.isPending}
          error={sendRecording.error}
          onSend={(file) => sendSceneRecording(recordingScene, "browser", file, () => setRecordingSceneId(null))}
        />
      )}
      <ReplaceManualModal
        opened={confirming !== null}
        title="Regenerate the speech units?"
        what={`The newest speech units of ${confirming?.title ?? "this scene"}`}
        confirmLabel="Regenerate"
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming !== null) {
            planOne.mutate({ sceneId: confirming.id, confirmReplaceManual: true });
          }
          setConfirming(null);
        }}
      />
      {open === null && data !== undefined && scenes.length > 0 && (
        <Text size="sm" c="dimmed">
          No scene matches.
        </Text>
      )}
    </Stack>
  );
}
