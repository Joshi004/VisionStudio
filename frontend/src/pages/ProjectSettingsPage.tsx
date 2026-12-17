import { Stack } from "@mantine/core";
import { useParams } from "react-router";

import { ApiError } from "../api/errors";
import { isValidProjectId, useProject, useUpdateProject } from "../api/projects";
import { ErrorState } from "../ui/ErrorState";
import { notify } from "../ui/notify";
import { PageHeader } from "../ui/PageHeader";
import { SkeletonCards } from "../ui/Skeletons";
import { ProjectSettingsForm } from "../components/projects/ProjectSettingsForm";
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
    <Stack gap="lg">
      <PageHeader
        title="Project settings"
        description={project?.name}
        loading={isLoading}
      />

      {isLoading && <SkeletonCards count={4} cols={1} lines={4} />}

      {isError && (
        <ErrorState
          title="Could not load the project"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}

      {project && (
        // Not keyed by the saved values: the form keeps an unsaved draft when they change
        // elsewhere, and offers the newer version (UX-012, `useFormDraft`).
        <ProjectSettingsForm
          project={project}
          isSaving={update.isPending}
          saveError={update.isError ? update.error : null}
          onEdit={update.reset}
          onSave={async (changes) => {
            const saved = await update.mutateAsync(changes);
            notify.success("Settings saved.");
            return saved;
          }}
        />
      )}
    </Stack>
  );
}
