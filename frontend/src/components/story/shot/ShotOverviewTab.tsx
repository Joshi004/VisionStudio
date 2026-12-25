import { useState, type ReactNode } from "react";
import { Anchor, Group, Loader, Text, UnstyledButton } from "@mantine/core";

import { isJobActive } from "../../../api/polling";
import { useSaveShotPlan } from "../../../api/shotPlans";
import { formatClockRange, formatSeconds } from "../../../format";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { ImageThumb } from "../../../ui/media";
import { StatusBadge, toStatus, type StatusKey } from "../../../ui/status";
import { useInspector } from "../../board/useInspector";
import { CardSection } from "../../entities/CardSection";
import { EntityAvatar } from "../../entities/parts";
import { SHOT_TYPE, eventText, unitText } from "../shotPlanFormat";
import { ShotPlanEditor } from "../ShotPlanEditor";
import { shotStatus } from "../takes/shotFlags";
import { ActionButton } from "./parts";
import type { ShotRef, ShotTab } from "./shotItem";
import classes from "./shot.module.css";
import {
  useCharacterNames,
  useSceneMaterial,
  useShotContinuityOf,
  useShotDefinition,
  useShotPlan,
  useShotPromptEntry,
  useShotReferenceEntry,
  useShotRequest,
  useShotTakeItem,
} from "./useShotData";

type Stage = { tab: ShotTab; label: string; status: StatusKey | null; statusLabel?: string; note?: string };

/** One row of "where it stands": the part, a note, and its status; it opens the part's tab. */
function StageRow({ stage, onOpen }: { stage: Stage; onOpen: (tab: ShotTab) => void }) {
  return (
    <UnstyledButton className={classes.stage} onClick={() => onOpen(stage.tab)}>
      <span className={classes.stageName}>
        <span>{stage.label}</span>
        {stage.note && <span className={classes.stageNote}>{stage.note}</span>}
      </span>
      <span className={classes.stageName}>
        {stage.status ? <StatusBadge status={stage.status} label={stage.statusLabel} /> : <Loader size={12} />}
        <Icons.arrowRight size={ICON_SIZE.inline} aria-hidden />
      </span>
    </UnstyledButton>
  );
}

