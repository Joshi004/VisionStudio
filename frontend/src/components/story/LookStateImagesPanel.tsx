import { useRef } from "react";
import { Badge, Stack } from "@mantine/core";

import {
  useLookStateImages,
  useMakeAllLookStateImages,
  type LookStateImageItem,
} from "../../api/lookStateImages";
import { stepHelp } from "../../help";
import { EmptyState } from "../../ui/EmptyState";
import { EntityList, EntityRow } from "../../ui/EntityRow";
import { ErrorState } from "../../ui/ErrorState";
import { Icons } from "../../ui/icons";
import { PaidButton } from "../../ui/PaidButton";
import { BulkActionBar, SelectAllHeader } from "../../ui/selection";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader, StepToolbar } from "../../ui/step";
import { toStatus } from "../../ui/status";
import { useEntityOpener } from "../entities/entityOpener";
import {
  LOOK_STATE_KIND_LABELS,
  lookStateCost,
  lookStateKey,
  lookStateTotal,
  useLookStateActions,
} from "../entities/lookStateActions";
import { StartButton } from "../entities/parts";
import { AngleStrip } from "../entities/AngleStrip";
import { frontOf } from "../entities/pictures";
import { useEntityList } from "../entities/useEntityList";

type LookStateImagesPanelProps = {
  projectId: number;
};

const ANGLE_COUNT = 5;

/** Where an item that is being made stands, in words. */
function progressText(item: LookStateImageItem): string | null {
  if (item.status !== "in_progress") {
    return null;
  }
  switch (item.stage) {
    case "drawing":
      return "Drawing the picture. This takes a few minutes.";
    case "making_master":
      return "Drawing the new look.";
    case "making_angles":
      return `Making the other angles: ${item.angles_ready} of ${ANGLE_COUNT} ready.`;
    default:
      return "Being drawn.";
  }
}

type RowProps = {
  item: LookStateImageItem;
  actions: ReturnType<typeof useLookStateActions>;
  list: ReturnType<typeof useEntityList<LookStateImageItem>>;
  onOpen?: () => void;
  active: boolean;
};

function ItemRow({ item, actions, list, onOpen, active }: RowProps) {
  const key = lookStateKey(item);
  const progress = progressText(item);
  const busy = item.status === "in_progress";
  const look = item.look;
  const isLook = item.kind === "look";
  const title = `${item.name}`;
  const picture = isLook
    ? frontOf(look?.references ?? [], `${item.subject_name}, ${item.name}`)
    : item.image
      ? { src: item.image.url, alt: `${item.subject_name}, ${item.name}` }
      : null;
  return (
    <EntityRow
      title={title}
      subtitle={`of ${item.subject_name}`}
      shape={isLook ? "portrait" : "landscape"}
      picture={picture}
      placeholderIcon={isLook ? Icons.characters : Icons.environments}
      status={item.reasons.length > 0 && item.status === "ready" ? "out_of_date" : toStatus(item.status)}
      statusDetail={progress ?? undefined}
      badges={
        <Badge variant="light" color="gray" style={{ textTransform: "none" }}>
          {LOOK_STATE_KIND_LABELS[item.kind]}
        </Badge>
      }
      description={item.description}
      progress={progress}
      note={
        item.blocked_reason !== null && !busy && item.status !== "ready"
          ? item.blocked_reason
          : item.scenes.length > 0
            ? `Used in: ${item.scenes.join(", ")}`
            : null
      }
      reasons={item.reasons}
      failure={
        item.status === "failed" && item.error !== null
          ? { title: "The pictures could not be made", message: item.error }
          : item.failed_angles.length > 0
            ? { title: "Some angles could not be made", message: "Regenerate them one by one from the angles under the name." }
            : null
      }
      actions={
        item.status !== "ready" && (
          <StartButton cost={lookStateCost(item)} loading={busy || actions.starting(item)} disabled={!item.can_run} onClick={() => actions.make(item)}>
            {item.status === "failed" ? "Retry" : "Generate"}
          </StartButton>
        )
      }
      selection={{ selection: list.selection, itemKey: key, label: `${item.name} of ${item.subject_name}` }}
      onOpen={onOpen}
      active={active}
      focused={list.keyboard.focusedKey === key}
    >
      {isLook && look !== null && (look.status === "making_angles" || look.status === "ready") && (
        <AngleStrip
          references={look.references}
          name={`${item.subject_name}, ${item.name}`}
          size="compact"
          pending={busy}
          onRedo={look.status === "ready" ? (angle) => actions.redoAngle(look.id, angle) : undefined}
          redoingAngle={actions.redoingAngle(look.id)}
        />
      )}
    </EntityRow>
  );
}

