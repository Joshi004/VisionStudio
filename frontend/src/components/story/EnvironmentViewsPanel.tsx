import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Collapse,
  Divider,
  Group,
  Loader,
  Paper,
  Stack,
  Text,
  Title,
} from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { isJobActive } from "../../api/polling";
import {
  useEnvironmentViews,
  useMakeViewPictures,
  usePlanAllEnvironmentViews,
  usePlanEnvironmentViews,
  useRemakeProjectView,
  type EnvironmentViewsEntry,
} from "../../api/environmentViews";
import { EnvironmentViewCard } from "../environmentLab/EnvironmentViewCard";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { PaidButton } from "../../ui/PaidButton";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";
import { StatusBadge, statusLabel, toStatus } from "../../ui/status";

type EnvironmentViewsPanelProps = {
  projectId: number;
};

/** Planning the views of one place is one model call. */
const PLAN_ONE: Cost = { paidCalls: 1 };

/** Each view picture: the model writes its edit prompt, then the remote server draws it. */
function viewCost(views: number): Cost {
  return { paidCalls: views, remoteJobs: views, remoteUnit: "picture" };
}

type EntryRowProps = {
  entry: EnvironmentViewsEntry;
  projectId: number;
  busy: boolean;
  onPlan: () => void;
};

/** One environment: its view plan, which views cover which scene, and the views' pictures. */
function EntryRow({ entry, projectId, busy, onPlan }: EntryRowProps) {
  const [open, setOpen] = useState(false);
  const makePictures = useMakeViewPictures(projectId);
  const remake = useRemakeProjectView(projectId);
  const job = entry.job;
  const active = isJobActive(job);
  const planned = entry.status !== "not_planned";
  const reason = active ? null : entry.plan_blocked_reason;
  const toDraw = entry.views.filter((view) => view.status === "none" || view.status === "failed");
  const drawCost = viewCost(toDraw.length);
  const anyDrawn = entry.views.some((view) => view.status !== "none");
  const picturesStatus = toStatus(entry.pictures_status);

  return (
    <Stack gap={6}>
      <Group align="flex-start" wrap="nowrap" gap="sm">
        <Stack gap={4} style={{ flexGrow: 1 }}>
          <Group gap="xs">
            <Text size="sm" fw={500}>
              {entry.name}
            </Text>
            <StatusBadge status={toStatus(entry.status)} />
            {entry.version !== null && (
              <Badge variant="light" style={{ cursor: "default" }}>
                plan v{entry.version.version}
              </Badge>
            )}
            {planned && (
              <StatusBadge
                status={picturesStatus}
                label={`Pictures: ${statusLabel(picturesStatus).toLowerCase()}`}
              />
            )}
            {job && job.status !== "succeeded" && <JobStatusBadge job={job} />}
          </Group>
          <Text size="xs" c="dimmed">
            Scenes: {entry.scenes.join(", ")}
          </Text>
          {reason !== null && (
            <Text size="xs" c="dimmed">
              {reason}
            </Text>
          )}
          {entry.reasons.map((text) => (
            <Text key={text} size="xs" c="yellow">
              {text}
            </Text>
          ))}
          {job?.status === "failed" && (
            <Alert color="red" p="xs" title="The last planning failed">
              {job.error ?? "The job failed."}
            </Alert>
          )}
        </Stack>
        <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
          {planned && (
            <Button size="compact-xs" variant="default" onClick={() => setOpen((value) => !value)}>
              {open ? "Hide the views" : "Show the views"}
            </Button>
          )}
          <Button
            size="compact-sm"
            variant="default"
            loading={active}
            disabled={!entry.can_plan || busy}
            onClick={onPlan}
            rightSection={<CostIcon cost={PLAN_ONE} size={12} />}
          >
            {planned ? "Regenerate the plan" : "Generate the plan"}
          </Button>
          <Button
            size="compact-sm"
            variant="default"
            loading={makePictures.isPending}
            disabled={!entry.can_make_pictures || busy}
            onClick={() =>
              confirmThen(
                {
                  title: `Generate the ${toDraw.length === 1 ? "missing view picture" : `${toDraw.length} missing view pictures`} of ${entry.name}?`,
                  body: "For each view without a picture, the model writes an edit prompt and the remote server edits the reference picture. Views that are done stay as they are.",
                  cost: drawCost,
                  confirmLabel: "Generate",
                },
                () => makePictures.mutate(entry.id),
              )
            }
            rightSection={<CostIcon cost={viewCost(1)} size={12} />}
          >
            {anyDrawn ? `Generate missing pictures (${toDraw.length})` : `Generate pictures (${toDraw.length})`}
          </Button>
        </Group>
      </Group>
      <Collapse expanded={open}>
        <Stack gap="sm" pl="sm">
          {entry.master !== null && (
            <Stack gap={4}>
              <Text size="sm" fw={500}>
                Establishing view (the reference picture)
              </Text>
              <img
                src={entry.master.url}
                alt={`${entry.name}, reference picture`}
                loading="lazy"
                style={{
                  width: "100%",
                  maxWidth: 420,
                  aspectRatio: "16 / 9",
                  objectFit: "cover",
                  borderRadius: 4,
                  display: "block",
                }}
              />
            </Stack>
          )}
          {entry.coverage.map((scene) => (
            <Text key={scene.scene_id} size="xs" c="dimmed">
              {scene.title}:{" "}
              {Object.entries(scene.by_side)
                .map(([side, ids]) => `behind a character on the ${side}: ${ids.join(", ")}`)
                .join("; ")}
              {scene.group.length > 0 ? `; the group: ${scene.group.join(", ")}` : ""}
            </Text>
          ))}
          {entry.views.map((view) => (
            <EnvironmentViewCard
              key={view.id}
              view={view}
              onRemake={() =>
                confirmThen(
                  {
                    title: "Regenerate this view?",
                    body: "The model writes a new edit prompt and the remote server draws the view again. The earlier picture stays with the environment's older version.",
                    cost: viewCost(1),
                    confirmLabel: "Regenerate",
                  },
                  () => remake.mutate(view.id),
                )
              }
              remaking={remake.isPending && remake.variables === view.id}
            />
          ))}
        </Stack>
      </Collapse>
    </Stack>
  );
}

