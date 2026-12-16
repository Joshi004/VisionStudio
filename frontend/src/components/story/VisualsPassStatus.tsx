import { Badge, Button, Group, Paper, Stack, Text } from "@mantine/core";

import { describeError } from "../../api/errors";
import {
  useUpdateProject,
  type ProjectDetail,
  type ProjectUpdate,
} from "../../api/projects";

type Layer = "evidence" | "footage" | "graphics";

type Props = {
  project: ProjectDetail;
  /** The items of each layer the project has, or null for a layer it does not have. */
  counts: Record<Layer, number | null>;
};

const FIELDS: Record<
  Layer,
  "evidence_decided" | "footage_decided" | "graphics_decided"
> = {
  evidence: "evidence_decided",
  footage: "footage_decided",
  graphics: "graphics_decided",
};

const LABELS: Record<Layer, string> = {
  evidence: "Evidence",
  footage: "Footage",
  graphics: "Graphics",
};

const UNITS: Record<Layer, [string, string]> = {
  evidence: ["claim", "claims"],
  footage: ["mark", "marks"],
  graphics: ["graphic", "graphics"],
};

/**
 * VIS-009: with AI suggestions off, the run waits for the visuals pass. Each layer shows whether
 * it is decided; until it is, no shot of the project is planned. The visuals agent's apply
 * decides the layers it set. Here the owner decides one by hand (Done), decides it has none
 * (None for this video), or opens it again (Reopen).
 */
export function VisualsPassStatus({ project, counts }: Props) {
  const update = useUpdateProject(project.id);
  const layers = (Object.keys(FIELDS) as Layer[]).filter(
    (layer) => counts[layer] !== null,
  );
  if (project.ai_suggestions || layers.length === 0) {
    return null;
  }
  const waiting = layers.some((layer) => !project[FIELDS[layer]]);

  const decide = (layer: Layer, value: boolean) => {
    const body: ProjectUpdate = { [FIELDS[layer]]: value };
    update.mutate(body);
  };

  return (
    <Paper withBorder p="xs" radius="sm">
      <Stack gap={6}>
        <Text size="xs" c="dimmed">
          {waiting
            ? `The run waits for the visuals pass: no shot is planned until each layer is decided. Run /vision-visuals ${project.id}, or decide a layer here.`
            : "The visuals are decided. The run goes on with them."}
        </Text>
        {layers.map((layer) => {
          const count = counts[layer] ?? 0;
          const decided = project[FIELDS[layer]];
          const [one, many] = UNITS[layer];
          return (
            <Group key={layer} gap="xs" justify="space-between" wrap="nowrap">
              <Group gap="xs" wrap="nowrap">
                <Text size="sm" fw={600} w={70}>
                  {LABELS[layer]}
                </Text>
                {!decided ? (
                  <Badge color="yellow" variant="light">
                    Waiting for the visuals pass
                  </Badge>
                ) : count > 0 ? (
                  <Badge color="teal" variant="light">
                    Set · {count} {count === 1 ? one : many}
                  </Badge>
                ) : (
                  <Badge color="gray" variant="light">
                    None for this video
                  </Badge>
                )}
              </Group>
              <Group gap={6} wrap="nowrap">
                {!decided ? (
                  <>
                    {count > 0 && (
                      <Button
                        size="compact-xs"
                        variant="default"
                        loading={update.isPending}
                        onClick={() => decide(layer, true)}
                        title={`Keep the ${count} ${count === 1 ? one : many} marked here and let the run go on with them.`}
                      >
                        Done
                      </Button>
                    )}
                    {count === 0 && (
                      <Button
                        size="compact-xs"
                        variant="default"
                        loading={update.isPending}
                        onClick={() => decide(layer, true)}
                        title={`This video has no ${layer}: the run goes on without waiting for it.`}
                      >
                        None for this video
                      </Button>
                    )}
                  </>
                ) : (
                  <Button
                    size="compact-xs"
                    variant="subtle"
                    loading={update.isPending}
                    onClick={() => decide(layer, false)}
                    title="Wait for the visuals pass again. Shots already planned are kept."
                  >
                    Reopen
                  </Button>
                )}
              </Group>
            </Group>
          );
        })}
        {update.isError && (
          <Text size="xs" c="red">
            {describeError(update.error)}
          </Text>
        )}
      </Stack>
    </Paper>
  );
}
