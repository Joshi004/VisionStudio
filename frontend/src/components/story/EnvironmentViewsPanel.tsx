import { useRef } from "react";
import { Stack } from "@mantine/core";

import { isJobActive } from "../../api/polling";
import {
  usePlanAllEnvironmentViews,
  useEnvironmentViews,
  type EnvironmentViewsEntry,
} from "../../api/environmentViews";
import { stepHelp } from "../../help";
import { EntityList, EntityRow } from "../../ui/EntityRow";
import { ErrorState } from "../../ui/ErrorState";
import { Icons } from "../../ui/icons";
import { PaidButton } from "../../ui/PaidButton";
import { BulkActionBar, SelectAllHeader } from "../../ui/selection";
import { SkeletonCards } from "../../ui/Skeletons";
import { PanelHeader, StepToolbar } from "../../ui/step";
import { StatusBadge } from "../../ui/StatusBadge";
import { toStatus } from "../../ui/status";
import { EnvironmentCard } from "../entities/EnvironmentCard";
import {
  PLAN_COST,
  useEnvironmentActions,
  viewCost,
  viewsToDraw,
  type EnvironmentActions,
} from "../entities/environmentActions";
import { useEntityOpener } from "../entities/entityOpener";
import { StartButton } from "../entities/parts";
import { viewGallery } from "../entities/pictures";
import { ViewTiles } from "../entities/ViewTiles";
import { byId, useEntityList } from "../entities/useEntityList";

type EnvironmentViewsPanelProps = {
  projectId: number;
};

type RowProps = {
  projectId: number;
  entry: EnvironmentViewsEntry;
  actions: EnvironmentActions;
  list: ReturnType<typeof useEntityList<EnvironmentViewsEntry>>;
  opener: ReturnType<typeof useEntityOpener>;
};

function ViewsRow({ projectId, entry, actions, list, opener }: RowProps) {
  const planning = isJobActive(entry.job);
  const planned = entry.status !== "not_planned";
  const toDraw = viewsToDraw(entry).length;
  const drawn = entry.views.filter((view) => view.image !== null).length;
  const pictures = toStatus(entry.pictures_status);
  return (
    <EntityRow
      title={entry.name}
      subtitle={entry.id}
      shape="landscape"
      picture={
        entry.master
          ? { src: entry.master.url, alt: `${entry.name}, reference picture`, gallery: viewGallery(entry.name, entry.views, entry.master), galleryIndex: 0 }
          : null
      }
      placeholderIcon={Icons.environments}
      status={planning ? "running" : toStatus(entry.status)}
      statusLabel={planned && !planning ? (entry.status === "out_of_date" ? undefined : "Planned") : undefined}
      version={entry.version?.version ?? null}
      versionHint="The version of the view plan"
      badges={
        planned && (
          <StatusBadge
            status={pictures}
            label={entry.views.length === 0 ? "No other views needed" : `${drawn} of ${entry.views.length} drawn`}
          />
        )
      }
      description={entry.scenes.length > 0 ? `Seen in ${entry.scenes.length} ${entry.scenes.length === 1 ? "scene" : "scenes"}: ${entry.scenes.join(", ")}` : null}
      progress={planning ? "Planning the views…" : null}
      note={!planning && !planned ? entry.plan_blocked_reason : null}
      reasons={entry.reasons}
      failure={entry.job?.status === "failed" ? { title: "The last planning failed", message: entry.job.error ?? "The job failed." } : null}
      actions={
        <>
          <StartButton cost={PLAN_COST} variant="default" loading={planning || actions.planning(entry.id)} disabled={!entry.can_plan} onClick={() => actions.planViews(entry)}>
            {planned ? "Regenerate the plan" : "Generate the plan"}
          </StartButton>
          {planned && toDraw > 0 && (
            <StartButton cost={viewCost(toDraw)} loading={actions.drawing(entry.id)} disabled={!entry.can_make_pictures} onClick={() => actions.drawViews(entry)}>
              Generate pictures ({toDraw})
            </StartButton>
          )}
        </>
      }
      selection={{ selection: list.selection, itemKey: entry.id, label: entry.name }}
      onOpen={() => opener.open(entry.id, "views")}
      active={opener.isActive(entry.id)}
      focused={list.keyboard.focusedKey === entry.id}
    >
      {entry.views.length > 0 && (
        <ViewTiles placeName={entry.name} views={entry.views} master={entry.master} onRemake={actions.remakeView} remaking={actions.remaking} />
      )}
      {opener.inline === entry.id && <EnvironmentCard projectId={projectId} id={entry.id} tab="views" />}
    </EntityRow>
  );
}

