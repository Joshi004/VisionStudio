import { useState, type ReactNode } from "react";
import { Badge, Button, Collapse, Menu, Text } from "@mantine/core";

import { isJobActive } from "../../../api/polling";
import type { SceneRenderState } from "../../../api/sceneRenders";
import type { SceneShotTakes } from "../../../api/shotTakes";
import { IconAction } from "../../../ui/IconAction";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { CostIcon } from "../../../ui/CostLine";
import { StatusBadge } from "../../../ui/status";
import { RUN_COST, useSceneRun } from "../sceneRun";
import { SceneRenderStatus, SceneVideo } from "../SceneRenderList";
import { sceneStripId, type ShotItem } from "./shotItems";
import { clipState } from "./takeRules";
import classes from "./takes.module.css";
import type { ShotTakesActions } from "./useShotTakesActions";

export type SceneStripProps = {
  projectId: number;
  scene: SceneShotTakes;
  /** Every shot of the scene (for its counts and "Regenerate failed shots"). */
  sceneItems: readonly ShotItem[];
  actions: ShotTakesActions;
  /** The scene's video (SCN-003), or undefined while it loads. */
  sceneRender: SceneRenderState | undefined;
  /** This scene is pushed to the front of the remote server's queue (SCN-002). */
  pushed: boolean;
  /** A scene request runs (push, render, generate): its words. */
  busy: string | null;
  onGenerateMissing: () => void;
  onPush: () => void;
  onStopPush: () => void;
  onRender: () => void;
  onCheckSilent: (count: number) => void;
  /** The scene the address points at (`?scene=`): tinted. */
  highlighted?: boolean;
  /** The shots shown (the storyboard's grid, or the list's rows). */
  children: ReactNode;
};

/**
 * One scene of the storyboard (UX-019): its shots in order under a header with the scene's
 * counts and the state of its video, and a ⋯ menu with Run this scene, Regenerate failed shots,
 * Generate missing, Push to front, Render scene and Check silent takes. The scene video unfolds
 * under the header.
 */