function takeCount(count: number): string {
  return `${count} ${count === 1 ? "take" : "takes"}`;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

/**
 * The shot at a glance: its words, where each part stands (each row opens its tab), the plan in
 * short (editable here: the plan is saved for the whole scene), the definition in short, and the
 * characters on screen with their pictures.
 */
export function ShotOverviewTab({ projectId, shotRef }: { projectId: number; shotRef: ShotRef }) {
  const inspector = useInspector();
  const plan = useShotPlan(projectId, shotRef);
  const definition = useShotDefinition(projectId, shotRef);
  const references = useShotReferenceEntry(projectId, shotRef);
  const request = useShotRequest(projectId, shotRef);
  const prompt = useShotPromptEntry(projectId, shotRef);
  const takes = useShotTakeItem(projectId, shotRef);
  const continuity = useShotContinuityOf(projectId, shotRef);
  const names = useCharacterNames(projectId);
  const material = useSceneMaterial(projectId, shotRef.sceneId);
  const save = useSaveShotPlan(projectId);
  const [editing, setEditing] = useState(false);

  const shot = plan.shot;
  const scene = plan.scene;
  const spec = definition.entry?.definition ?? null;
  const manifest = references.entry?.manifest ?? null;
  const open = (tab: ShotTab) => inspector.setTab(tab);

  const cutsWrong =
    continuity.scene?.mismatches.filter((item) => item.before === shotRef.shotId || item.after === shotRef.shotId).length ?? 0;
  const stages: Stage[] = [
    { tab: "definition", label: "Definition", status: definition.entry ? toStatus(definition.entry.status) : null },
    {
      tab: "references",
      label: "References",
      status: references.entry ? toStatus(references.entry.status) : null,
      note: manifest ? `${manifest.references.length} ${manifest.references.length === 1 ? "picture" : "pictures"}` : undefined,
    },
    { tab: "request", label: "Request", status: request.entry ? toStatus(request.entry.status) : null },
    {
      tab: "prompt",
      label: "Prompt",
      status: prompt.entry ? toStatus(prompt.entry.status) : null,
      note: prompt.entry?.prompt ? `${prompt.entry.prompt.word_count} words` : undefined,
    },
    {
      tab: "takes",
      label: "Takes",
      status: takes.item ? shotStatus(takes.item) : null,
      note: takes.item && takes.item.entry.takes.length > 0 ? takeCount(takes.item.entry.takes.length) : undefined,
    },
    {
      tab: "checks",
      label: "Checks",
      // Only the two cuts of this shot count here, not the rest of the scene.
      ...(continuity.scene === null
        ? { status: continuity.isLoading ? null : ("not_started" as const), statusLabel: "Not checked" }
        : cutsWrong > 0
          ? { status: "warning" as const, statusLabel: `${cutsWrong} ${cutsWrong === 1 ? "cut" : "cuts"} off` }
          : continuity.scene.status === "consistent" || continuity.scene.status === "mismatches"
            ? { status: "done" as const, statusLabel: "Cuts line up" }
            : { status: toStatus(continuity.scene.status) }),
    },
  ];

  const planJob = scene?.job ?? null;
  const editRefusal =
    scene === null || scene.shots === null
      ? "The scene's shots are not planned yet."
      : isJobActive(planJob)
        ? "The scene's shots are being planned."
        : save.isPending
          ? "Saving…"
          : null;
  const eventsById = new Map((material.events?.events ?? []).map((event) => [event.id, event]));
  const unitsById = new Map((material.units?.units ?? []).map((unit) => [unit.id, unit]));
  const words = shot?.spoken_text?.trim() ?? "";
  const onScreen = spec?.characters.map((character) => character.id) ?? [];

  return (
    <div className={classes.tab}>
      {shot && (
        <blockquote className={classes.words} data-silent={words === "" || undefined}>
          {words !== "" ? words : `No words: ${shot.description}`}
        </blockquote>
      )}

      <div className={classes.stages} role="list" aria-label="Where the shot stands">
        {stages.map((stage) => (
          <div role="listitem" key={stage.tab} style={{ display: "contents" }}>
            <StageRow stage={stage} onOpen={open} />
          </div>
        ))}
      </div>

      {shot && scene && (
        <CardSection
          title="Plan"
          icon={Icons.shots}
          status={toStatus(scene.status)}
          statusDetail={scene.status === "out_of_date" ? scene.reasons.join(" ") : undefined}
          actions={
            !editing && (
              <ActionButton refusal={editRefusal} onClick={() => setEditing(true)} icon={<Icons.edit size={ICON_SIZE.inline} />}>
                Edit
              </ActionButton>
            )
          }
        >
          {editing && scene.shots !== null ? (
            <ShotPlanEditor
              initial={scene.shots}
              onlyShotId={shotRef.shotId}
              events={material.events}
              units={material.units}
              characterNames={names}
              saving={save.isPending}
              error={save.error}
              onSave={(edited) =>
                save.mutate({ sceneId: shotRef.sceneId, plan: edited }, { onSuccess: () => setEditing(false) })
              }
              onCancel={() => {
                save.reset();
                setEditing(false);
              }}
            />
          ) : (
            <>
              <Text size="sm" style={{ overflowWrap: "anywhere" }}>
                {shot.description}
              </Text>
              <dl className={classes.facts}>
                <Fact label="Type">{SHOT_TYPE[shot.type].label}</Fact>
                <Fact label="Length">{formatSeconds(shot.target_duration, 2)} asked</Fact>
                {shot.start_s != null && shot.end_s != null && (
                  <Fact label="In the scene">{formatClockRange(shot.start_s, shot.end_s, true)}</Fact>
                )}
                {shot.continues_previous && <Fact label="Cut">None: continues the shot before</Fact>}
                {shot.rapid_exchange && <Fact label="Cut">At each line (rapid exchange)</Fact>}
                {shot.source_event_ids.length > 0 && (
                  <Fact label="Shows">
                    {shot.source_event_ids.map((id) => {
                      const event = eventsById.get(id);
                      return <div key={id}>{event ? eventText(event, names) : id}</div>;
                    })}
                  </Fact>
                )}
                {shot.speech_unit_ids.length > 0 && (
                  <Fact label="Heard">
                    {shot.speech_unit_ids.map((id) => {
                      const unit = unitsById.get(id);
                      return <div key={id}>{unit ? unitText(unit, names) : id}</div>;
                    })}
                  </Fact>
                )}
              </dl>
            </>
          )}
        </CardSection>
      )}

      <CardSection
        title="Definition"
        icon={Icons.story}
        status={definition.entry ? toStatus(definition.entry.status) : undefined}
        actions={
          <Anchor size="sm" component="button" type="button" onClick={() => open("definition")}>
            Open
          </Anchor>
        }
      >
        {definition.isLoading ? (
          <Loader size="xs" />
        ) : spec ? (
          <>
            <Text size="sm" style={{ overflowWrap: "anywhere" }}>
              {spec.visual_story}
            </Text>
            <dl className={classes.facts}>
              <Fact label="Framing">
                {spec.composition.shot_size.replaceAll("_", " ")}, {spec.composition.angle}
              </Fact>
              <Fact label="Camera">{spec.camera.movement}</Fact>
              <Fact label="Happens">{spec.action.primary_action}</Fact>
            </dl>
          </>
        ) : (
          <Text size="sm" c="dimmed">
            Not defined yet.
          </Text>
        )}
      </CardSection>

      <CardSection title="Characters on screen" icon={Icons.characters}>
        {onScreen.length === 0 ? (
          <Text size="sm" c="dimmed">
            {definition.isLoading ? "Loading…" : spec ? "Nobody is visible." : "Known once the shot is defined."}
          </Text>
        ) : (
          <div className={classes.characters}>
            {onScreen.map((id) => {
              const picture = manifest?.references.find((one) => one.kind === "character" && one.subject_id === id && one.url);
              const name = names[id] ?? picture?.subject_name ?? id;
              const pose = spec?.characters.find((character) => character.id === id);
              return (
                <div key={id} className={classes.character}>
                  {picture?.url ? (
                    <div className={classes.characterPicture}>
                      <ImageThumb src={picture.url} alt={name} title={name} ratio="2:3" />
                    </div>
                  ) : (
                    <EntityAvatar src={null} alt={name} />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <Anchor size="sm" component="button" type="button" onClick={() => inspector.open(`character:${id}`, "overview")}>
                      {name}
                    </Anchor>
                    {pose && (
                      <Text size="xs" c="dimmed" lineClamp={2}>
                        {pose.expression}
                      </Text>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardSection>

      {plan.hidden && (
        <Group gap="xs">
          <StatusBadge status="off" label="Hidden" />
          <Text size="xs" c="dimmed">
            Footage or a graphic covers every frame of this shot, so its clip is not made.
          </Text>
        </Group>
      )}
    </div>
  );
}
