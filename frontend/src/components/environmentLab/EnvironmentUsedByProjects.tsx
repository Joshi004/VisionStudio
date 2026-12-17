import { useState } from "react";
import { Anchor, Badge, Button, Group, Loader, Stack, Text } from "@mantine/core";
import { Link } from "react-router";

import { useAdoptEnvironmentVersion, useEnvironmentProjects } from "../../api/environmentLinks";
import { AdoptVersionDialog } from "../characterLab/AdoptVersionDialog";
import { ErrorState } from "../../ui/ErrorState";

/**
 * The story projects that use one environment, each with the version it pins. A pin never moves
 * because of an edit made here, so a project can be several versions behind. **Adopt** lets the
 * user choose which projects move to the newest version (PHASE-042): projects without a final
 * video are ticked by default, and only the pins move. The version needs a picture.
 */
export function EnvironmentUsedByProjects({
  environmentId,
  name,
}: {
  environmentId: number;
  name: string;
}) {
  const usage = useEnvironmentProjects(environmentId);
  const adopt = useAdoptEnvironmentVersion(environmentId);
  const [dialogOpen, setDialogOpen] = useState(false);

  const projects = usage.data ?? [];
  const newest = projects.find((project) => project.newest_version !== null)?.newest_version;
  const anyBehind = projects.some((project) => project.newer_version_available);

  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Text size="sm" fw={600}>
          Used by projects
        </Text>
        {anyBehind && newest != null && (
          <Button size="compact-xs" variant="light" onClick={() => setDialogOpen(true)}>
            Adopt v{newest}...
          </Button>
        )}
      </Group>
      {newest != null && (
        <AdoptVersionDialog
          opened={dialogOpen}
          onClose={() => setDialogOpen(false)}
          what="environment"
          name={name}
          newestVersion={newest}
          projects={projects}
          onAdopt={(projectIds) => adopt.mutateAsync({ version: newest, projectIds })}
        />
      )}
      {usage.isLoading && <Loader size="xs" />}
      {usage.isError && (
        <ErrorState
          size="sm"
          title="Could not load the projects"
          error={usage.error}
          onRetry={() => void usage.refetch()}
          retrying={usage.isRefetching}
        />
      )}
      {usage.data?.length === 0 && (
        <Text size="xs" c="dimmed">
          No project uses this environment yet. A story project links it from its list of
          environments.
        </Text>
      )}
      {usage.data?.map((project) => (
        <Group key={`${project.project_id}:${project.discovery_id}`} gap="xs">
          <Anchor component={Link} to={`/projects/${project.project_id}`} size="sm" fw={500}>
            {project.project_name}
          </Anchor>
          <Text size="xs" c="dimmed">
            as {project.discovery_id}
          </Text>
          <Badge variant="light" title="The version of this environment the project uses">
            pins v{project.pinned_version}
          </Badge>
          {project.newer_version_available && (
            <Badge
              variant="light"
              color="yellow"
              title="The project keeps the pinned version until it adopts the newer one."
            >
              v{project.newest_version} is newer
            </Badge>
          )}
        </Group>
      ))}
    </Stack>
  );
}
