import {
  Alert,
  Badge,
  Button,
  Divider,
  Group,
  Loader,
  Paper,
  Stack,
  Text,
  Title,
} from "@mantine/core";

import type { Angle } from "../../api/characterLab";
import { ErrorState } from "../../ui/ErrorState";
import {
  useLookStateImages,
  useMakeAllLookStateImages,
  useMakeLookImages,
  useMakeStateImage,
  useMakeViewStateImage,
  useRedoLookAngle,
  type LookStateImageItem,
} from "../../api/lookStateImages";
import { ReferenceStrip } from "../characterLab/LookPicker";
import { PromptHoverCard } from "./PromptHoverCard";
import { tokens } from "../../ui/theme";
import { PaidButton } from "../../ui/PaidButton";
import { StatusBadge, toStatus } from "../../ui/status";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";

type LookStateImagesPanelProps = {
  projectId: number;
};

const ANGLE_COUNT = 5;

/**
 * What making one item's pictures starts: a new look is one model call for the edit, then its
 * angles on the remote server; a new state or view in a state is one call and one picture.
 */
function itemCost(item: LookStateImageItem): Cost {
  return {
    paidCalls: 1,
    remoteJobs: item.kind === "look" ? ANGLE_COUNT : 1,
    remoteUnit: "picture",
  };
}

/** The costs of several items, added up. */
function totalCost(items: LookStateImageItem[]): Cost {
  return items.reduce<Cost>(
    (sum, item) => {
      const one = itemCost(item);
      return {
        paidCalls: (sum.paidCalls ?? 0) + (one.paidCalls ?? 0),
        remoteJobs: (sum.remoteJobs ?? 0) + (one.remoteJobs ?? 0),
        remoteUnit: "picture",
      };
    },
    { paidCalls: 0, remoteJobs: 0, remoteUnit: "picture" },
  );
}

/** Making one angle again is one picture on the remote server. */
const REDO_COST: Cost = { remoteJobs: 1, remoteUnit: "picture" };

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
      return null;
  }
}

function buttonLabel(item: LookStateImageItem): string {
  return item.status === "failed" ? "Retry" : "Generate";
}

const KIND_LABELS: Record<LookStateImageItem["kind"], string> = {
  look: "Look",
  state: "State",
  view_state: "View",
};
const KIND_COLORS: Record<LookStateImageItem["kind"], string> = {
  look: "grape",
  state: "teal",
  view_state: "cyan",
};

type ItemRowProps = {
  item: LookStateImageItem;
  busy: boolean;
  onMake: () => void;
  onRedo: (lookId: number, angle: Angle) => void;
  redoingAngle: Angle | null;
};

/**
 * One new look or environment state: what it is, which scenes use it, how far its pictures
 * have got, why it failed, the pictures themselves and the button that makes them.
 */
function ItemRow({ item, busy, onMake, onRedo, redoingAngle }: ItemRowProps) {
  const active = item.status === "in_progress";
  const progress = progressText(item);
  const look = item.look;
  // A look's strip is shown once there is a master to make the other angles from.
  const showStrip = look !== null && (look.status === "making_angles" || look.status === "ready");

  return (
    <Stack gap={6}>
      <Group align="flex-start" wrap="nowrap" gap="sm">
        <Badge
          variant="outline"
          color={KIND_COLORS[item.kind]}
          miw={70}
          style={{ flexShrink: 0, textTransform: "none" }}
        >
          {KIND_LABELS[item.kind]}
        </Badge>
        <Stack gap={4} style={{ flexGrow: 1 }}>
          <Group gap="xs">
            <Text size="sm" fw={500}>
              {item.name}
            </Text>
            <Text size="sm" c="dimmed">
              of {item.subject_name}
            </Text>
            <StatusBadge status={toStatus(item.status)} detail={progress ?? undefined} />
            {item.reasons.length > 0 && <StatusBadge status="out_of_date" />}
          </Group>
          <Text size="xs" c="dimmed">
            {item.description}
          </Text>
          {item.reasons.map((reason) => (
            <Text key={reason} size="xs" c="yellow">
              {reason}
            </Text>
          ))}
          {item.scenes.length > 0 && (
            <Text size="xs" c="dimmed">
              Used in: {item.scenes.join(", ")}
            </Text>
          )}
          {progress !== null && (
            <Group gap="xs">
              <Loader size="xs" />
              <Text size="xs" c="dimmed">
                {progress}
              </Text>
            </Group>
          )}
          {item.blocked_reason !== null && !active && item.status !== "ready" && (
            <Text size="xs" c="dimmed">
              {item.blocked_reason}
            </Text>
          )}
          {item.status === "failed" && item.error !== null && (
            <Alert color="red" p="xs" title="The pictures could not be made">
              {item.error}
            </Alert>
          )}
          {item.failed_angles.length > 0 && item.status !== "failed" && (
            <Text size="xs" c="red">
              Some angles could not be made; regenerate them below.
            </Text>
          )}
        </Stack>
        {item.status !== "ready" && (
          <Button
            size="compact-sm"
            variant="default"
            loading={active}
            disabled={!item.can_run || busy}
            onClick={onMake}
            rightSection={<CostIcon cost={itemCost(item)} size={12} />}
            style={{ flexShrink: 0 }}
          >
            {buttonLabel(item)}
          </Button>
        )}
      </Group>
      {showStrip && look !== null && (
        <ReferenceStrip
          look={look}
          onRedo={(angle) => onRedo(look.id, angle)}
          redoingAngle={redoingAngle}
        />
      )}
      {item.image !== null && (
        <div style={{ maxWidth: 420 }}>
          <PromptHoverCard imageId={item.image.id} block>
            <img
              src={item.image.url}
              alt={`${item.subject_name}, ${item.name}`}
              loading="lazy"
              style={{
                width: "100%",
                aspectRatio: "16 / 9",
                objectFit: "cover",
                borderRadius: 4,
                display: "block",
                background: tokens.stage,
              }}
            />
          </PromptHoverCard>
        </div>
      )}
    </Stack>
  );
}

