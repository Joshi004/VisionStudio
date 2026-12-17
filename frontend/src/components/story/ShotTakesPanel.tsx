import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Menu, Text, Tooltip } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";

import { isJobActive } from "../../api/polling";
import { useRenderScene, useSceneRenders } from "../../api/sceneRenders";
import {
  useCheckShotTakes,
  useCheckSilentSpeech,
  useGenerateAllShots,
  useGenerateSceneShots,
  usePushScene,
  useRescoreDialogue,
  useStopPush,
  type PushScene,
} from "../../api/shotTakes";
import { stepHelp } from "../../help";
import { CostIcon } from "../../ui/CostLine";
import { confirmThen } from "../../ui/confirmAction";
import { EmptyState } from "../../ui/EmptyState";
import { ErrorState } from "../../ui/ErrorState";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { PaidButton } from "../../ui/PaidButton";
import { isOpen, reviewPath, useReviewBulk } from "../../ui/review";
import { BulkActionBar, SelectAllHeader, useSelection } from "../../ui/selection";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader, STEP_VIEW_PARAM, StepToolbar, type StepNote } from "../../ui/step";
import { urlParam, useUrlParam } from "../../ui/useUrlState";
import { matchesQuery, queryWords, searchText } from "../common/spokenMatch";
import { CLIPS_BULK } from "../review/clips/clipsAdapter";
import { SceneStrip } from "./takes/SceneStrip";
import { ShotCard } from "./takes/ShotCard";
import { ShotListRow } from "./takes/ShotListRow";
import { sceneStripId, useShotItems, type ShotItem } from "./takes/shotItems";
import { RULE_LABEL, SHOT_FILTERS, clipState, inShotFilter, shotLabel, shotWords, type ShotFilter } from "./takes/takeRules";
import classes from "./takes/takes.module.css";
import { itemName, retriesNote, useShotTakesActions } from "./takes/useShotTakesActions";
import { useShotOpener } from "./shot/shotItem";

type ShotTakesPanelProps = {
  projectId: number;
};

/** The storyboard's filter, in the address (`?filter=failed`); "All" by default. */
const FILTER_PARAM = urlParam.oneOf<ShotFilter>(SHOT_FILTERS, "all");
/** A scene named by the Overview's scenes matrix or a scene tile (`?scene=`): scrolled to and tinted. */
const SCENE_PARAM = urlParam.string();

const FILTER_LABEL: Record<ShotFilter, string> = {
  all: "All",
  needs_choice: "Needs a choice",
  failed: "Failed",
  out_of_date: "Out of date",
  heard_differs: "Heard text differs",
  warnings: "Has warnings",
  working: "Being made",
  not_made: "Not made yet",
};

/** A shot is in the clips review when it has a take or a job: then it has something to watch. */
function reviewable(item: ShotItem): boolean {
  return item.entry.takes.length > 0 || item.entry.job !== null;
}

/**
 * Generate the clips (UX-019): every shot of the video in a storyboard, scene by scene, with its
 * poster (which plays the take where it is, without using it), its words, its status, its takes
 * and its flags; or the same shots as a list, where a row unfolds its takes, its voice and its
 * prompt. Filters, the search, selection with bulk Regenerate, and **Open review**, where the
 * takes are compared on one transport and chosen with the keys.
 *
 * What the step does: each shot's prompt, pictures and dialogue audio are sent to the video model
 * and the clip is kept as a take. A clip that fails its technical check or its speech check is
 * made again by the server with another seed, up to the limit in Settings; using a take, also one
 * that failed a check, stops the shot's automatic retries.
 */
