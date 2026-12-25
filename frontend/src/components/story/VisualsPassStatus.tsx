import { Button, Menu, Popover, Stack, Text } from "@mantine/core";

import { describeError } from "../../api/errors";
import {
  useUpdateProject,
  type ProjectDetail,
  type ProjectUpdate,
} from "../../api/projects";
import { CopyField } from "../../ui/CopyField";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { StatusDot } from "../../ui/StatusBadge";
import classes from "./markup/markup.module.css";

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
 * VIS-009: with AI suggestions off, the run waits for the visuals pass. On one line, each layer
 * shows whether it is decided; until it is, no shot of the project is planned. The visuals
 * agent's apply decides the layers it set. Each layer's menu decides it by hand (**Use these**),
 * decides it has none (**None for this video**), or opens it again (**Reopen**).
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
    <div className={classes.visuals}>
      <span className={classes.stripLabel} title={waiting ? "No shot is planned until every layer is decided." : undefined}>
        {waiting ? "The run waits for the visuals pass" : "Visuals decided"}
      </span>
      {layers.map((layer) => {
        const count = counts[layer] ?? 0;
        const decided = project[FIELDS[layer]];
        const [one, many] = UNITS[layer];
        const summary = !decided
          ? "waiting"
          : count > 0
            ? `${count} ${count === 1 ? one : many}`
            : "none";
        return (
          <Menu key={layer} position="bottom-end" withinPortal shadow="md">
            <Menu.Target>
              <Button
                size="compact-xs"
                variant="default"
                loading={update.isPending && update.variables !== undefined && FIELDS[layer] in update.variables}
                leftSection={<StatusDot status={decided ? (count > 0 ? "done" : "off") : "waiting"} />}
                rightSection={<Icons.menu size={ICON_SIZE.badge} />}
              >
                {LABELS[layer]} · {summary}
              </Button>
            </Menu.Target>
            <Menu.Dropdown>
              {!decided ? (
                <Menu.Item onClick={() => decide(layer, true)}>
                  <Text size="sm">{count > 0 ? "Use these" : "None for this video"}</Text>
                  <Text size="xs" c="dimmed">
                    {count > 0
                      ? `Keep the ${count} ${count === 1 ? one : many} marked here and let the run go on.`
                      : `This video has no ${LABELS[layer].toLowerCase()}: the run goes on without it.`}
                  </Text>
                </Menu.Item>
              ) : (
                <Menu.Item onClick={() => decide(layer, false)}>
                  <Text size="sm">Reopen</Text>
                  <Text size="xs" c="dimmed">
                    Wait for the visuals pass again. Shots already planned are kept.
                  </Text>
                </Menu.Item>
              )}
            </Menu.Dropdown>
          </Menu>
        );
      })}
      {waiting && <HowToRun projectId={project.id} />}
      {update.isError && (
        <Text size="xs" c="red">
          Not saved: {describeError(update.error)}
        </Text>
      )}
    </div>
  );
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
