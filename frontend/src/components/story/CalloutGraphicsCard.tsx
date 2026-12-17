import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Group,
  List,
  Paper,
  Stack,
  Text,
} from "@mantine/core";

import {
  useAskCalloutGraphicAgain,
  useCalloutGraphics,
  useMakeCalloutGraphic,
  useMakeCalloutGraphics,
  type CalloutGraphic,
  type CalloutGraphicEngine,
} from "../../api/calloutGraphics";
import { describeError } from "../../api/errors";
import { ErrorState } from "../../ui/ErrorState";
import { formatClock } from "../../format";
import { TYPE_LABELS } from "./calloutPlanView";
import { PaidButton } from "../../ui/PaidButton";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";
import { StatusBadge, toStatus } from "../../ui/status";
import { VideoPlayer } from "../../ui/media";
import { SkeletonRows } from "../../ui/Skeletons";
import { OffNotice, PanelHeader } from "../../ui/step";
import { panelHelp } from "../../help";

/** Generating or regenerating one version of a callout is one model call. */
const ONE_CALL: Cost = { paidCalls: 1 };

type CalloutGraphicsCardProps = {
  projectId: number;
  /**
   * For a project that does not draw its callouts as motion graphics: draw nothing (inside the
   * callout plan, the default) or say the step is off (the step of its own).
   */
  whenOff?: "hide" | "notice";
};

/** What an engine is doing while it works, on hover of its status. */
function engineDetail(status: CalloutGraphicEngine["status"]): string | undefined {
  if (status === "writing") return "Writing the component";
  if (status === "rendering") return "Drawing the preview";
  return undefined;
}

/** What the video uses for a callout, and why, in the owner's words. */
function usedText(callout: CalloutGraphic): string {
  const used = callout.used;
  if (used === null) {
    return "Nothing is ready to use yet.";
  }
  if (used.engine === "box") {
    return "A text box: the generated component failed.";
  }
  const label =
    callout.engines.find((item) => item.key === used.engine)?.label ??
    used.engine;
  return `${label}.`;
}

/**
 * The graphic of every callout of a motion explainer: a component the model writes in the
 * callout look, with a preview (the callout on a grey backdrop). A callout whose component failed
 * for good is drawn as a text box. Nothing is shown for a project that does not draw its callouts
 * as motion graphics.
 */
export function CalloutGraphicsCard({ projectId, whenOff = "hide" }: CalloutGraphicsCardProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } =
    useCalloutGraphics(projectId);
  const makeAll = useMakeCalloutGraphics(projectId);

  if (data !== undefined && !data.wanted) {
    return whenOff === "notice" ? (
      <OffNotice
        what="Motion callouts"
        plural
        settingsTo={`/projects/${projectId}/settings`}
        description="This project does not draw its callouts as motion graphics, so this step is skipped. Choose motion callouts in the project settings to make them."
      />
    ) : null;
  }

  const blocked = data?.blocked_reason ?? null;
  const working =
    data?.callouts.some((callout) => callout.status === "working") ?? false;
  const cannotRun = isLoading || isError || blocked !== null;
  const toMake = data?.callouts.filter((callout) => callout.engines.length > 0).length ?? 0;
  // Nothing made yet: "Generate all"; else only the graphics not made yet are written.
  const anyMade = data?.callouts.some((callout) => callout.status !== "none") ?? false;

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Callout graphics"
        help={panelHelp("callout_graphics_list")}
        updatedAt={dataUpdatedAt}
        blocked={blocked}
        primary={
          <PaidButton
            cost={{ paidCalls: toMake, upTo: true }}
            confirm={{
              title: anyMade ? "Generate the missing callout graphics?" : "Generate all the callout graphics?",
              body: "The model writes a component for each callout that is turned on, then each is drawn as a preview. Graphics that are done stay as they are.",
              confirmLabel: anyMade ? "Generate missing" : "Generate all",
            }}
            onConfirm={() => makeAll.mutate()}
            loading={makeAll.isPending || working}
            disabled={cannotRun}
          >
            {anyMade ? "Generate missing" : "Generate all"}
          </PaidButton>
        }
      />
      {isLoading && <SkeletonRows count={5} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the callout graphics"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}

      {data?.callouts.map((callout) => (
        <CalloutRow key={callout.id} projectId={projectId} callout={callout} />
      ))}
    </Stack>
  );
}

function warningsOf(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => String(item)) : [];
}