/**
 * The Environment Views stage: once every scene is staged, one model call per place plans which
 * views of it the scenes need, and each view is made by editing the place's canonical picture, so
 * two characters in one room are not put in front of the same wall. **Generate missing** covers
 * every place whose plan is missing or out of date; **Generate pictures** draws the views of one plan.
 */
export function EnvironmentViewsPanel({ projectId }: EnvironmentViewsPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching } = useEnvironmentViews(projectId);
  const planAll = usePlanAllEnvironmentViews(projectId);
  const planOne = usePlanEnvironmentViews(projectId);

  const busy = planAll.isPending || planOne.isPending;
  const entries = data?.entries ?? [];
  const blocked = (data?.blocked_reason ?? null) !== null && entries.length === 0;
  const allCount = entries.filter((entry) => entry.can_plan && entry.status !== "planned").length;
  const skipped = planAll.data?.skipped ?? [];
  const anyPlanned = entries.some((entry) => entry.status !== "not_planned");

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start">
          <Stack gap={2}>
            <Title order={4}>Environment views</Title>
            <Text size="sm" c="dimmed">
              Draws each place from the directions its scenes need, as edits of its reference
              picture, so a character with the stove behind them and one with the window behind
              them do not share a wall.
            </Text>
          </Stack>
          <PaidButton
            cost={{ paidCalls: allCount }}
            confirm={{
              title: anyPlanned ? `Generate the ${allCount} missing view plans?` : "Generate the view plans of all the places?",
              body: "The model plans which views each place needs, for every place whose plan is missing or out of date. Pictures are made separately.",
              confirmLabel: anyPlanned ? "Generate missing" : "Generate all",
            }}
            onConfirm={() => planAll.mutate()}
            loading={planAll.isPending}
            disabled={isLoading || isError || busy || blocked || allCount === 0}
          >
            {anyPlanned ? `Generate missing (${allCount})` : `Generate all (${allCount})`}
          </PaidButton>
        </Group>

        {isLoading && <Loader size="sm" />}
        {isError && (
          <ErrorState
            size="sm"
            title="Could not load the environment views"
            error={error}
            onRetry={refetch}
            retrying={isRefetching}
          />
        )}
        {skipped.length > 0 && (
          <Alert color="blue" title="Not started">
            <Stack gap={2}>
              {skipped.map((item) => (
                <Text key={item.id} size="sm">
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
        {entries.length > 0 && <Divider />}

        {entries.map((entry) => (
          <EntryRow
            key={entry.id}
            entry={entry}
            projectId={projectId}
            busy={busy}
            onPlan={() =>
              confirmThen(
                {
                  title: `${entry.status !== "not_planned" ? "Regenerate" : "Generate"} the view plan of ${entry.name}?`,
                  body: "The model plans which views of this place its scenes need. Earlier plans stay.",
                  cost: PLAN_ONE,
                  confirmLabel: entry.status !== "not_planned" ? "Regenerate" : "Generate",
                },
                () => planOne.mutate(entry.id),
              )
            }
          />
        ))}
      </Stack>
    </Paper>
  );
}
