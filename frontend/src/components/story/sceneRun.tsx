import { useState } from "react";
import { Button, Group, Modal, Stack, Text } from "@mantine/core";

import { ApiError, describeError } from "../../api/errors";
import { useRunScene, useStoryPipelineState } from "../../api/storyPipeline";
import { confirmThen } from "../../ui/confirmAction";
import { CostLine } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";

/**
 * A scene run is one paid model job: how many calls (and clips on the remote server) it makes
 * depends on what the scene is missing, so no count is known before it runs.
 */
export const RUN_COST: Cost = { paidJobs: 1 };

/** What the dialog is asking or telling about. */
type Question =
  | { kind: "remake"; stepKey: string; stepLabel: string }
  // The server refused because the run would replace what the owner chose or wrote.
  | { kind: "consent"; remakeFrom: string | null; message: string }
  | { kind: "error"; message: string };

/**
 * The scene run's flow (SCN-004), for a button (`RunSceneButton`) or a scene's ⋯ menu (UX-019's
 * `SceneStrip`): whether it can start, "Run this scene" (asks with the cost), "Regenerate from…"
 * a step (asks in the dialog), and the dialog to render.
 */
export function useSceneRun(projectId: number, sceneId: string, sceneLabel: string) {
  const pipeline = useStoryPipelineState(projectId).data;
  const run = useRunScene(projectId);
  const [question, setQuestion] = useState<Question | null>(null);

  const blocked =
    pipeline === undefined
      ? "Loading..."
      : pipeline.can_start
        ? null
        : (pipeline.start_block ?? "A run cannot start now.");

  function start(remakeFrom: string | null, confirmOverwrite: boolean) {
    run.mutate(
      { sceneId, remakeFrom, confirmOverwrite },
      {
        onSuccess: () => setQuestion(null),
        onError: (error) =>
          setQuestion(
            error instanceof ApiError && error.status === 409
              ? { kind: "consent", remakeFrom, message: error.message }
              : { kind: "error", message: describeError(error) },
          ),
      },
    );
  }

  const runMissing = () =>
    confirmThen(
      {
        title: `Run ${sceneLabel}?`,
        body: "Makes only what this scene is missing or has out of date, then renders the scene. Its clips are made on the remote server, at the front of the queue. How many calls and clips depends on what is missing.",
        cost: RUN_COST,
        confirmLabel: "Run this scene",
      },
      () => start(null, false),
    );
  const askRemake = (step: { key: string; label: string }) =>
    setQuestion({ kind: "remake", stepKey: step.key, stepLabel: step.label });

  const dialog = (
    <Modal
      opened={question !== null}
      onClose={() => setQuestion(null)}
      title={
        question?.kind === "remake"
          ? `Regenerate ${sceneLabel}?`
          : question?.kind === "consent"
            ? "This would replace what you wrote"
            : "Could not run the scene"
      }
      centered
    >
      {question?.kind === "remake" && (
        <Stack gap="sm">
          <Text size="sm">
            {sceneLabel} is regenerated from the step “{question.stepLabel}”:
            every target of this scene in that step gets a new version, then
            everything after it that this makes out of date is made again,
            and the scene is rendered. Its clips are made on the remote server.
            Earlier clips and renders stay until new ones replace them.
          </Text>
          <CostLine cost={RUN_COST} />
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={() => setQuestion(null)}>
              Cancel
            </Button>
            <Button
              loading={run.isPending}
              onClick={() => start(question.stepKey, false)}
            >
              Regenerate
            </Button>
          </Group>
        </Stack>
      )}
      {question?.kind === "consent" && (
        <Stack gap="sm">
          <Text size="sm">{question.message}</Text>
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={() => setQuestion(null)}>
              Cancel
            </Button>
            <Button
              loading={run.isPending}
              onClick={() => start(question.remakeFrom, true)}
            >
              Allow overwrite and run
            </Button>
          </Group>
        </Stack>
      )}
      {question?.kind === "error" && (
        <Stack gap="sm">
          <Text size="sm">{question.message}</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setQuestion(null)}>
              Close
            </Button>
          </Group>
        </Stack>
      )}
    </Modal>
  );
  return {
    blocked,
    pending: run.isPending,
    remakeSteps: pipeline?.remake_steps ?? [],
    runMissing,
    askRemake,
    dialog,
  };
}

