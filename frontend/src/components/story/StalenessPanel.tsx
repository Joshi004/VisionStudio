import { useState } from "react";
import { Alert, Badge, Button, Checkbox, Loader, Stack, Text, Tooltip } from "@mantine/core";
import { Link } from "react-router";

import { usePipelineBoard } from "../../api/pipelineBoard";
import { useProjectOverview } from "../../api/projectOverview";
import { useSceneRenders } from "../../api/sceneRenders";
import { useAcceptAsIs, useStaleness } from "../../api/staleness";
import { stepHelp } from "../../help";
import { confirmAction } from "../../ui/confirmAction";
import { EmptyState } from "../../ui/EmptyState";
import { ErrorState } from "../../ui/ErrorState";
import { ICON_SIZE, Icons } from "../../ui/icons";
import {
  BulkActionBar,
  SelectAllHeader,
  SelectionCheckbox,
  runBulk,
  selectableRowProps,
  useSelection,
  type BulkAction,
  type SelectionOf,
} from "../../ui/selection";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader } from "../../ui/step";
import { stepPath } from "../board/boardSteps";
import { buildOutOfDate, type OutOfDateItem } from "../run/outOfDateModel";
import { RunDrawerScope } from "../run/RunDrawerProvider";
import { useRunDrawer } from "../run/runDrawer";
import classes from "../run/run.module.css";

type StalenessPanelProps = {
  projectId: number;
};

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** The step's page at the item's scene, where what changed is shown in full. */
function itemPath(projectId: number, item: OutOfDateItem): string {
  return `${stepPath(projectId, item.step)}${item.sceneId !== null ? `?scene=${encodeURIComponent(item.sceneId)}` : ""}`;
}

/**
 * **Out of date** (UI/UX revamp UX-016): everything made from inputs that changed since, grouped
 * by step, each with what changed, a link to its step and its own state while something is done
 * to it. A selection can be accepted as it is (asked first: it cannot be undone) or regenerated
 * (the start drawer opens with only what is out of date in their scenes).
 */
export function StalenessPanel({ projectId }: StalenessPanelProps) {
  return (
    <RunDrawerScope projectId={projectId}>
      <OutOfDatePanel projectId={projectId} />
    </RunDrawerScope>
  );
}