/**
 * The pictures of the new looks and environment states the resolution created. A new look is
 * the character's front picture in use edited into the new outfit, then turned to the other
 * angles; a new state is the environment's picture in use edited into the new condition.
 * Each is made once and shared by every scene that uses it. The finished pictures are saved as
 * a new version of the character or environment that this project pins.
 */
export function LookStateImagesPanel({ projectId }: LookStateImagesPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching } = useLookStateImages(projectId);
  const makeAll = useMakeAllLookStateImages(projectId);
  const makeLook = useMakeLookImages(projectId);
  const makeState = useMakeStateImage(projectId);
  const makeViewState = useMakeViewStateImage(projectId);
  const redo = useRedoLookAngle(projectId);

  const busy =
    makeAll.isPending || makeLook.isPending || makeState.isPending || makeViewState.isPending;
  const items = data?.items ?? [];
  const allCount = items.filter((item) => item.can_run).length;
  const anyMade = items.some((item) => item.status === "ready");
  const skipped = makeAll.data?.skipped ?? [];

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start">
          <Stack gap={2}>
            <Title order={4}>New looks and states: pictures</Title>
            <Text size="sm" c="dimmed">
              Draws each new outfit and each new condition (such as night) by editing the
              picture in use, so the face and the room stay the same, and each view of a room in each
              condition a scene needs. Only the new ones are made, once each.
            </Text>
          </Stack>
          <PaidButton
            cost={totalCost(items.filter((item) => item.can_run))}
            confirm={{
              title: anyMade
                ? "Generate the missing pictures of the new looks and states?"
                : "Generate the pictures of all the new looks and states?",
              body: "Each new look and state that has no pictures yet is drawn once. Pictures already made stay.",
              confirmLabel: "Generate",
            }}
            onConfirm={() => makeAll.mutate()}
            loading={makeAll.isPending}
            disabled={isLoading || isError || busy || allCount === 0}
          >
            {anyMade ? `Generate missing (${allCount})` : "Generate all"}
          </PaidButton>
        </Group>

        {isLoading && <Loader size="sm" />}
        {isError && (
          <ErrorState
            size="sm"
            title="Could not load the pictures of the new looks and states"
            error={error}
            onRetry={refetch}
            retrying={isRefetching}
          />
        )}
        {skipped.length > 0 && (
          <Alert color="blue" title="Not started">
            <Stack gap={2}>
              {skipped.map((item) => (
                <Text key={`${item.kind}-${item.id}`} size="sm">
                  {item.name}: {item.reason}
                </Text>
              ))}
            </Stack>
          </Alert>
        )}
        {data && data.blocked_reason !== null && (
          <Text size="sm" c="dimmed">
            {data.blocked_reason}
          </Text>
        )}
        {data && data.blocked_reason === null && items.length === 0 && (
          <Text size="sm" c="dimmed">
            The newest resolution created no new looks or states, so there is nothing to draw.
          </Text>
        )}
        {items.length > 0 && <Divider />}

        {items.map((item) => (
          <ItemRow
            key={`${item.kind}-${item.id}-${item.view_id ?? 0}-${item.state_id ?? 0}`}
            item={item}
            busy={busy}
            onMake={() =>
              confirmThen(
                {
                  title: `${item.status === "failed" ? "Retry" : "Generate"} the pictures of ${item.name}?`,
                  body:
                    item.kind === "look"
                      ? `The picture of ${item.subject_name} in use is edited into this look, then turned to the other angles.`
                      : `The picture of ${item.subject_name} in use is edited into this condition.`,
                  cost: itemCost(item),
                  confirmLabel: buttonLabel(item),
                },
                () => {
                  if (item.kind === "look") {
                    makeLook.mutate(item.id);
                  } else if (
                    item.kind === "view_state" &&
                    item.view_id !== null &&
                    item.state_id !== null
                  ) {
                    makeViewState.mutate({ viewId: item.view_id, stateId: item.state_id });
                  } else {
                    makeState.mutate(item.id);
                  }
                },
              )
            }
            onRedo={(lookId, angle) =>
              confirmThen(
                {
                  title: "Regenerate this angle?",
                  body: "The remote server draws this angle again. The other angles stay.",
                  cost: REDO_COST,
                  confirmLabel: "Regenerate",
                },
                () => redo.mutate({ lookId, angle }),
              )
            }
            // Only the row and the angle being made again show it.
            redoingAngle={
              redo.isPending && item.look !== null && redo.variables?.lookId === item.look.id
                ? redo.variables.angle
                : null
            }
          />
        ))}
      </Stack>
    </Paper>
  );
}
