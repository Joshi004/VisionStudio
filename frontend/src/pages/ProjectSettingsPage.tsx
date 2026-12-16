import { Anchor, Loader, Stack, Title } from "@mantine/core";
import { Link, useParams } from "react-router";

import { ApiError, describeError } from "../api/errors";
import { isValidProjectId, useProject, useUpdateProject } from "../api/projects";
import { LoadError } from "../components/common/LoadError";
import { ProjectSettingsForm } from "../components/projects/ProjectSettingsForm";
import { settingsKey } from "../components/projects/settingsDraft";
import { ProjectNotFound } from "../components/projects/ProjectNotFound";
import { usePageTitle } from "../hooks/usePageTitle";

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
      <Anchor component={Link} to={`/projects/${projectId}`} size="sm">
        ← Back to the project
      </Anchor>

      {isLoading && <Loader size="sm" />}

      {isError && (
        <LoadError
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
