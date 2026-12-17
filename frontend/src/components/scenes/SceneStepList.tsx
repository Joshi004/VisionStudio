import { useMemo, useRef, useState, type ReactNode } from "react";
import { Menu } from "@mantine/core";

import { isJobActive } from "../../api/polling";
import { CostIcon } from "../../ui/CostLine";
import { EmptyState } from "../../ui/EmptyState";
import { EntityList, EntityRow } from "../../ui/EntityRow";
import { Icons, ICON_SIZE } from "../../ui/icons";
import { BulkActionBar, SelectAllHeader } from "../../ui/selection";
import { toStatus } from "../../ui/status";
import { StepToolbar } from "../../ui/step";
import { useUrlParam } from "../../ui/useUrlState";
import { byId, useEntityList } from "../entities/useEntityList";
import { matchScene, SCENE_PARAM, usePointedRow } from "./sceneList";
import { useSceneOpener } from "./sceneOpener";
import type { SceneTab } from "./sceneStages";
import { SceneWorkspace } from "./SceneWorkspace";
import { canStart, isMade, ONE_COST, STAGE, type StageEntry, type StageRunner } from "./stageActions";

type SceneStepListProps<E extends StageEntry> = {
  projectId: number;
  entries: readonly E[];
  runner: StageRunner;
  /** The workspace tab a row opens at. */
  tab: SceneTab;
  /** Nothing can be made yet: the step's header says why, once. */
  projectBlocked: boolean;
  /** One line under a row: who and where, how many events. */
  summary?: (entry: E) => ReactNode;
};

/**
 * One per-scene step as a list of scenes (UX-026): each row says the scene's status, version, why
 * it is out of date or failed, and a line of what it holds, with its one action behind ⋯. A row
 * opens the scene workspace at this step's tab; selected scenes can be made again in one go.
 * `?scene=` scrolls to and marks a scene.
 */
export function SceneStepList<E extends StageEntry>({ projectId, entries, runner, tab, projectBlocked, summary }: SceneStepListProps<E>) {
  const opener = useSceneOpener();
  const [pointed] = useUrlParam("scene", SCENE_PARAM);
  const [search, setSearch] = useState("");
  const shown = useMemo(() => entries.filter((entry) => matchScene(entry, search)), [entries, search]);
  const listRef = useRef<HTMLDivElement>(null);
  const list = useEntityList(listRef, shown, byId, (key) => opener.open(key, tab));
  const pointedRef = usePointedRow(pointed, shown.length > 0);
  const spec = STAGE[runner.stage];

  const startable = list.selected.filter(canStart);
  const anyMade = startable.some((entry) => isMade(runner.stage, entry));

  if (entries.length === 0) {
    return null;
  }
  return (
    <>
      <StepToolbar
        search={{ value: search, onChange: setSearch, placeholder: "Search the scenes", matched: shown.length, total: entries.length }}
        select={shown.length > 1 ? <SelectAllHeader selection={list.selection} noun="scenes" /> : undefined}
      />
      {shown.length === 0 && <EmptyState size="sm" title="No scene matches" description="Clear the search to see every scene." />}
      {shown.length > 0 && (
        <EntityList ref={listRef} aria-label="Scenes">
          {shown.map((entry) => {
            const active = isJobActive(entry.job);
            const made = isMade(runner.stage, entry);
            return (
              <EntityRow
                key={entry.id}
                ref={entry.id === pointed ? pointedRef : undefined}
                noPicture
                title={entry.title}
                subtitle={`Scene ${entry.index}`}
                status={toStatus(entry.status)}
                version={entry.version?.version ?? null}
                versionHint={entry.version?.source === "manual" ? "Written by you" : "Written by the model"}
                description={entry.description}
                progress={active ? `Writing ${spec.of} this scene…` : null}
                note={!projectBlocked && !active && !entry.can_run ? entry.blocked_reason : null}
                reasons={entry.reasons}
                failure={entry.job?.status === "failed" ? { title: "The last try failed", message: entry.job.error ?? "The job failed." } : null}
                more={
                  <>
                    <Menu.Item leftSection={<Icons.open size={ICON_SIZE.button} />} onClick={() => opener.open(entry.id, tab)}>
                      Open the scene
                    </Menu.Item>
                    <Menu.Item
                      leftSection={<Icons.generate size={ICON_SIZE.button} />}
                      rightSection={<CostIcon cost={ONE_COST} size={12} />}
                      disabled={!canStart(entry) || runner.starting(entry.id)}
                      onClick={() => void runner.ask(entry)}
                    >
                      {made ? `Regenerate ${spec.of} it…` : `Generate ${spec.of} it…`}
                    </Menu.Item>
                  </>
                }
                selection={{ selection: list.selection, itemKey: entry.id, label: `Scene ${entry.index}: ${entry.title}` }}
                onOpen={() => opener.open(entry.id, tab)}
                active={opener.isActive(entry.id) || entry.id === pointed}
                focused={list.keyboard.focusedKey === entry.id}
              >
                {summary?.(entry)}
                {opener.inline?.id === entry.id && (
                  <SceneWorkspace projectId={projectId} sceneId={entry.id} tab={opener.inline.tab} onTab={opener.setInlineTab} withTabs />
                )}
              </EntityRow>
            );
          })}
        </EntityList>
      )}
      <BulkActionBar
        selection={list.selection}
        actions={[
          {
            id: "generate",
            label: anyMade ? "Regenerate" : "Generate",
            icon: anyMade ? Icons.regenerate : Icons.generate,
            applies: startable.length,
            skipReason: "cannot run yet or are being made",
            noneReason: "None of the selected scenes can be made now.",
            cost: { paidCalls: startable.length },
            onRun: () => void runner.askMany(startable),
          },
        ]}
      />
    </>
  );
}