export function SceneStrip({
  projectId,
  scene,
  sceneItems,
  actions,
  sceneRender,
  pushed,
  busy,
  onGenerateMissing,
  onPush,
  onStopPush,
  onRender,
  onCheckSilent,
  highlighted = false,
  children,
}: SceneStripProps) {
  const label = `Scene ${scene.index}: ${scene.title}`;
  const run = useSceneRun(projectId, scene.id, label);
  const [videoOpen, setVideoOpen] = useState(false);
  const { total, by_status: byStatus, active, todo, lost } = scene.summary;
  const generated = byStatus.generated ?? 0;
  const outOfDate = byStatus.out_of_date ?? 0;
  const failedItems = sceneItems.filter((item) => clipState(item.entry) === "failed");
  const silentUnchecked = sceneItems.reduce(
    (sum, item) => sum + item.entry.takes.filter((take) => take.can_audit_speech).length,
    0,
  );
  const hasVideo = (sceneRender?.renders.length ?? 0) > 0;
  const rendering = isJobActive(sceneRender?.job);

  return (
    <section id={sceneStripId(scene.id)} className={classes.strip} data-highlighted={highlighted || undefined} aria-label={label}>
      <header className={classes.stripHead}>
        <span className={classes.stripIndex}>{scene.index}</span>
        <Text component="h3" className={classes.stripTitle}>
          {scene.title}
        </Text>
        <span className={classes.stripBadges}>
          <Badge variant="light" color="gray">
            {generated} of {total} done
          </Badge>
          {active > 0 && <StatusBadge status="running" label={`${active} being made`} />}
          {lost > 0 && (
            <StatusBadge
              status="problem"
              label={`${lost} lost`}
              detail="The remote server no longer knows these jobs. Resubmit or cancel them on the Activity page."
            />
          )}
          {outOfDate > 0 && <StatusBadge status="out_of_date" label={`${outOfDate} out of date`} />}
          {failedItems.length > 0 && <StatusBadge status="failed" label={`${failedItems.length} failed`} />}
          {pushed && <StatusBadge status="queued" label="Pushed to the front" />}
          {sceneRender !== undefined && <SceneRenderStatus scene={sceneRender} />}
        </span>
        <span className={classes.stripActions}>
          {busy !== null && (
            <Text size="xs" c="dimmed">
              {busy}…
            </Text>
          )}
          {hasVideo && (
            <Button
              size="compact-sm"
              variant="subtle"
              leftSection={<Icons.play size={ICON_SIZE.inline} />}
              onClick={() => setVideoOpen((value) => !value)}
              aria-expanded={videoOpen}
            >
              {videoOpen ? "Hide the scene video" : "Scene video"}
            </Button>
          )}
          <Menu position="bottom-end" withinPortal shadow="md">
            <Menu.Target>
              <IconAction icon={Icons.moreActions} label={`More for scene ${scene.index}`} variant="default" />
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item
                leftSection={<Icons.run size={ICON_SIZE.inline} />}
                rightSection={<CostIcon cost={RUN_COST} size={12} />}
                disabled={run.blocked !== null || run.pending}
                onClick={run.runMissing}
              >
                Run this scene…
              </Menu.Item>
              <Menu.Item
                leftSection={<Icons.regenerate size={ICON_SIZE.inline} />}
                rightSection={
                  failedItems.length > 0 ? (
                    <CostIcon cost={{ remoteJobs: failedItems.length, remoteUnit: "clip" }} size={12} />
                  ) : undefined
                }
                disabled={failedItems.length === 0 || busy !== null}
                onClick={() =>
                  void actions.generateMany(
                    failedItems,
                    `Regenerate the ${failedItems.length} failed ${failedItems.length === 1 ? "shot" : "shots"} of scene ${scene.index}?`,
                  )
                }
              >
                Regenerate failed shots ({failedItems.length})
              </Menu.Item>
              <Menu.Item
                leftSection={<Icons.generate size={ICON_SIZE.inline} />}
                rightSection={todo > 0 ? <CostIcon cost={{ remoteJobs: todo, remoteUnit: "clip" }} size={12} /> : undefined}
                disabled={todo === 0 || busy !== null}
                onClick={onGenerateMissing}
              >
                Generate missing ({todo})…
              </Menu.Item>
              <Menu.Divider />
              <Menu.Item
                leftSection={<Icons.moveUp size={ICON_SIZE.inline} />}
                disabled={busy !== null}
                onClick={pushed ? onStopPush : onPush}
              >
                {pushed ? "Stop pushing to the front" : "Push to the front of the queue"}
                <Text size="xs" c="dimmed">
                  {pushed
                    ? "Its clips go back to their place in story order"
                    : "Its clips are sent first; starts no clip"}
                </Text>
              </Menu.Item>
              <Menu.Item
                leftSection={<Icons.render size={ICON_SIZE.inline} />}
                disabled={busy !== null || rendering || sceneRender === undefined || !sceneRender.can_render}
                onClick={onRender}
              >
                Render scene
                <Text size="xs" c="dimmed">
                  {sceneRender?.blocked_reason ?? "A placeholder for each shot with no clip; no remote server time"}
                </Text>
              </Menu.Item>
              {silentUnchecked > 0 && (
                <Menu.Item
                  leftSection={<Icons.speech size={ICON_SIZE.inline} />}
                  rightSection={<CostIcon cost={{ remoteJobs: silentUnchecked, remoteUnit: "transcription" }} size={12} />}
                  disabled={busy !== null}
                  onClick={() => onCheckSilent(silentUnchecked)}
                >
                  Check silent takes ({silentUnchecked})…
                </Menu.Item>
              )}
              {run.remakeSteps.length > 0 && (
                <Menu.Sub position="left-start">
                  <Menu.Sub.Target>
                    <Menu.Sub.Item leftSection={<Icons.regenerate size={ICON_SIZE.inline} />} disabled={run.blocked !== null || run.pending}>
                      Regenerate the scene from…
                    </Menu.Sub.Item>
                  </Menu.Sub.Target>
                  <Menu.Sub.Dropdown>
                    {run.remakeSteps.map((step) => (
                      <Menu.Item key={step.key} onClick={() => run.askRemake(step)}>
                        {step.label}
                      </Menu.Item>
                    ))}
                  </Menu.Sub.Dropdown>
                </Menu.Sub>
              )}
            </Menu.Dropdown>
          </Menu>
        </span>
      </header>
      {hasVideo && sceneRender !== undefined && (
        <Collapse expanded={videoOpen}>
          {videoOpen && (
            <div className={classes.stripVideo}>
              <SceneVideo scene={sceneRender} />
            </div>
          )}
        </Collapse>
      )}
      {children}
      {run.dialog}
    </section>
  );
}
