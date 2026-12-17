import { Suspense, useEffect, useMemo, useState } from "react";
import { Button, Skeleton, Stack } from "@mantine/core";
import { Link, useNavigate } from "react-router";

import { usePipelineBoard, type BoardStep } from "../../api/pipelineBoard";
import type { ProjectDetail } from "../../api/projects";
import { stepHelp, warnMissingStepHelp } from "../../help";
import { Icons } from "../../ui/icons";
import { SkeletonRows } from "../../ui/Skeletons";
import { StepChromeContext, StepHeader, type StepChrome, type StepNote } from "../../ui/step";
import { ProjectPanelsContext, type ProjectPanels } from "../story/projectPanels";
import { GROUP_ICONS, WORKSPACE_ITEMS, stepPath, workspaceLabel } from "./boardSteps";
import { stepDetail, stepStatus } from "./railModel";
import { StepPanel } from "./StepPanel";

type BoardStepDetailProps = {
  project: ProjectDetail;
  /** The open step or project item. */
  stepKey: string;
  /** The board's row for that step, when the board has loaded and the key is a step. */
  step: BoardStep | undefined;
};

/**
 * The open step in the workspace's content area (§4.9): the `StepHeader` (the step's one name,
 * status, progress, "updated n s ago", the panel's actions, the summary and "About this step",
 * the notes folded, and what blocks it), then the step's panel, loaded only now. The panel hands
 * its actions and notes up to the header through `StepChromeContext` (see `PanelHeader`).
 */
export function BoardStepDetail({ project, stepKey, step }: BoardStepDetailProps) {
  const navigate = useNavigate();
  // The same query as the page's, so no request is added: it names the steps this one waits for.
  const board = usePipelineBoard(project.id);
  const steps = board.data?.steps;

  // Panels that ask to show another step (the review point does) move the selection here.
  const panels = useMemo<ProjectPanels>(
    () => ({
      isOpen: () => true,
      setOpen: () => undefined,
      openPanel: (key) => void navigate(stepPath(project.id, key)),
    }),
    [navigate, project.id],
  );

  const [actionsTarget, setActionsTarget] = useState<HTMLDivElement | null>(null);
  const [notesTarget, setNotesTarget] = useState<HTMLDivElement | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [panelBlocked, setBlocked] = useState<string | null>(null);
  const [notesClaimed, setNotesClaimed] = useState(false);
  const noteTexts = step?.notes ?? [];
  const noteKey = noteTexts.join("\n");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the texts, not the array, decide
  const boardNotes = useMemo<StepNote[]>(() => noteTexts.map((text) => ({ text })), [noteKey]);
  const chrome = useMemo<StepChrome>(
    () => ({ actionsTarget, notesTarget, setUpdatedAt, setBlocked, boardNotes, setNotesClaimed }),
    [actionsTarget, notesTarget, boardNotes],
  );

  useEffect(() => {
    if (steps) {
      warnMissingStepHelp([...WORKSPACE_ITEMS.map((item) => item.key), ...steps.map((row) => row.key)]);
    }
  }, [steps]);

  const item = WORKSPACE_ITEMS.find((entry) => entry.key === stepKey);
  const name = step?.label ?? item?.label;
  // While the board loads, the title's place holds a skeleton, never the raw step key (UX-031).
  const title =
    name ??
    (board.isLoading ? <Skeleton height={22} width={220} radius="sm" aria-label="Loading the step" /> : stepKey);
  const icon = item?.icon ?? (step ? GROUP_ICONS[step.group] : undefined);
  const help = stepHelp(stepKey);
  const labelOf = (key: string) => workspaceLabel(key, steps) ?? key;
  const status = step ? stepStatus(step) : null;
  const progress = step ? stepDetail(step, labelOf) : "";

  // A reason the step cannot go on: the panel's own words first, else the board's.
  const blocked = panelBlocked ?? step?.blocked_reason ?? null;
  const waitsFor = step && status === "waiting" ? step.blocked_by[0] : undefined;

  return (
    <ProjectPanelsContext.Provider value={panels}>
      <StepHeader
        title={title}
        icon={icon}
        status={status}
        progress={progress || undefined}
        updatedAt={updatedAt}
        summary={help?.summary || undefined}
        about={help?.about || undefined}
        actionsRef={setActionsTarget}
        notes={notesClaimed ? [] : boardNotes}
        notesRef={setNotesTarget}
        blocked={blocked}
        blockedAction={
          blocked && waitsFor ? (
            <Button
              component={Link}
              to={stepPath(project.id, waitsFor)}
              variant="default"
              size="xs"
              rightSection={<Icons.arrowRight size={14} />}
              style={{ flexShrink: 0 }}
            >
              Open {labelOf(waitsFor)}
            </Button>
          ) : undefined
        }
      />
      <StepChromeContext.Provider value={chrome}>
        <Suspense key={stepKey} fallback={<PanelSkeleton />}>
          <StepPanel stepKey={stepKey} project={project} />
        </Suspense>
      </StepChromeContext.Provider>
    </ProjectPanelsContext.Provider>
  );
}

/** While the step's panel loads: the shape of a list. */
function PanelSkeleton() {
  return (
    <Stack gap="sm">
      <Skeleton height={36} radius="md" width="40%" />
      <SkeletonRows count={6} />
    </Stack>
  );
}