/** A callout: one line while closed, its graphic with its preview open. */
function CalloutRow({
  projectId,
  callout,
}: {
  projectId: number;
  callout: CalloutGraphic;
}) {
  const [open, setOpen] = useState(false);
  const enabled = callout.engines.length > 0;

  return (
    <Paper withBorder p="sm" data-callout={callout.id}>
      <Stack gap="xs">
        <Group justify="space-between" align="flex-start" gap="xs">
          <Stack gap={2}>
            <Group gap="xs">
              <Badge variant="outline">
                {TYPE_LABELS[callout.type as keyof typeof TYPE_LABELS] ?? callout.type}
              </Badge>
              <Text size="xs" c="dimmed">
                {formatClock(callout.estimated_start_s)}
                {callout.length_s !== null
                  ? `, drawn for ${callout.length_s} s`
                  : ""}
              </Text>
            </Group>
            {callout.texts.map((text, index) => (
              <Text key={`${index}:${text}`} size="sm" fw={600}>
                {text}
              </Text>
            ))}
            {enabled && (
              <Text size="xs" c="dimmed">
                In use: {usedText(callout)}
              </Text>
            )}
          </Stack>
          {!enabled ? (
            <StatusBadge status="off" />
          ) : (
            <Group gap="xs" wrap="nowrap">
              <StatusBadge status={toStatus(callout.status)} />
              <Button
                size="compact-xs"
                variant="default"
                onClick={() => setOpen((value) => !value)}
              >
                {open ? "Hide" : "Show"}
              </Button>
            </Group>
          )}
        </Group>

        {enabled && open && (
          <>
            {callout.used?.engine === "box" && (
              <Alert
                color="orange"
                p="xs"
                title="This callout will be a text box"
              >
                The generated component failed, and nothing more will be tried
                for it. Regenerate to try a new one.
              </Alert>
            )}
            {callout.reasons.length > 0 && (
              <List size="xs">
                {callout.reasons.map((reason, index) => (
                  <List.Item key={`${index}:${reason}`}>{reason}</List.Item>
                ))}
              </List>
            )}

            <Stack gap="sm">
              {callout.engines.map((item) => (
                <VersionCard
                  key={item.key}
                  projectId={projectId}
                  callout={callout}
                  engine={item}
                />
              ))}
            </Stack>
          </>
        )}
      </Stack>
    </Paper>
  );
}

/** One version of a callout: its preview, its latest attempt, and what can be done with it. */
function VersionCard({
  projectId,
  callout,
  engine,
}: {
  projectId: number;
  callout: CalloutGraphic;
  engine: CalloutGraphicEngine;
}) {
  const make = useMakeCalloutGraphic(projectId);
  const askAgain = useAskCalloutGraphicAgain(projectId);
  const busy = engine.status === "writing" || engine.status === "rendering";
  const attempt =
    engine.attempts.find((item) => item.url !== null) ?? engine.attempts[0];
  const warnings = warningsOf(attempt?.warnings);
  const mutationError = make.error ?? askAgain.error;
  const blocked =
    callout.blocked_reason !== null && callout.status !== "working";
  const idle = engine.status === "none" || engine.status === "out_of_date";
  const inUse = callout.used?.engine === engine.key;

  return (
    <Paper withBorder p="xs" data-engine={engine.key}>
      <Stack gap="xs">
        <Group justify="space-between" gap="xs">
          <Text size="sm" fw={600}>
            {engine.label}
          </Text>
          <Group gap={6} wrap="nowrap">
            {inUse && <StatusBadge status="in_use" />}
            <StatusBadge status={toStatus(engine.status)} detail={engineDetail(engine.status)} />
          </Group>
        </Group>

        {attempt?.url ? (
          <VideoPlayer
            src={attempt.url}
            poster={attempt.poster_url}
            neutral
            muted
            loop
            compact
            label={`Attempt ${attempt.attempt}`}
          />
        ) : (
          <Text size="xs" c="dimmed">
            {busy ? "Being made" : "No preview yet"}
          </Text>
        )}

        {attempt !== undefined && (
          <Text size="xs" c="dimmed">
            Attempt {attempt.attempt}
            {engine.attempts.length > 1 ? ` of ${engine.attempts.length}` : ""}
            {attempt.url !== null && !attempt.current
              ? ", drawn for earlier words or colours"
              : ""}
            {attempt.repair_of !== null
              ? ", a repair of an earlier attempt"
              : ""}
          </Text>
        )}
        {warnings.map((warning, index) => (
          <Text
            key={`${index}:${warning}`}
            size="xs"
            c="yellow"
            style={{ wordBreak: "break-word" }}
          >
            {warning}
          </Text>
        ))}
        {engine.last_error !== null && (
          <Text size="xs" c="red" style={{ wordBreak: "break-word" }}>
            {engine.last_error}
          </Text>
        )}
        {mutationError && (
          <Text size="xs" c="red">
            {describeError(mutationError)}
          </Text>
        )}

        <Group gap="xs">
          {idle && (
            <Button
              size="compact-xs"
              onClick={() =>
                confirmThen(
                  {
                    title: "Generate this callout graphic?",
                    body: `The model writes the ${engine.label} version of this callout, then it is drawn as a preview.`,
                    cost: ONE_CALL,
                    confirmLabel: "Generate",
                  },
                  () => make.mutate({ calloutId: callout.id }),
                )
              }
              loading={make.isPending}
              disabled={busy || blocked}
              rightSection={<CostIcon cost={ONE_CALL} size={12} />}
            >
              Generate
            </Button>
          )}
          <Button
            size="compact-xs"
            variant="default"
            onClick={() =>
              confirmThen(
                {
                  title: "Regenerate this graphic?",
                  body: "The model makes the graphic again as a new attempt. Earlier attempts stay.",
                  cost: ONE_CALL,
                  confirmLabel: "Regenerate",
                },
                () => askAgain.mutate({ calloutId: callout.id }),
              )
            }
            loading={askAgain.isPending}
            disabled={busy || blocked}
            rightSection={<CostIcon cost={ONE_CALL} size={12} />}
          >
            Regenerate
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}
