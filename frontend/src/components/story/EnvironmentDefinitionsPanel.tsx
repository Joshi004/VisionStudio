import { useRef } from "react";
import { Menu, Stack } from "@mantine/core";

import {
  entryIsBusy,
  useDefineAllEnvironments,
  useEnvironmentDefinitions,
  type EnvironmentDefinitionEntry,
} from "../../api/environmentDefinitions";
import { stepHelp } from "../../help";
import { CostIcon } from "../../ui/CostLine";
import { EntityList, EntityRow } from "../../ui/EntityRow";
import { ErrorState } from "../../ui/ErrorState";
import { Icons, ICON_SIZE } from "../../ui/icons";
import { PaidButton } from "../../ui/PaidButton";
import { BulkActionBar, SelectAllHeader } from "../../ui/selection";
import { SkeletonCards } from "../../ui/Skeletons";
import { PanelHeader, StepToolbar } from "../../ui/step";
import { StatusBadge } from "../../ui/StatusBadge";
import { statusLabel, toStatus } from "../../ui/status";
import { EnvironmentCard } from "../entities/EnvironmentCard";
import {
  defineEnvironmentCost,
  environmentName,
  isEnvironmentDefined,
  PICTURE_COST,
  useEnvironmentActions,
  type EnvironmentActions,
} from "../entities/environmentActions";
import { useEntityOpener } from "../entities/entityOpener";
import { FromLibraryBadge, StartButton } from "../entities/parts";
import { viewGallery } from "../entities/pictures";
import { byId, useEntityList } from "../entities/useEntityList";

type EnvironmentDefinitionsPanelProps = {
  projectId: number;
};

/** Where the reference picture is, in words, while it is made. */
function pictureProgress(entry: EnvironmentDefinitionEntry): string | null {
  if (entry.job && (entry.job.status === "queued" || entry.job.status === "running")) {
    return "Writing the definition…";
  }
  if (entry.picture.status !== "in_progress") {
    return null;
  }
  return entry.picture.stage === "writing_prompt" ? "Writing the picture prompt…" : "Drawing the picture. This takes a few minutes.";
}

type RowProps = {
  projectId: number;
  entry: EnvironmentDefinitionEntry;
  projectBlocked: boolean;
  actions: EnvironmentActions;
  list: ReturnType<typeof useEntityList<EnvironmentDefinitionEntry>>;
  opener: ReturnType<typeof useEntityOpener>;
};

function DefinitionRow({ projectId, entry, projectBlocked, actions, list, opener }: RowProps) {
  const name = environmentName(entry);
  const busy = entryIsBusy(entry);
  const picture = entry.picture;
  const image = picture.image;
  const defined = isEnvironmentDefined(entry);
  const reason = projectBlocked || busy ? null : entry.blocked_reason;
  const pictureStatus = toStatus(picture.status);
  const failure =
    entry.job?.status === "failed"
      ? { title: "The last definition failed", message: entry.job.error ?? "The job failed." }
      : picture.status === "failed"
        ? { title: "The picture could not be made", message: picture.error ?? "No reason was given." }
        : null;

  return (
    <EntityRow
      title={name}
      subtitle={entry.id}
      shape="landscape"
      picture={image ? { src: image.url, alt: `${name}, reference picture`, gallery: viewGallery(name, [], image), galleryIndex: 0 } : null}
      placeholderIcon={Icons.environments}
      status={busy ? "running" : toStatus(entry.status)}
      statusDetail={entry.status === "unlinked" ? "Link it to a library environment first." : undefined}
      version={entry.pinned_version}
      badges={
        <>
          {defined && picture.status !== "unavailable" && picture.status !== "ready" && (
            <StatusBadge status={pictureStatus} label={`Picture: ${statusLabel(pictureStatus).toLowerCase()}`} />
          )}
          {entry.needs_confirmation && <FromLibraryBadge what="generating its definition" />}
        </>
      }
      description={entry.description}
      progress={pictureProgress(entry)}
      note={reason ?? (!picture.can_run && picture.blocked_reason && picture.status === "failed" ? picture.blocked_reason : null)}
      reasons={entry.reasons}
      failure={failure}
      actions={
        <StartButton
          cost={defineEnvironmentCost(1)}
          loading={busy || actions.defining(entry.id)}
          disabled={!entry.can_run}
          onClick={() => actions.define(entry)}
        >
          {defined ? "Regenerate" : "Generate"}
        </StartButton>
      }
      more={
        defined && picture.status !== "unavailable" ? (
          picture.status === "ready" ? (
            <Menu.Item
              leftSection={<Icons.regenerate size={ICON_SIZE.button} />}
              rightSection={<CostIcon cost={PICTURE_COST} size={12} />}
              disabled={entry.status !== "defined"}
              onClick={() => actions.replacePicture(entry)}
            >
              Replace picture…
            </Menu.Item>
          ) : (
            <Menu.Item
              leftSection={<Icons.retry size={ICON_SIZE.button} />}
              rightSection={<CostIcon cost={PICTURE_COST} size={12} />}
              disabled={!picture.can_run || picture.status === "in_progress"}
              onClick={() => actions.retryPicture(entry)}
            >
              {picture.status === "failed" ? "Retry the picture…" : "Generate the picture…"}
            </Menu.Item>
          )
        ) : undefined
      }
      selection={{ selection: list.selection, itemKey: entry.id, label: name }}
      onOpen={() => opener.open(entry.id, "definition")}
      active={opener.isActive(entry.id)}
      focused={list.keyboard.focusedKey === entry.id}
    >
      {opener.inline === entry.id && <EnvironmentCard projectId={projectId} id={entry.id} tab="definition" />}
    </EntityRow>
  );
}

