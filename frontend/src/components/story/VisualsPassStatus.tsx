import { Button, Group, Paper, Popover, Stack, Text } from "@mantine/core";

import { describeError } from "../../api/errors";
import {
  useUpdateProject,
  type ProjectDetail,
  type ProjectUpdate,
} from "../../api/projects";
import { CopyField } from "../../ui/CopyField";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { StatusBadge } from "../../ui/status";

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

  const undecided = layers.filter((layer) => !project[FIELDS[layer]]).map((layer) => LABELS[layer].toLowerCase());

  return (
    <Paper withBorder p="xs" radius="sm">
      <Stack gap={6}>
        <Group gap="xs" justify="space-between" wrap="nowrap" align="flex-start">
          <Text size="xs" c="dimmed">
            {waiting
              ? `The run waits for the visuals pass to decide the ${listText(undecided)}: no shot is planned until then. You can also decide a layer here.`
              : "The visuals are decided. The run goes on with them."}
          </Text>
          {waiting && <HowToRun projectId={project.id} />}
        </Group>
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
                  <StatusBadge status="waiting" detail="Waits for the visuals pass, or for you to decide it here." />
                ) : count > 0 ? (
                  <>
                    <StatusBadge status="done" />
                    <Text size="xs" c="dimmed">
                      {count} {count === 1 ? one : many}
                    </Text>
                  </>
                ) : (
                  <StatusBadge status="off" label="None for this video" />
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
                        Use these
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

/** "evidence", "evidence and footage", "evidence, footage and graphics". */
function listText(items: string[]): string {
  if (items.length <= 1) {
    return items.join("");
  }
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** **How to run it**: the visuals pass is a Claude Code command; it is copied from here. */
function HowToRun({ projectId }: { projectId: number }) {
  return (
    <Popover width={340} position="bottom-end" withArrow shadow="md">
      <Popover.Target>
        <Button size="compact-xs" variant="subtle" leftSection={<Icons.info size={ICON_SIZE.inline} />}>
          How to run it
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="xs">
          <Text size="sm">
            The visuals pass runs in Claude Code, opened in the Vision AI STD folder. Paste this command there.
            It reviews the evidence, footage and graphics, asks you once, and decides each layer.
          </Text>
          <CopyField value={`/vision-visuals ${projectId}`} copyLabel="Copy the command" />
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