/**
 * The Environment Views stage, as the views' view of the places (UX-025): once every scene is
 * staged, one model call per place plans which views of it the scenes need, and each view is
 * drawn by editing the place's reference picture, so two characters in one room are not put in
 * front of the same wall. Each row shows the views whole, opening the Lightbox; a row opens the
 * place's card on its Views tab, with the plan's coverage per scene.
 */
export function EnvironmentViewsPanel({ projectId }: EnvironmentViewsPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useEnvironmentViews(projectId);
  const planAll = usePlanAllEnvironmentViews(projectId);
  const actions = useEnvironmentActions(projectId);
  const opener = useEntityOpener("environment");
  const entries = data?.entries ?? [];
  const listRef = useRef<HTMLDivElement>(null);
  const list = useEntityList(listRef, entries, byId, (key) => opener.open(key, "views"));

  const blocked = (data?.blocked_reason ?? null) !== null && entries.length === 0;
  const allCount = entries.filter((entry) => entry.can_plan && entry.status !== "planned").length;
  const skipped = planAll.data?.skipped ?? [];
  const anyPlanned = entries.some((entry) => entry.status !== "not_planned");
  const toPlan = list.selected.filter((entry) => entry.can_plan && !isJobActive(entry.job));
  const toDraw = list.selected.filter((entry) => entry.can_make_pictures && viewsToDraw(entry).length > 0);

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Environment views"
        help={stepHelp("environment_views")}
        updatedAt={dataUpdatedAt}
        blocked={data?.blocked_reason ?? null}
        notes={skipped.map((item) => ({
          key: String(item.id),
          tone: "warning" as const,
          text: `Not started: ${item.name}. ${item.reason}`,
        }))}
        primary={
          <PaidButton
            cost={{ paidCalls: allCount }}
            confirm={{
              title: anyPlanned ? `Generate the ${allCount} missing view plans?` : "Generate the view plans of all the places?",
              body: "The model plans which views each place needs, for every place whose plan is missing or out of date. Pictures are made separately.",
              confirmLabel: anyPlanned ? "Generate missing" : "Generate all",
            }}
            onConfirm={() => planAll.mutate()}
            loading={planAll.isPending}
            disabled={isLoading || isError || planAll.isPending || blocked || allCount === 0}
          >
            {anyPlanned ? `Generate missing (${allCount})` : `Generate all (${allCount})`}
          </PaidButton>
        }
      />
      {isLoading && <SkeletonCards count={2} cols={1} lines={2} />}
      {isError && <ErrorState size="sm" title="Could not load the environment views" error={error} onRetry={refetch} retrying={isRefetching} />}
      {entries.length > 1 && <StepToolbar select={<SelectAllHeader selection={list.selection} noun="places" />} />}
      {entries.length > 0 && (
        <EntityList ref={listRef} aria-label="Places">
          {entries.map((entry) => (
            <ViewsRow key={entry.id} projectId={projectId} entry={entry} actions={actions} list={list} opener={opener} />
          ))}
        </EntityList>
      )}
      <BulkActionBar
        selection={list.selection}
        actions={[
          {
            id: "draw",
            label: "Generate missing pictures",
            icon: Icons.generate,
            applies: toDraw.length,
            skipReason: "have no view without a picture, or cannot be drawn now",
            noneReason: "None of the selected places has a planned view without a picture.",
            cost: viewCost(toDraw.reduce((sum, entry) => sum + viewsToDraw(entry).length, 0)),
            onRun: () => void actions.drawViewsMany(toDraw),
          },
          {
            id: "plan",
            label: "Plan the views",
            icon: Icons.regenerate,
            applies: toPlan.length,
            skipReason: "cannot be planned now",
            noneReason: "None of the selected places can be planned now: their scenes are not staged yet, or a plan is being made.",
            cost: { paidCalls: toPlan.length },
            onRun: () => void actions.planViewsMany(toPlan),
          },
        ]}
      />
    </Stack>
  );
}
