import { Badge, Button, Code, Group, Stack, Text } from "@mantine/core";

import { Disclosure } from "../../../ui/Disclosure";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import type { ReviewItemContext } from "../../../ui/review";
import { StatusBadge } from "../../../ui/status";
import { GraphicsMotionEvents } from "../../graphicsLab/GraphicsMotionEvents";
import { GraphicsRenderMetrics } from "../../graphicsLab/GraphicsRenderMetrics";
import { CHECK_LABELS, readComponentInput, readMetrics } from "../../graphicsLab/graphicsLabView";
import { BriefDetails } from "../../story/BriefDetails";
import classes from "./graphicsReview.module.css";
import { defaultTry, type GraphicItem, type GraphicTry } from "./graphicItems";

/** What the checks found on a try: the component's own check, the five video checks, warnings. */
function checksOf(one: GraphicTry | undefined) {
  const component = readComponentInput(one?.attempt.input);
  const metrics = readMetrics(one?.attempt.metrics);
  const failed: string[] = [];
  if (component?.passed === false) failed.push(...(component.errors.length > 0 ? component.errors : ["The component does not work."]));
  for (const [key, ok] of metrics?.checks ?? []) {
    if (!ok) failed.push(`${CHECK_LABELS[key] ?? key} is wrong.`);
  }
  const warnings = Array.isArray(one?.attempt.warnings)
    ? (one.attempt.warnings as unknown[]).filter((item): item is string => typeof item === "string")
    : (component?.warnings ?? []);
  return { component, metrics, failed, warnings };
}

/**
 * The graphics review's details (§4.14): the words in their sentence, the note or the planner's
 * description, the brief (readable, with **Edit the brief**), the tries, the checks (folded unless
 * one failed) and **Technical** (the render's numbers, the model call, the code, the motion).
 */
