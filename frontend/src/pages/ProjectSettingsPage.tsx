import { Skeleton, Stack, Title } from "@mantine/core";
import { useParams } from "react-router";

import { ApiError, describeError } from "../api/errors";
import { isValidProjectId, useProject, useUpdateProject } from "../api/projects";
import { ErrorState } from "../ui/ErrorState";
import { SkeletonCards } from "../ui/Skeletons";
import { ProjectSettingsForm } from "../components/projects/ProjectSettingsForm";
import { settingsKey } from "../components/projects/settingsDraft";
import { ProjectNotFound } from "../components/projects/ProjectNotFound";
import { usePageTitle } from "../hooks/usePageTitle";
import { BackLink } from "../ui/BackLink";

export function ProjectSettingsPage() {
  const params = useParams();
  const projectId = Number(params.projectId);
  const { data: project, isLoading, isError, error, refetch, isRefetching } =
    useProject(projectId);
  const update = useUpdateProject(projectId);

  const notFound =
    !isValidProjectId(projectId) || (error instanceof ApiError && error.status === 404);
  usePageTitle(...(notFound ? ["Project not found"] : ["Project settings", project?.name]));

  if (notFound) {
    return <ProjectNotFound />;
  }

  return (
    <Stack gap="md" maw={820}>
      <BackLink to={`/projects/${projectId}`}>Back to the project</BackLink>

      {isLoading && (
        <Stack gap="md">
          <Skeleton height={28} width={320} radius="md" />
          <SkeletonCards count={3} cols={1} lines={4} />
        </Stack>
      )}

      {isError && (
        <ErrorState
          title="Could not load the project"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}

      {project && (
        <>
          <Title order={2}>Settings: {project.name}</Title>
          <ProjectSettingsForm
            key={settingsKey(project)}
            project={project}
            isSaving={update.isPending}
            isSaved={update.isSuccess}
            error={update.isError ? describeError(update.error) : null}
            onEdit={update.reset}
            onSave={(changes) => update.mutate(changes)}
          />
        </>
      )}
    </Stack>
  );
}