export function ShotTakesPanel({ projectId }: ShotTakesPanelProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { items, takes } = useShotItems(projectId);
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = takes;
  const maxRetries = data?.max_retries ?? 0;
  const actions = useShotTakesActions(projectId, maxRetries);
  const [view, setView] = useUrlParam("view", STEP_VIEW_PARAM);
  const [filter, setFilter] = useUrlParam("filter", FILTER_PARAM);
  const [scene] = useUrlParam("scene", SCENE_PARAM);
  const [query, setQuery] = useState("");
  const words = useMemo(() => queryWords(query), [query]);

  // The step's own requests: each names the scene it runs on, so only that scene says so.
  const generateAll = useGenerateAllShots(projectId);
  const generateScene = useGenerateSceneShots(projectId);
  const checkTakes = useCheckShotTakes(projectId);
  const rescoreDialogue = useRescoreDialogue(projectId);
  const checkSilentSpeech = useCheckSilentSpeech(projectId);
  const pushScene = usePushScene(projectId);
  const stopPush = useStopPush(projectId);
  const sceneRenders = useSceneRenders(projectId).data;
  const renderScene = useRenderScene(projectId);
  const sceneRenderOf = useMemo(
    () => new Map((sceneRenders?.scenes ?? []).map((one) => [one.scene_id, one] as const)),
    [sceneRenders],
  );

  const entries = data?.entries ?? [];
  const projectBlocked = (data?.blocked_reason ?? null) !== null;
  const unchecked = data?.unchecked_count ?? 0;
  const checkJob = data?.check_job ?? null;
  const rescorable = data?.rescorable_count ?? 0;
  const silentUnchecked = data?.silent_unchecked_count ?? 0;
  const rescored = rescoreDialogue.data;
  const pushedSceneId = data?.pushed_scene_id ?? null;
  const pushReport: PushScene | undefined = stopPush.isSuccess ? stopPush.data : pushScene.data;
  // What "Generate all" would do: the shots that may be generated and have no good clip.
  const allCount = entries.reduce((sum, one) => sum + one.summary.todo, 0);
  const noneMade = entries.every(
    (one) =>
      (one.summary.by_status.generated ?? 0) + (one.summary.by_status.out_of_date ?? 0) + (one.summary.by_status.failed ?? 0) === 0,
  );
  const skipped = [...(generateAll.data?.skipped ?? []), ...(generateScene.data?.skipped ?? [])].filter(
    (one) => one.shot_id !== null && !one.reason.startsWith("Already"),
  );

  // --- The storyboard's filter, search and selection ----------------------------------------------
  const counts = useMemo(() => {
    const result = Object.fromEntries(SHOT_FILTERS.map((key) => [key, 0])) as Record<ShotFilter, number>;
    for (const item of items) {
      for (const key of SHOT_FILTERS) if (inShotFilter(item.entry, key)) result[key] += 1;
    }
    return result;
  }, [items]);
  const listed = items.filter((item) => inShotFilter(item.entry, filter));
  const shown = listed.filter((item) =>
    matchesQuery(words, searchText(shotWords(item.entry), item.entry.shot.description, shotLabel(item.entry.shot.id), item.scene.title)),
  );
  const selection = useSelection<string, ShotItem>({
    orderedKeys: shown.map((item) => item.key),
    knownKeys: isLoading ? undefined : items.map((item) => item.key),
    items: shown,
    keyOf: (item) => item.key,
  });
  const selected = useMemo(() => {
    const byKey = new Map(items.map((item) => [item.key, item]));
    return selection.keys.map((key) => byKey.get(key)).filter((item): item is ShotItem => item !== undefined);
  }, [items, selection.keys]);
  const bulk = useReviewBulk({
    actions: CLIPS_BULK,
    noun: ["shot", "shots"],
    selected,
    keyOf: (item) => item.key,
    labelOf: itemName,
    runContext: { projectId, queryClient },
    onPending: (key, doing) => actions.mark(key, doing),
  });

  // --- The review ------------------------------------------------------------------------------------
  const waiting = items.filter((item) => reviewable(item) && isOpen(clipState(item.entry)));
  const firstReview = waiting[0] ?? items.find(reviewable);
  const openInReview = (item: ShotItem) =>
    void navigate(`${reviewPath(projectId, "clips", item.key)}&filter=all`);
  // In the project's workspace a shot opens in the inspector at its takes (UX-020), and the
  // review stays one menu item away; the classic view has no inspector, so it opens the review.
  const shotOpener = useShotOpener();
  const openShot = (item: ShotItem) => shotOpener.open(item.scene.id, item.entry.shot.id, "takes");
  const reviewItem = (item: ShotItem) =>
    reviewable(item) ? (
      <Menu.Item leftSection={<Icons.openReview size={ICON_SIZE.inline} />} onClick={() => openInReview(item)}>
        Open in the review
      </Menu.Item>
    ) : null;

  // The scene named in the address is scrolled to once the storyboard is there.
  const sceneKnown = scene !== "" && entries.some((one) => one.id === scene);
  useEffect(() => {
    if (!sceneKnown) return;
    document.getElementById(sceneStripId(scene))?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [scene, sceneKnown]);

  // What the last presses reported, folded on the header's notes line.
  const notes: StepNote[] = [
    ...(maxRetries > 0
      ? [{ key: "retries", text: `A clip that fails a check is made again by itself, up to ${maxRetries} ${maxRetries === 1 ? "time" : "times"}.` }]
      : []),
    ...(rescored !== undefined
      ? [
          {
            key: "rescored",
            text: `Dialogue scored again: ${rescored.rescored} failed ${rescored.rescored === 1 ? "check was" : "checks were"} judged again from the words already heard, and ${rescored.still_failing} still ${rescored.still_failing === 1 ? "fails" : "fail"}.`,
          },
          ...Object.entries(rescored.now_passing_by_rule).map(([rule, count]) => ({
            key: `rescored/${rule}`,
            text: `${count} now pass${count === 1 ? "es" : ""} (${RULE_LABEL[rule] ?? rule}).`,
          })),
          ...rescored.selected.map((one) => ({
            key: `rescored/${one.scene_id}/${one.shot_id}`,
            text: `Now using take ${one.take_number} of ${shotLabel(one.shot_id).toLowerCase()} in ${one.scene_id}.`,
          })),
        ]
      : []),
    ...(pushReport !== undefined
      ? [
          {
            key: "push",
            text: `${stopPush.isSuccess ? "Push ended" : "Scene pushed to the front"}: ${pushReport.changed} ${pushReport.changed === 1 ? "clip" : "clips"} waiting on the server ${pushReport.changed === 1 ? "was" : "were"} moved${pushReport.already_running > 0 ? `, ${pushReport.already_running} had already started` : ""}${pushReport.not_reached > 0 ? `, ${pushReport.not_reached} could not be reached and keep their old place` : ""}. Clips not sent yet are sent in their new place.`,
          },
        ]
      : []),
    ...skipped.map((one) => ({
      tone: "warning" as const,
      key: `skipped/${one.scene_id}/${one.shot_id}`,
      text: `Not started: ${one.title}, ${one.shot_id}: ${one.reason}`,
    })),
  ];

  const generateButton = (
    <PaidButton
      cost={{ remoteJobs: allCount, remoteUnit: "clip" }}
      confirm={{
        title: `Generate ${allCount} ${allCount === 1 ? "clip" : "clips"}?`,
        body: `The video model makes a clip of each shot that has no good clip yet, on the remote server. Each clip takes minutes. Earlier takes stay.${retriesNote(maxRetries)}`,
        confirmLabel: "Generate",
      }}
      onConfirm={() => generateAll.mutate()}
      loading={generateAll.isPending}
      variant={allCount > 0 ? "filled" : "default"}
      disabled={isLoading || isError || projectBlocked || allCount === 0 || generateAll.isPending}
    >
      {noneMade ? "Generate all" : `Generate missing (${allCount})`}
    </PaidButton>
  );
  const reviewButton =
    firstReview !== undefined ? (
      <Tooltip label="Watch each shot's takes, compare them and choose with the keys" openDelay={400}>
        <Button
          component={Link}
          to={reviewPath(projectId, "clips", firstReview.key)}
          variant={allCount === 0 && waiting.length > 0 ? "filled" : "default"}
          leftSection={<Icons.openReview size={ICON_SIZE.button} />}
        >
          {waiting.length > 0 ? `Open review · ${waiting.length}` : "Open review"}
        </Button>
      </Tooltip>
    ) : null;

  const sceneBusy = (sceneId: string): string | null => {
    if (generateScene.isPending && generateScene.variables === sceneId) return "Starting its clips";
    if (pushScene.isPending && pushScene.variables === sceneId) return "Pushing";
    if (stopPush.isPending && pushedSceneId === sceneId) return "Ending the push";
    if (renderScene.isPending && renderScene.variables === sceneId) return "Starting the render";
    if (checkSilentSpeech.isPending && checkSilentSpeech.variables === sceneId) return "Starting the speech check";
    return null;
  };

  const showAllScenes = filter === "all" && words.length === 0;

  return (
    <div className={classes.strips}>
      <PanelHeader
        title="Shot generation"
        help={stepHelp("shot_generation")}
        updatedAt={dataUpdatedAt}
        blocked={data?.blocked_reason ?? null}
        notes={notes}
        primary={allCount > 0 || reviewButton === null ? generateButton : reviewButton}
        secondary={
          <>
            {allCount > 0 || reviewButton === null ? reviewButton : generateButton}
            {unchecked > 0 && (
              <Button
                variant="default"
                onClick={() => checkTakes.mutate()}
                loading={checkTakes.isPending || isJobActive(checkJob)}
                disabled={isLoading || isError}
                title="Checks the clips that have not been fully checked (technical check, and for dialogue the speech). It starts no clip generation."
              >
                Check takes ({unchecked})
              </Button>
            )}
          </>
        }
        more={
          rescorable > 0 || silentUnchecked > 0 || rescored !== undefined || pushReport !== undefined ? (
            <>
              {rescorable > 0 && (
                <Menu.Item
                  leftSection={<Icons.speech size={14} />}
                  disabled={isLoading || isError || rescoreDialogue.isPending}
                  onClick={() => rescoreDialogue.mutate()}
                >
                  Score dialogue again ({rescorable})
                  <Text size="xs" c="dimmed">
                    From the words already heard; transcribes nothing, starts no clip
                  </Text>
                </Menu.Item>
              )}
              {silentUnchecked > 0 && (
                <Menu.Item
                  leftSection={<CostIcon cost={{ remoteJobs: silentUnchecked, remoteUnit: "transcription" }} size={14} />}
                  disabled={isLoading || isError || checkSilentSpeech.isPending}
                  onClick={() =>
                    confirmThen(
                      {
                        title: "Check silent takes for speech?",
                        body: "Listens for speech in the silent clips in use that were made before the check existed. Each is a short transcription. It is a report: no clip is changed, unselected or made again.",
                        cost: { remoteJobs: silentUnchecked, remoteUnit: "transcription" },
                        confirmLabel: "Check",
                      },
                      () => checkSilentSpeech.mutate(null),
                    )
                  }
                >
                  Check silent takes for speech ({silentUnchecked})
                </Menu.Item>
              )}
              {(rescored !== undefined || pushReport !== undefined) && (
                <Menu.Item
                  leftSection={<Icons.close size={14} />}
                  onClick={() => {
                    rescoreDialogue.reset();
                    pushScene.reset();
                    stopPush.reset();
                  }}
                >
                  Clear the reports in the notes
                </Menu.Item>
              )}
            </>
          ) : undefined
        }
      />
      {checkJob?.status === "failed" && (
        <Alert color="red" title="The check of the clips failed">
          {checkJob.error ?? "The job failed."}
        </Alert>
      )}
      {isLoading && <SkeletonRows count={6} withLeading />}
      {isError && (
        <ErrorState size="sm" title="Could not load the shot clips" error={error} onRetry={refetch} retrying={isRefetching} />
      )}
      {data !== undefined && items.length === 0 && (
        <EmptyState
          title="No shots yet"
          description="The shots appear here once the scenes' shots are planned and their prompts are written."
        />
      )}
      {items.length > 0 && (
        <StepToolbar
          search={{
            value: query,
            onChange: setQuery,
            placeholder: "Search the shots' words",
            matched: shown.length,
            total: listed.length,
          }}
          filters={{
            label: "Filter the shots",
            value: filter,
            onChange: setFilter,
            hideEmpty: true,
            options: SHOT_FILTERS.map((key) => ({ value: key, label: FILTER_LABEL[key], count: counts[key] })),
          }}
          view={{ value: view, onChange: setView }}
          select={<SelectAllHeader selection={selection} noun="shots" disabled={shown.length === 0} />}
        />
      )}
      {items.length > 0 && shown.length === 0 && (
        <Text size="sm" c="dimmed">
          {query.trim() !== "" ? `Nothing matches “${query.trim()}”.` : "No shot is in this filter."}
        </Text>
      )}
      {entries.map((one) => {
        const sceneItems = items.filter((item) => item.scene.id === one.id);
        const sceneShown = shown.filter((item) => item.scene.id === one.id);
        if (sceneShown.length === 0 && !showAllScenes && one.id !== scene) return null;
        return (
          <SceneStrip
            key={one.id}
            projectId={projectId}
            scene={one}
            sceneItems={sceneItems}
            actions={actions}
            sceneRender={sceneRenderOf.get(one.id)}
            pushed={one.id === pushedSceneId}
            busy={sceneBusy(one.id)}
            highlighted={one.id === scene}
            onGenerateMissing={() =>
              confirmThen(
                {
                  title: `Generate the clips of scene ${one.index}?`,
                  body: `The video model makes a clip of each shot of “${one.title}” that has no good clip yet, on the remote server, and the scene moves to the front of the queue. Earlier takes stay.${retriesNote(maxRetries)}`,
                  cost: { remoteJobs: one.summary.todo, remoteUnit: "clip" },
                  confirmLabel: "Generate",
                },
                () => generateScene.mutate(one.id),
              )
            }
            onPush={() => {
              stopPush.reset();
              pushScene.mutate(one.id);
            }}
            onStopPush={() => {
              pushScene.reset();
              stopPush.mutate();
            }}
            onRender={() => renderScene.mutate(one.id)}
            onCheckSilent={(count) =>
              confirmThen(
                {
                  title: `Check the silent takes of scene ${one.index} for speech?`,
                  body: "Listens for speech in this scene's silent clips made before the check existed. It is a report: no clip is changed or made again.",
                  cost: { remoteJobs: count, remoteUnit: "transcription" },
                  confirmLabel: "Check",
                },
                () => checkSilentSpeech.mutate(one.id),
              )
            }
          >
            {sceneItems.length === 0 ? (
              <Text size="sm" c="dimmed">
                No shots are planned for this scene yet.
              </Text>
            ) : sceneShown.length === 0 ? (
              <Text size="sm" c="dimmed">
                No shot of this scene is in this filter.
              </Text>
            ) : view === "grid" ? (
              <div className={classes.grid}>
                {sceneShown.map((item) => (
                  <ShotCard
                    key={item.key}
                    item={item}
                    actions={actions}
                    selection={selection}
                    words={words}
                    {...(shotOpener.inWorkspace
                      ? {
                          onOpen: openShot,
                          openHint: "Open the shot",
                          openIcon: Icons.open,
                          menuExtra: reviewItem(item),
                          highlighted: shotOpener.isOpen(item.scene.id, item.entry.shot.id),
                        }
                      : { onOpen: reviewable(item) ? openInReview : undefined, openHint: "Open in the review" })}
                  />
                ))}
              </div>
            ) : (
              <div className={classes.list}>
                {sceneShown.map((item) => (
                  <ShotListRow
                    key={item.key}
                    projectId={projectId}
                    item={item}
                    actions={actions}
                    selection={selection}
                    words={words}
                    {...(shotOpener.inWorkspace
                      ? {
                          onOpen: openShot,
                          openHint: "Open the shot",
                          openIcon: Icons.open,
                          menuExtra: reviewItem(item),
                          highlighted: shotOpener.isOpen(item.scene.id, item.entry.shot.id),
                        }
                      : { onOpen: openInReview, openHint: "Open in the review" })}
                  />
                ))}
              </div>
            )}
          </SceneStrip>
        );
      })}
      <BulkActionBar selection={selection} actions={bulk.actions} />
      {bulk.dialog}
    </div>
  );
}
