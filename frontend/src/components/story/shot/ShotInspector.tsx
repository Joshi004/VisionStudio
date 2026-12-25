import { Badge, Group, Text } from "@mantine/core";

import { formatSeconds } from "../../../format";
import { EmptyState } from "../../../ui/EmptyState";
import { IconAction } from "../../../ui/IconAction";
import { Icons } from "../../../ui/icons";
import { SkeletonRows } from "../../../ui/Skeletons";
import { StatusBadge } from "../../../ui/status";
import { useProjectIdParam } from "../../entities/entityTabs";
import { SHOT_TYPE } from "../shotPlanFormat";
import { shotLabel } from "../takes/takeRules";
import { ShotChecksTab } from "./ShotChecksTab";
import { ShotDefinitionTab } from "./ShotDefinitionTab";
import { parseShotRef, useShotOpener, type ShotRef, type ShotTab } from "./shotItem";
import { ShotOverviewTab } from "./ShotOverviewTab";
import { ShotPromptTab } from "./ShotPromptTab";
import { ShotReferencesTab } from "./ShotReferencesTab";
import { ShotRequestTab } from "./ShotRequestTab";
import { ShotTakesTab } from "./ShotTakesTab";
import classes from "./shot.module.css";
import { useShotPlan } from "./useShotData";

/**
 * The inspector's body for `shot:<scene>/<shot>` (UX-020): one shot with its plan, definition,
 * references, request, prompt, takes and checks, where the six shot steps each showed one part.
 * Loaded when a shot is first opened.
 */
export function ShotInspectorBody({ id, tab }: { id: string; tab: string }) {
  const projectId = useProjectIdParam();
  const ref = parseShotRef(id);
  if (ref === null) {
    return <EmptyState size="sm" title="This shot does not exist" description={`"${id}" does not name a scene and a shot.`} />;
  }
  return <ShotBody key={id} projectId={projectId} shotRef={ref} tab={tab as ShotTab} />;
}

function ShotBody({ projectId, shotRef, tab }: { projectId: number; shotRef: ShotRef; tab: ShotTab }) {
  const plan = useShotPlan(projectId, shotRef);
  if (plan.isLoading) {
    return <SkeletonRows count={5} />;
  }
  if (plan.scene !== null && plan.shot === null && plan.scene.shots !== null) {
    return (
      <EmptyState
        size="sm"
        title="This shot is no longer in the plan"
        description={`Scene ${plan.scene.index} has ${plan.count} ${plan.count === 1 ? "shot" : "shots"} now.`}
      />
    );
  }
  return (
    <div className={classes.body}>
      <ShotHead projectId={projectId} shotRef={shotRef} tab={tab} />
      <TabBody projectId={projectId} shotRef={shotRef} tab={tab} />
    </div>
  );
}

function TabBody({ projectId, shotRef, tab }: { projectId: number; shotRef: ShotRef; tab: ShotTab }) {
  switch (tab) {
    case "definition":
      return <ShotDefinitionTab projectId={projectId} shotRef={shotRef} />;
    case "references":
      return <ShotReferencesTab projectId={projectId} shotRef={shotRef} />;
    case "request":
      return <ShotRequestTab projectId={projectId} shotRef={shotRef} />;
    case "prompt":
      return <ShotPromptTab projectId={projectId} shotRef={shotRef} />;
    case "takes":
      return <ShotTakesTab projectId={projectId} shotRef={shotRef} />;
    case "checks":
      return <ShotChecksTab projectId={projectId} shotRef={shotRef} />;
    default:
      return <ShotOverviewTab projectId={projectId} shotRef={shotRef} />;
  }
}

/** The scene, the shot's type and length, and the shots before and after it (same tab). */
function ShotHead({ projectId, shotRef, tab }: { projectId: number; shotRef: ShotRef; tab: ShotTab }) {
  const plan = useShotPlan(projectId, shotRef);
  const opener = useShotOpener();
  const shot = plan.shot;
  const type = shot ? SHOT_TYPE[shot.type] : null;
  return (
    <div className={classes.head}>
      <div className={classes.headText}>
        <Text size="xs" c="dimmed" truncate>
          {plan.scene ? `Scene ${plan.scene.index} · ${plan.scene.title}` : shotRef.sceneId}
        </Text>
        <Group gap={6} wrap="wrap">
          {type && (
            <Badge variant="light" color={type.color} size="sm">
              {type.label}
            </Badge>
          )}
          {shot && (
            <Text size="xs" c="dimmed">
              {formatSeconds(shot.target_duration, 2)}
              {plan.position >= 0 ? ` · ${plan.position + 1} of ${plan.count}` : ""}
            </Text>
          )}
          {plan.hidden && (
            <StatusBadge
              status="off"
              label="Hidden"
              detail="Footage or a graphic covers every frame of this shot, so it is not made."
            />
          )}
        </Group>
      </div>
      <Group gap={2} wrap="nowrap">
        <IconAction
          icon={Icons.previous}
          label={plan.previous ? `${shotLabel(plan.previous.id)}, the shot before` : "No shot before"}
          size="sm"
          disabled={plan.previous === null}
          onClick={() => plan.previous && opener.open(shotRef.sceneId, plan.previous.id, tab)}
        />
        <IconAction
          icon={Icons.next}
          label={plan.next ? `${shotLabel(plan.next.id)}, the shot after` : "No shot after"}
          size="sm"
          disabled={plan.next === null}
          onClick={() => plan.next && opener.open(shotRef.sceneId, plan.next.id, tab)}
        />
      </Group>
    </div>
  );
}
