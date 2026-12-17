import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Group,
  List,
  Loader,
  Paper,
  Stack,
  Text,
  Title,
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
import { tokens } from "../../ui/theme";
import { formatClock } from "../../format";
import { PaidButton } from "../../ui/PaidButton";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";

/** Making or asking again for one version of a callout is one model call. */
const ONE_CALL: Cost = { paidCalls: 1 };

type CalloutGraphicsCardProps = {
  projectId: number;
};

const ENGINE_BADGE: Record<
  CalloutGraphicEngine["status"],
  { label: string; color: string }
> = {
  none: { label: "Nothing yet", color: "gray" },
  writing: { label: "Writing", color: "blue" },
  rendering: { label: "Drawing", color: "blue" },
  ready: { label: "Ready", color: "green" },
  out_of_date: { label: "Out of date", color: "yellow" },
  failed: { label: "Failed", color: "red" },
};

const TYPE_LABELS: Record<string, string> = {
  emphasis: "Emphasis",
  number: "Number",
  question: "Question",
  comparison: "Comparison",
  list: "List",
  section_title: "Section title",
};

const CALLOUT_BADGE: Record<
  CalloutGraphic["status"],
  { label: string; color: string }
> = {
  none: { label: "Nothing yet", color: "gray" },
  working: { label: "Being made", color: "blue" },
  ready: { label: "Ready", color: "green" },
  out_of_date: { label: "Out of date", color: "yellow" },
  failed: { label: "Failed", color: "red" },
};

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
export function CalloutGraphicsCard({ projectId }: CalloutGraphicsCardProps) {
  const { data, isLoading, isError, error, refetch, isRefetching } = useCalloutGraphics(projectId);
  const makeAll = useMakeCalloutGraphics(projectId);

  if (data !== undefined && !data.wanted) {
    return null;
  }

  const blocked = data?.blocked_reason ?? null;
  const working =
    data?.callouts.some((callout) => callout.status === "working") ?? false;
  const cannotRun = isLoading || isError || blocked !== null;
  const toMake = data?.callouts.filter((callout) => callout.engines.length > 0).length ?? 0;

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start">
          <Stack gap={2}>
            <Title order={4}>Callout graphics</Title>
            <Text size="sm" c="dimmed">
              Each callout that is turned on gets a generated component in the
              callout look, with a preview. Every callout costs one model call.
            </Text>
          </Stack>
          <PaidButton
            cost={{ paidCalls: toMake, upTo: true }}
            confirm={{
              title: "Make the callout graphics?",
              body: "The model writes a component for each callout that is turned on, then each is drawn as a preview. Graphics that are ready stay as they are.",
              confirmLabel: "Make graphics",
            }}
            onConfirm={() => makeAll.mutate()}
            loading={makeAll.isPending || working}
            disabled={cannotRun}
          >
            Make callout graphics
          </PaidButton>
        </Group>

        {blocked !== null && (
          <Text size="sm" c="dimmed">
            {blocked}
          </Text>
        )}
        {isLoading && <Loader size="sm" />}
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
          <CalloutRow
            key={callout.id}
            projectId={projectId}
            callout={callout}
          />
        ))}
      </Stack>
    </Paper>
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
  const badge = CALLOUT_BADGE[callout.status];
  const enabled = callout.engines.length > 0;
  const working = callout.status === "working";

  return (
    <Paper withBorder p="sm" data-callout={callout.id}>
      <Stack gap="xs">
        <Group justify="space-between" align="flex-start" gap="xs">
          <Stack gap={2}>
            <Group gap="xs">
              <Badge variant="outline">
                {TYPE_LABELS[callout.type] ?? callout.type}
              </Badge>
              <Text size="xs" c="dimmed">
                {formatClock(callout.estimated_start_s)}
                {callout.length_s !== null
                  ? `, drawn for ${callout.length_s} s`
                  : ""}
              </Text>
            </Group>
            {callout.texts.map((text) => (
              <Text key={text} size="sm" fw={600}>
                {text}
              </Text>
            ))}
            {enabled && (
              <Text size="xs" c="dimmed">
                Used in the video: {usedText(callout)}
              </Text>
            )}
          </Stack>
          {!enabled ? (
            <Badge color="gray" variant="light">
              Off
            </Badge>
          ) : (
            <Group gap="xs" wrap="nowrap">
              {working && <Loader size="xs" />}
              <Badge color={badge.color} variant="light">
                {badge.label}
              </Badge>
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
                for it. Ask again to try a new one.
              </Alert>
            )}
            {callout.reasons.length > 0 && (
              <List size="xs">
                {callout.reasons.map((reason) => (
                  <List.Item key={reason}>{reason}</List.Item>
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
  const badge = ENGINE_BADGE[engine.status];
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
            {inUse && (
              <Badge color="teal" variant="outline">
                In use
              </Badge>
            )}
            {busy && <Loader size="xs" />}
            <Badge color={badge.color} variant="light">
              {badge.label}
            </Badge>
          </Group>
        </Group>

        {attempt?.url ? (
          <video
            src={attempt.url}
            muted
            loop
            controls
            playsInline
            preload="metadata"
            style={{
              width: "100%",
              borderRadius: 4,
              background: tokens.stageNeutral,
            }}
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
        {warnings.map((warning) => (
          <Text
            key={warning}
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
                    title: "Make this callout graphic?",
                    body: `The model writes the ${engine.label} version of this callout, then it is drawn as a preview.`,
                    cost: ONE_CALL,
                    confirmLabel: "Make",
                  },
                  () => make.mutate({ calloutId: callout.id }),
                )
              }
              loading={make.isPending}
              disabled={busy || blocked}
              rightSection={<CostIcon cost={ONE_CALL} size={12} />}
            >
              Make
            </Button>
          )}
          <Button
            size="compact-xs"
            variant="default"
            onClick={() =>
              confirmThen(
                {
                  title: "Ask for this graphic again?",
                  body: "The model makes the graphic again as a new attempt. Earlier attempts stay.",
                  cost: ONE_CALL,
                  confirmLabel: "Ask again",
                },
                () => askAgain.mutate({ calloutId: callout.id }),
              )
            }
            loading={askAgain.isPending}
            disabled={busy || blocked}
            rightSection={<CostIcon cost={ONE_CALL} size={12} />}
          >
            Ask again
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}
