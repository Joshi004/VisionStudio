import { Button, Menu, Text } from "@mantine/core";

import { CostIcon } from "../../ui/CostLine";
import { RUN_COST, useSceneRun } from "./sceneRun";

type RunSceneButtonProps = {
  projectId: number;
  sceneId: string;
  /** How the scene is named in the questions, for example "Scene 3: The cellar". */
  sceneLabel: string;
};

/**
 * "Run this scene" on a scene's own buttons (SCN-004): one click makes or remakes the scene from
 * start to finish (only its own targets, plus whatever story-wide work is missing), ends with a
 * render of the scene, and puts the scene at the front of the remote server's queue. Both ask
 * first, with the cost (§4.12), because they spend model calls and remote-server time. A run that
 * would replace what the owner wrote asks once more, with the server's own message; that
 * question is not red, because the owner's versions stay (D-11).
 */
export function RunSceneButton({ projectId, sceneId, sceneLabel }: RunSceneButtonProps) {
  const flow = useSceneRun(projectId, sceneId, sceneLabel);
  return (
    <>
      <Menu position="bottom-end" withinPortal>
        <Menu.Target>
          <Button
            size="compact-sm"
            variant="default"
            loading={flow.pending}
            disabled={flow.blocked !== null}
            rightSection={<CostIcon cost={RUN_COST} size={12} />}
            title={
              flow.blocked ??
              "Makes what this scene is missing or has out of date, renders the scene and puts it at the front of the remote server's queue. Opens a menu to regenerate it from a step."
            }
          >
            Run this scene
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item onClick={flow.runMissing}>
            Run this scene
            <Text size="xs" c="dimmed">
              Only what is missing or out of date
            </Text>
          </Menu.Item>
          <Menu.Label>Regenerate from…</Menu.Label>
          {flow.remakeSteps.map((step) => (
            <Menu.Item key={step.key} onClick={() => flow.askRemake(step)}>
              {step.label}
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>
      {flow.dialog}
    </>
  );
}
