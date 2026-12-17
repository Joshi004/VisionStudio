import { Suspense, useMemo } from "react";
import { Group, Loader, Stack, Text, Title } from "@mantine/core";
import { useNavigate } from "react-router";

import type { BoardStep } from "../../api/pipelineBoard";
import type { ProjectDetail } from "../../api/projects";
import { ProjectPanelsContext, type ProjectPanels } from "../story/projectPanels";
import { WORKSPACE_ITEMS, stepPath } from "./boardSteps";
import { StatusBadge, toStatus } from "../../ui/status";
import { StepPanel } from "./StepPanel";

type BoardStepDetailProps = {
  project: ProjectDetail;
  /** The open step or project item. */
  stepKey: string;
  /** The board's row for that step, when the board has loaded and the key is a step. */
  step: BoardStep | undefined;
};

/**
 * The open step in the workspace's content area: the existing stage panel, loaded only now. Its own requests start when it is shown and stop when another step is opened.
 */
export function BoardStepDetail({ project, stepKey, step }: BoardStepDetailProps) {
  const navigate = useNavigate();

  // Panels that ask to show another step (the review point does) move the selection here.
  const panels = useMemo<ProjectPanels>(
    () => ({
      isOpen: () => true,
      setOpen: () => undefined,
      openPanel: (key) => void navigate(stepPath(project.id, key)),
    }),
    [navigate, project.id],
  );

  const title =
    step?.label ?? WORKSPACE_ITEMS.find((item) => item.key === stepKey)?.label ?? stepKey;
  const status = step !== undefined ? toStatus(step.status, "board") : null;

  return (
    <ProjectPanelsContext.Provider value={panels}>
      <Stack gap="sm">
        <Group gap="sm">
          <Title order={3}>{title}</Title>
          {status !== null && <StatusBadge status={status} size="md" />}
        </Group>
        {step?.notes.map((note) => (
          <Text key={note} size="sm" c="dimmed">
            {note}
          </Text>
        ))}
        <Suspense key={stepKey} fallback={<Loader size="sm" />}>
          <StepPanel stepKey={stepKey} project={project} />
        </Suspense>
      </Stack>
    </ProjectPanelsContext.Provider>
  );
}