/**
 * The Environment Definition stage, as the definitions' view of the places (UX-025): one row per
 * place with its reference picture (whole, opening the Lightbox), status, the version the
 * project uses and its last failure. One model call per linked place writes its architecture,
 * layout, look, landmarks, mood and continuity rules, saved onto its library environment as a new
 * version that the project pins; its reference picture is then drawn by itself. A row opens the
 * place's card on its Definition tab.
 */
export function EnvironmentDefinitionsPanel({ projectId }: EnvironmentDefinitionsPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useEnvironmentDefinitions(projectId);
  const defineAll = useDefineAllEnvironments(projectId);
  const actions = useEnvironmentActions(projectId);
  const opener = useEntityOpener("environment");
  const entries = data?.entries ?? [];
  const listRef = useRef<HTMLDivElement>(null);
  const list = useEntityList(listRef, entries, byId, (key) => opener.open(key, "definition"));

  const projectBlocked = (data?.blocked_reason ?? null) !== null;
  const allCount = entries.filter((entry) => entry.can_run && !entry.needs_confirmation && entry.status !== "defined").length;
  const skipped = defineAll.data?.skipped ?? [];
  const anyDefined = entries.some(isEnvironmentDefined);
  const bulkable = list.selected.filter((entry) => entry.can_run && !entry.needs_confirmation && !entryIsBusy(entry));
  const failedPictures = list.selected.filter((entry) => entry.picture.status === "failed" && entry.picture.can_run);

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Environment definitions"
        help={stepHelp("environment_definitions")}
        updatedAt={dataUpdatedAt}
        blocked={
          data?.blocked_reason ??
          (data && data.discovery_version === null
            ? "Find the environments, link them to the Environment library and find the scenes first."
            : null)
        }
        notes={skipped.map((item) => ({
          key: item.discovery_id,
          tone: "warning" as const,
          text: `Not started: ${item.name}. ${item.reason}`,
        }))}
        primary={
          <PaidButton
            cost={defineEnvironmentCost(allCount)}
            confirm={{
              title: anyDefined ? `Generate the ${allCount} missing environment definitions?` : "Generate all the environment definitions?",
              body: "The model writes each environment made for this project that is not defined yet or is out of date, then its reference picture is made. Environments chosen from the library are generated one at a time. Earlier versions stay.",
              confirmLabel: anyDefined ? "Generate missing" : "Generate all",
            }}
            onConfirm={() => defineAll.mutate()}
            loading={defineAll.isPending}
            disabled={isLoading || isError || defineAll.isPending || projectBlocked || allCount === 0}
          >
            {anyDefined ? `Generate missing (${allCount})` : `Generate all (${allCount})`}
          </PaidButton>
        }
      />
      {isLoading && <SkeletonCards count={3} cols={1} lines={2} />}
      {isError && <ErrorState size="sm" title="Could not load the definitions" error={error} onRetry={refetch} retrying={isRefetching} />}
      {entries.length > 1 && <StepToolbar select={<SelectAllHeader selection={list.selection} noun="environments" />} />}
      {entries.length > 0 && (
        <EntityList ref={listRef} aria-label="Environments">
          {entries.map((entry) => (
            <DefinitionRow
              key={entry.id}
              projectId={projectId}
              entry={entry}
              projectBlocked={projectBlocked}
              actions={actions}
              list={list}
              opener={opener}
            />
          ))}
        </EntityList>
      )}
      <BulkActionBar
        selection={list.selection}
        actions={[
          {
            id: "retry-pictures",
            label: "Retry failed pictures",
            icon: Icons.retry,
            applies: failedPictures.length,
            skipReason: "have no failed picture",
            noneReason: "None of the selected places has a failed picture.",
            cost: { paidCalls: failedPictures.length, remoteJobs: failedPictures.length, remoteUnit: "picture" },
            onRun: () => void actions.retryPicturesMany(failedPictures),
          },
          {
            id: "define",
            label: list.selected.some(isEnvironmentDefined) ? "Regenerate" : "Generate",
            icon: list.selected.some(isEnvironmentDefined) ? Icons.regenerate : Icons.generate,
            applies: bulkable.length,
            skipReason: "cannot be defined now, or were chosen from the library (define those one at a time)",
            noneReason: "None of the selected places can be defined in bulk: they are not linked yet, are being written, or were chosen from the library.",
            cost: defineEnvironmentCost(bulkable.length),
            onRun: () => void actions.defineMany(bulkable),
          },
        ]}
      />
    </Stack>
  );
}
