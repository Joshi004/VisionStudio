import { Skeleton, Stack } from "@mantine/core";
import { useMatches } from "react-router";

import { useProject, type ProjectDetail } from "../../../api/projects";
import { EmptyState } from "../../../ui/EmptyState";
import { ErrorState } from "../../../ui/ErrorState";
import { projectIdOf } from "../../shell/routeHandle";
import { MarkInspector } from "./MarkInspector";
import { parseMarkId, type MarkRef } from "./markModel";
import { useMarkInspector } from "./useMarkInspector";
import { useStoryMarks } from "./useStoryMarks";

function Loaded({ project, markRef }: { project: ProjectDetail; markRef: MarkRef }) {
  const marks = useStoryMarks(project);
  const inspector = useMarkInspector();
  return <MarkInspector marks={marks} markRef={markRef} onOpen={inspector.open} onGone={inspector.close} />;
}

/**
 * The workspace inspector's body for a mark (`?item=mark:claim:c3`, UX-024). It loads the
 * project's marks itself (from the cache the mark-up already filled) and shows `MarkInspector`.
 */
export function MarkItemBody({ id }: { id: string; tab: string }) {
  const projectId = projectIdOf(useMatches());
  const project = useProject(projectId ?? 0);
  const markRef = parseMarkId(id);

  if (projectId === null || markRef === null) {
    return <EmptyState size="sm" title="This mark does not exist" description={`"${id}" names no mark of this project.`} />;
  }
  if (project.isError) {
    return (
      <ErrorState
        size="sm"
        title="Could not load the project"
        error={project.error}
        onRetry={project.refetch}
        retrying={project.isRefetching}
      />
    );
  }
  if (!project.data) {
    return (
      <Stack gap="sm">
        <Skeleton height={18} width={160} radius="sm" />
        <Skeleton height={64} radius="sm" />
        <Skeleton height={14} width="70%" radius="sm" />
      </Stack>
    );
  }
  return <Loaded project={project.data} markRef={markRef} />;
}