/**
 * The pictures of the new looks and places' states the resolution created, as the looks' and
 * states' view of the characters and places (UX-025). A new look is the character's front
 * picture edited into the new outfit, then turned to the other angles; a new state is the
 * place's picture edited into the new condition. Each is drawn once and shared by every scene
 * that uses it, and saved as a new version of the character or place that this project pins.
 * A row opens its character's or place's card on its Looks or States tab.
 */
export function LookStateImagesPanel({ projectId }: LookStateImagesPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useLookStateImages(projectId);
  const makeAll = useMakeAllLookStateImages(projectId);
  const actions = useLookStateActions(projectId);
  const characters = useEntityOpener("character");
  const places = useEntityOpener("environment");
  const items = data?.items ?? [];

  const open = (item: LookStateImageItem) =>
    item.kind === "look" ? characters.open(item.subject_id, "looks") : places.open(item.subject_id, "states");
  const listRef = useRef<HTMLDivElement>(null);
  const list = useEntityList(listRef, items, lookStateKey, (key) => {
    const item = items.find((entry) => lookStateKey(entry) === key);
    if (item) {
      open(item);
    }
  });

  const allCount = items.filter((item) => item.can_run).length;
  const anyMade = items.some((item) => item.status === "ready");
  const skipped = makeAll.data?.skipped ?? [];
  const bulkable = list.selected.filter((item) => item.can_run && item.status !== "in_progress" && item.status !== "ready");
  const failed = bulkable.filter((item) => item.status === "failed");

  return (
    <Stack gap="sm">
      <PanelHeader
        title="New looks and states: pictures"
        help={stepHelp("look_state_images")}
        updatedAt={dataUpdatedAt}
        blocked={data?.blocked_reason ?? null}
        notes={skipped.map((item) => ({
          key: `${item.kind}-${item.id}`,
          tone: "warning" as const,
          text: `Not started: ${item.name}: ${item.reason}`,
        }))}
        primary={
          <PaidButton
            cost={lookStateTotal(items.filter((item) => item.can_run))}
            confirm={{
              title: anyMade
                ? "Generate the missing pictures of the new looks and states?"
                : "Generate the pictures of all the new looks and states?",
              body: "Each new look and state that has no pictures yet is drawn once. Pictures already made stay.",
              confirmLabel: "Generate",
            }}
            onConfirm={() => makeAll.mutate()}
            loading={makeAll.isPending}
            disabled={isLoading || isError || makeAll.isPending || allCount === 0}
          >
            {anyMade ? `Generate missing (${allCount})` : "Generate all"}
          </PaidButton>
        }
      />
      {isLoading && <SkeletonRows count={4} withLeading />}
      {isError && (
        <ErrorState size="sm" title="Could not load the pictures of the new looks and states" error={error} onRetry={refetch} retrying={isRefetching} />
      )}
      {data && data.blocked_reason === null && items.length === 0 && (
        <EmptyState
          title="Nothing to draw"
          description="The newest resolution of looks and states created no new ones, so no picture is needed."
        />
      )}
      {items.length > 1 && <StepToolbar select={<SelectAllHeader selection={list.selection} noun="looks and states" />} />}
      {items.length > 0 && (
        <EntityList ref={listRef} aria-label="New looks and states">
          {items.map((item) => (
            <ItemRow
              key={lookStateKey(item)}
              item={item}
              actions={actions}
              list={list}
              // The classic view has no inspector: the row opens nothing there.
              onOpen={characters.inWorkspace ? () => open(item) : undefined}
              active={item.kind === "look" ? characters.isActive(item.subject_id) : places.isActive(item.subject_id)}
            />
          ))}
        </EntityList>
      )}
      <BulkActionBar
        selection={list.selection}
        actions={[
          {
            id: "retry-failed",
            label: "Retry failed",
            icon: Icons.retry,
            applies: failed.length,
            skipReason: "did not fail",
            noneReason: "None of the selected pictures failed.",
            cost: lookStateTotal(failed),
            onRun: () => void actions.makeMany(failed, true),
          },
          {
            id: "make",
            label: "Generate",
            icon: Icons.generate,
            applies: bulkable.length,
            skipReason: "are drawn already, being drawn, or cannot be drawn yet",
            noneReason: "None of the selected looks and states can be drawn now.",
            cost: lookStateTotal(bulkable),
            onRun: () => void actions.makeMany(bulkable),
          },
        ]}
      />
    </Stack>
  );
}