function OutOfDatePanel({ projectId }: StalenessPanelProps) {
  const staleness = useStaleness(projectId);
  const board = usePipelineBoard(projectId);
  const boardSteps = board.data?.steps;
  const needsRenders = boardSteps?.some((step) => step.key === "scene_render" && step.status === "out_of_date") ?? false;
  const sceneRenders = useSceneRenders(needsRenders ? projectId : Number.NaN);
  const overview = useProjectOverview(projectId, board.data?.revision);
  const accept = useAcceptAsIs(projectId, { feedback: "inline" });
  const drawer = useRunDrawer();
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());

  const groups = buildOutOfDate(staleness.data, boardSteps, sceneRenders.data, overview.data?.scenes);
  const items = groups.flatMap((group) => group.items);
  const selection = useSelection<string, OutOfDateItem>({
    orderedKeys: items.map((item) => item.key),
    knownKeys: items.map((item) => item.key),
    items,
    keyOf: (item) => item.key,
  });
  const selected = items.filter((item) => selection.has(item.key));
  const acceptable = selected.filter((item) => item.accept !== null && !pending.has(item.key));
  const runGoing = board.data !== undefined && board.data.mode.startsWith("pipeline_");

  function markPending(keys: readonly string[], on: boolean) {
    setPending((current) => {
      const next = new Set(current);
      keys.forEach((key) => (on ? next.add(key) : next.delete(key)));
      return next;
    });
  }

  async function acceptItems(targets: readonly OutOfDateItem[]) {
    const count = targets.length;
    const confirmed = await confirmAction({
      title: count === 1 ? `Accept ${targets[0].title} as it is?` : `Accept ${plural(count, "item")} as they are?`,
      body: `${count === 1 ? "It keeps its content and is" : "Each keeps its content and is"} recorded as made from what is current now. Nothing is regenerated and no model is called, and what was made from ${count === 1 ? "it" : "them"} stays as it is. This cannot be undone.`,
      confirmLabel: count === 1 ? "Accept as is" : `Accept ${count}`,
    });
    if (!confirmed) {
      return;
    }
    markPending(
      targets.map((item) => item.key),
      true,
    );
    // One at a time and in the list's order: a step that needs an earlier one is refused until
    // that one is current.
    await runBulk({
      verb: { label: "Accept", doing: "Accepting", done: "accepted as they are" },
      noun: ["item", "items"],
      items: targets,
      keyOf: (item) => item.key,
      labelOf: (item) => item.title,
      concurrency: 1,
      run: (item) =>
        item.accept === null
          ? Promise.reject(new Error("This item cannot be accepted as it is."))
          : accept.mutateAsync({ stage: item.accept, sceneId: item.sceneId, shotId: item.shotId }),
      onSettled: (outcomes) => {
        markPending(
          targets.map((item) => item.key),
          false,
        );
        selection.remove(outcomes.filter((outcome) => outcome.status === "done").map((outcome) => outcome.item.key));
      },
    });
  }

  function regenerate(targets: readonly OutOfDateItem[]) {
    const scenes = [...new Set(targets.map((item) => item.sceneId))];
    if (scenes.every((scene): scene is string => scene !== null)) {
      drawer.open("scenes", { scenes, onlyOutOfDate: true });
    } else {
      drawer.open("out_of_date");
    }
  }

  const bulkActions: BulkAction[] = [
    {
      id: "accept",
      label: "Accept as is…",
      icon: Icons.accept,
      applies: acceptable.length,
      skipReason: "cannot be accepted as they are",
      noneReason: "None of the selected items can be accepted as it is: regenerate them instead.",
      onRun: () => void acceptItems(acceptable),
    },
    {
      id: "regenerate",
      label: `Regenerate selected (${selected.length})…`,
      icon: Icons.regenerate,
      cost: { paidJobs: 1, remoteJobs: 1 },
      disabledReason: runGoing ? "A run is going on. Wait for it to end, or stop it." : null,
      onRun: () => regenerate(selected),
    },
  ];

  const count = items.length;
  // The list waits for every source, so groups do not appear one after another.
  const loading =
    staleness.isLoading || board.isLoading || overview.isLoading || (needsRenders && sceneRenders.isLoading);
  const ready = staleness.data !== undefined && !loading;

  return (
    <Stack gap="md">
      <PanelHeader
        title="Out of date"
        help={stepHelp("out_of_date")}
        updatedAt={staleness.dataUpdatedAt}
        primary={
          <Button
            onClick={() => drawer.open("out_of_date")}
            disabled={ready && count === 0}
            leftSection={<Icons.run size={ICON_SIZE.button} />}
          >
            Run only what is out of date
          </Button>
        }
      />
      {loading && <SkeletonRows count={6} />}
      {staleness.isError && (
        <ErrorState
          size="sm"
          title="Could not load what is out of date"
          error={staleness.error}
          onRetry={staleness.refetch}
          retrying={staleness.isRefetching}
        />
      )}
      {ready && count === 0 && (
        <EmptyState
          icon={Icons.done}
          title="Everything is up to date"
          description="Nothing was made from inputs that changed since."
        />
      )}
      {ready && runGoing && count > 0 && (
        <Alert color="gray" variant="light" icon={<Icons.running size={ICON_SIZE.button} />}>
          A run is going on: items leave this list as they are made again.
        </Alert>
      )}
      {ready && count > 0 && (
        <section className={classes.card} aria-label="Out of date">
          <div className={classes.cardHead}>
            <SelectAllHeader selection={selection} noun="items" />
            <Text size="sm" c="dimmed">
              {plural(count, "item")} in {plural(groups.length, "step")}
            </Text>
          </div>
          {groups.map((group) => {
            const keys = group.items.map((item) => item.key);
            const ticked = keys.filter((key) => selection.has(key)).length;
            return (
              <div key={group.step} className={classes.group}>
                <div className={classes.groupHead}>
                  <Checkbox
                    size="sm"
                    aria-label={`Select every item of ${group.label}`}
                    checked={ticked === keys.length}
                    indeterminate={ticked > 0 && ticked < keys.length}
                    onChange={() => (ticked === keys.length ? selection.remove(keys) : selection.add(keys, group.items))}
                  />
                  <span className={classes.groupName}>{group.label}</span>
                  <Badge size="sm" variant="light" color="yellow">
                    {group.items.length}
                  </Badge>
                  <Button
                    component={Link}
                    to={stepPath(projectId, group.step)}
                    size="compact-sm"
                    variant="subtle"
                    ml="auto"
                    rightSection={<Icons.arrowRight size={ICON_SIZE.inline} />}
                  >
                    Open the step
                  </Button>
                </div>
                {group.items.map((item) => (
                  <OutOfDateRow
                    key={item.key}
                    projectId={projectId}
                    item={item}
                    selection={selection}
                    pending={pending.has(item.key)}
                    onAccept={() => void acceptItems([item])}
                  />
                ))}
              </div>
            );
          })}
        </section>
      )}
      <BulkActionBar selection={selection} actions={bulkActions} />
    </Stack>
  );
}

type RowProps = {
  projectId: number;
  item: OutOfDateItem;
  selection: SelectionOf<string>;
  pending: boolean;
  onAccept: () => void;
};

function OutOfDateRow({ projectId, item, selection, pending, onAccept }: RowProps) {
  const [showAll, setShowAll] = useState(false);
  const reasons = showAll ? item.reasons : item.reasons.slice(0, 2);
  return (
    <div {...selectableRowProps(selection, item.key, { className: classes.item })}>
      <SelectionCheckbox selection={selection} itemKey={item.key} label={item.title} />
      <div className={classes.itemText}>
        <span className={classes.itemTitle}>
          {item.title}
          {item.detail !== null && (
            <Text span size="xs" c="dimmed">
              {" "}
              · {item.detail}
            </Text>
          )}
        </span>
        {reasons.map((reason, index) => (
          <span key={index} className={classes.itemReason}>
            {reason}
          </span>
        ))}
        {item.reasons.length > 2 && (
          <Button
            variant="subtle"
            size="compact-xs"
            px={0}
            style={{ alignSelf: "flex-start" }}
            onClick={() => setShowAll((value) => !value)}
          >
            {showAll ? "Show fewer reasons" : `and ${plural(item.reasons.length - 2, "more reason")}`}
          </Button>
        )}
      </div>
      <div className={classes.itemActions}>
        {pending ? (
          <Text size="xs" c="dimmed" component="span" style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
            <Loader size={12} /> Accepting…
          </Text>
        ) : (
          item.accept !== null && (
            <Tooltip label="Keep it as it is, recorded as made from what is current now">
              <Button size="compact-sm" variant="default" onClick={onAccept}>
                Accept as is…
              </Button>
            </Tooltip>
          )
        )}
        <Tooltip label={`Open ${item.stepLabel}${item.sceneId !== null ? " at this scene" : ""}`}>
          <Button
            component={Link}
            to={itemPath(projectId, item)}
            size="compact-sm"
            variant="subtle"
            aria-label={`Open ${item.title} in ${item.stepLabel}`}
          >
            Open
          </Button>
        </Tooltip>
      </div>
    </div>
  );
}
