import {
  Alert,
  Badge,
  Group,
  Paper,
  Stack,
  Text,
} from "@mantine/core";
import type { MantineColor } from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { isJobActive } from "../../api/polling";
import {
  useLookStateResolution,
  useResolveLooksAndStates,
  type LookStateItem,
  type LookStateScene,
} from "../../api/lookStateResolution";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { PromptHoverCard } from "./PromptHoverCard";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { PaidButton } from "../../ui/PaidButton";
import { StatusBadge } from "../../ui/status";
import { SkeletonRows } from "../../ui/Skeletons";
import { OutOfDateNotice, PanelHeader } from "../../ui/step";
import { stepHelp } from "../../help";

type LooksAndStatesPanelProps = {
  projectId: number;
};

/** How a request was settled: a kind, not a status. */
const HOW: Record<LookStateItem["how"], { label: string; color: MantineColor; title: string }> = {
  default: {
    label: "Default",
    color: "gray",
    title: "The look or reference as defined",
  },
  reuse: {
    label: "Reused",
    color: "blue",
    title: "A named look or state that already existed in the library",
  },
  new: {
    label: "New",
    color: "green",
    title: "Created by this resolution; its pictures are made later",
  },
};

type ItemRowProps = {
  /** What kind of thing is asked for, shown before the subject's name. */
  kind: "Place" | "Look";
  item: LookStateItem;
};

/** One request of a scene, in the scene's own words, and what it resolved to. */
function ItemRow({ kind, item }: ItemRowProps) {
  const how = HOW[item.how];
  return (
    <Group gap="xs" align="flex-start" wrap="nowrap">
      <Text size="xs" c="dimmed" w={90} style={{ flexShrink: 0 }}>
        {kind}: {item.subject_name}
      </Text>
      <Stack gap={0} style={{ flexGrow: 1 }}>
        <Group gap="xs">
          <Text size="sm">&ldquo;{item.request}&rdquo;</Text>
          <Text component="span" c="dimmed" aria-label="becomes" style={{ display: "inline-flex" }}>
            <Icons.arrowRight size={ICON_SIZE.inline} />
          </Text>
          {item.id !== null ? (
            <Text size="sm" fw={500}>
              {item.name ?? item.id}
            </Text>
          ) : (
            <Text size="sm" fw={500}>
              As defined
            </Text>
          )}
          <Badge variant="light" color={how.color} title={how.title}>
            {how.label}
          </Badge>
        </Group>
        {item.description !== null && (
          <Text size="xs" c="dimmed">
            {item.description}
          </Text>
        )}
      </Stack>
    </Group>
  );
}

function SceneRow({ scene }: { scene: LookStateScene }) {
  return (
    <Stack gap={4}>
      <Group gap="xs">
        <Badge
          variant="outline"
          color="gray"
          miw={40}
          style={{ textTransform: "none" }}
        >
          {scene.index}
        </Badge>
        <Text size="sm" fw={500}>
          {scene.title}
        </Text>
        {!scene.resolved && <StatusBadge status="not_started" />}
        {scene.resolved && !scene.current && (
          <StatusBadge
            status="out_of_date"
            detail="The scene was regenerated after its looks and states were settled."
          />
        )}
      </Group>
      {scene.environment !== null && (
        <ItemRow kind="Place" item={scene.environment} />
      )}
      {scene.looks.map((look) => (
        <ItemRow key={look.subject_id} kind="Look" item={look} />
      ))}
    </Stack>
  );
}

/**
 * The look and environment-state resolution: after all scenes are defined, one model call maps
 * every look and state they asked for to the default, an existing named look or state, or one
 * new entry that scenes with the same need share. Pictures for the new ones are made later.
 */
export function LooksAndStatesPanel({ projectId }: LooksAndStatesPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } =
    useLookStateResolution(projectId);
  const resolve = useResolveLooksAndStates(projectId);

  const job = data?.job ?? null;
  const active = isJobActive(job);
  const version = data?.version ?? null;
  const scenes = data?.scenes ?? [];
  const reasons = data?.reasons ?? [];

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Looks and environment states"
        help={stepHelp("resolution")}
        updatedAt={dataUpdatedAt}
        blocked={active ? null : (data?.blocked_reason ?? null)}
        primary={
          <PaidButton
            cost={{ paidCalls: 1 }}
            confirm={{
              title:
                version !== null
                  ? "Regenerate the looks and states?"
                  : "Generate the looks and states?",
              body: "The model settles the looks and environment states every scene asked for. Earlier versions stay.",
              confirmLabel: version !== null ? "Regenerate" : "Generate",
            }}
            onConfirm={() => resolve.mutate()}
            loading={resolve.isPending || active}
            disabled={isLoading || isError || !(data?.can_run ?? false)}
          >
            {version !== null ? "Regenerate" : "Generate"}
          </PaidButton>
        }
      />
      {isLoading && <SkeletonRows count={6} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the looks and states"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {(version !== null || (job !== null && job.status !== "succeeded")) && (
        <Group gap="xs">
          {version !== null && (
            <PromptHoverCard jobId={version.job_id} source={version.source}>
              <Badge variant="light" style={{ cursor: "help" }}>
                v{version.version}
              </Badge>
            </PromptHoverCard>
          )}
          {job !== null && job.status !== "succeeded" && <JobStatusBadge job={job} />}
        </Group>
      )}
      {job?.status === "failed" && (
        <Alert color="red" p="xs" title="The last resolution failed">
          {job.error ?? "The job failed."}
        </Alert>
      )}
      {reasons.length > 0 && (
        <OutOfDateNotice
          message="Something the looks and states were settled from has changed."
          hint="Regenerate them to settle them again."
          reasons={reasons}
        />
      )}
      {version !== null && scenes.length > 0 && (
        <Paper withBorder p="md">
          <Stack gap="sm">
            {scenes.map((scene) => (
              <SceneRow key={scene.id} scene={scene} />
            ))}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