export function GraphicDetails({ item, context }: { item: GraphicItem; context: ReviewItemContext<GraphicItem> }) {
  const graphic = item.graphic;
  const brief = graphic.briefs.find((one) => one.id === graphic.brief_id);
  const shown = defaultTry(item);
  const { component, metrics, failed, warnings } = checksOf(shown);
  const checked = component !== null || metrics !== null;
  const words = item.brief;

  return (
    <Stack gap={0}>
      <section className={classes.section}>
        <span className={classes.label}>Words in their sentence</span>
        <p className={classes.sentence}>
          {words?.words_before ? `${words.words_before} ` : ""}
          <strong>{graphic.spoken_text}</strong>
          {words?.words_after ? ` ${words.words_after}` : ""}
        </p>
        {item.overlay?.note ? (
          <Text size="sm" className={classes.wrap}>
            <Text span c="dimmed">
              Your note:{" "}
            </Text>
            {item.overlay.note}
          </Text>
        ) : (
          !item.ref.overlay && (
            <Text size="sm" c="dimmed" className={classes.wrap}>
              Planner&rsquo;s description: {graphic.description}
            </Text>
          )
        )}
        {item.overlay?.split && (
          <Text size="xs" c="dimmed">
            Drawn beside the evidence while both are on screen, and full screen on its own. The video shows the
            panel drawing.
          </Text>
        )}
      </section>

      <section className={classes.section}>
        <Group justify="space-between" gap="xs">
          <span className={classes.label}>Brief{brief ? ` v${brief.version}` : ""}</span>
          <Button
            size="compact-xs"
            variant="subtle"
            leftSection={<Icons.edit size={ICON_SIZE.inline} />}
            disabled={!context.available("editBrief")}
            onClick={() => context.decide("editBrief")}
          >
            Edit · E
          </Button>
        </Group>
        {brief ? (
          <BriefDetails brief={brief} withVersion={false} />
        ) : (
          <Text size="sm" c="dimmed">
            There is no brief yet.
          </Text>
        )}
      </section>

      {item.tries.length > 0 && (
        <section className={classes.section}>
          <span className={classes.label}>Tries</span>
          {item.tries.map((one, index) => (
            <div key={one.attempt.id} className={classes.tryRow}>
              <Group gap={6} wrap="nowrap">
                <Text size="sm" fw={500} className="tabular-nums">
                  {index + 1}. {one.label}
                </Text>
                {one.attempt.earlier && (
                  <Badge size="xs" variant="outline" color="gray">
                    earlier brief
                  </Badge>
                )}
                {one.attempt.note && (
                  <Text size="xs" c="dimmed" truncate maw={140} title={one.attempt.note}>
                    &ldquo;{one.attempt.note}&rdquo;
                  </Text>
                )}
              </Group>
              {one.inUse ? (
                <StatusBadge status="in_use" size="sm" detail={graphic.used?.because === "picked" ? "Your pick" : "The newest try that fits"} />
              ) : (
                <Button
                  size="compact-xs"
                  variant="default"
                  disabled={!context.available("useTry", index)}
                  title={one.attempt.misfit ?? (one.attempt.url === null ? "This try has no video." : undefined)}
                  onClick={() => context.decide("useTry", index)}
                >
                  Use · {index + 1}
                </Button>
              )}
            </div>
          ))}
          {graphic.pick !== null && (
            <Button size="compact-xs" variant="subtle" onClick={() => context.decide("useNewest")} style={{ alignSelf: "flex-start" }}>
              Use the newest instead of your pick
            </Button>
          )}
        </section>
      )}

      {checked && (
        <section className={classes.section}>
          <Disclosure
            label={
              failed.length > 0
                ? `Checks: ${failed.length} failed`
                : `Checks: all passed${warnings.length > 0 ? ` · ${warnings.length} ${warnings.length === 1 ? "warning" : "warnings"}` : ""}`
            }
            defaultOpened={failed.length > 0}
          >
            <Stack gap={6} pt={6}>
              {failed.map((text) => (
                <Text key={text} size="sm" c="red" className={classes.wrap}>
                  {text}
                </Text>
              ))}
              {component !== null && component.passed !== false && (
                <Text size="sm" c="dimmed">
                  {component.checked
                    ? `The component compiled and drew without errors${component.askedAgain ? " (after asking the model again)" : ""}.`
                    : `The component was not checked${component.reason ? `: ${component.reason}` : "."}`}
                </Text>
              )}
              {metrics !== null && metrics.checks.length > 0 && (
                <Group gap={4}>
                  {metrics.checks.map(([key, ok]) => (
                    <StatusBadge key={key} status={ok ? "done" : "failed"} label={CHECK_LABELS[key] ?? key} size="xs" />
                  ))}
                </Group>
              )}
              {warnings.map((warning) => (
                <Text key={warning} size="sm" c="orange" className={classes.wrap}>
                  {warning}
                </Text>
              ))}
            </Stack>
          </Disclosure>
        </section>
      )}

      {shown !== undefined && (
        <section className={classes.section}>
          <Disclosure label="Technical" title="The render's numbers, the model call, the code and the motion">
            <Stack gap="sm" pt={6}>
              <Text size="xs" c="dimmed">
                {shown.label} · {shown.engine.label}
              </Text>
              <GraphicsRenderMetrics
                render={{
                  metrics: shown.attempt.metrics,
                  warnings: [],
                  input_call: shown.attempt.input_call,
                  repeat_of: shown.attempt.rerender_of,
                }}
              />
              {shown.attempt.last_error !== null && (
                <Text size="xs" c="red" className={classes.wrap}>
                  {shown.attempt.last_error}
                </Text>
              )}
              {component !== null && (
                <Disclosure label="The code the model wrote">
                  <Code block style={{ maxHeight: 280, overflow: "auto" }}>
                    {component.code}
                  </Code>
                </Disclosure>
              )}
              {shown.engine.key === "generated_component" && shown.attempt.url !== null && (
                <GraphicsMotionEvents
                  key={shown.attempt.id}
                  source={{ kind: "attempt", projectId: context.projectId, attemptId: shown.attempt.id }}
                  traced={shown.attempt.traced}
                  traceError={shown.attempt.trace_error}
                  eventsCount={shown.attempt.events_count}
                  eventsError={shown.attempt.events_error}
                  onSeekFrame={context.seekFrame}
                />
              )}
            </Stack>
          </Disclosure>
        </section>
      )}
    </Stack>
  );
}
