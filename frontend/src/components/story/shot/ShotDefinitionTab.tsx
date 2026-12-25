import { useState } from "react";
import { Text } from "@mantine/core";

import { isJobActive } from "../../../api/polling";
import { useDefineOneShot, useSaveShotDefinition } from "../../../api/shotDefinitions";
import { confirmThen } from "../../../ui/confirmAction";
import { Icons } from "../../../ui/icons";
import { OVERWRITE_OWN_VERSION, RegenerateDialog } from "../../../ui/RegenerateDialog";
import { toStatus } from "../../../ui/status";
import { JobStatusBadge } from "../../jobs/JobStatusBadge";
import { FeedbackBadge } from "../FeedbackBadge";
import { ReplaceManualModal } from "../ReplaceManualModal";
import { ShotDefinitionEditor } from "../ShotDefinitionEditor";
import { shotLabel } from "../takes/takeRules";
import { PartNotes, RegenerateButtons, VersionBadge, PartMissing, PartSection } from "./parts";
import type { ShotRef } from "./shotItem";
import classes from "./shot.module.css";
import { useCharacterNames, useSceneCharacterIds, useShotDefinition } from "./useShotData";

const DEFINE_COST = { paidCalls: 1 };

/**
 * The shot's cinematic specification (the Shot definitions step's part): where it stands, Generate
 * or Regenerate (with a note), and the specification itself as a sectioned form whose save bar
 * says why it cannot be saved yet.
 */
export function ShotDefinitionTab({ projectId, shotRef }: { projectId: number; shotRef: ShotRef }) {
  const definition = useShotDefinition(projectId, shotRef);
  const names = useCharacterNames(projectId);
  const sceneCharacterIds = useSceneCharacterIds(projectId, shotRef.sceneId);
  const defineOne = useDefineOneShot(projectId);
  const save = useSaveShotDefinition(projectId);
  const [noting, setNoting] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const entry = definition.entry;
  if (entry === null) {
    return (
      <PartMissing query={definition} what="the shot definitions">
        <Text size="sm" c="dimmed">
          This shot has no definition yet: its scene&apos;s shots are not planned.
        </Text>
      </PartMissing>
    );
  }

  const name = shotLabel(shotRef.shotId).toLowerCase();
  const made = entry.status !== "not_defined";
  const active = isJobActive(entry.job);
  const sceneBlocked = definition.scene?.blocked_reason ?? definition.data?.blocked_reason ?? null;
  const refusal = active
    ? "The definition is being written."
    : defineOne.isPending
      ? "Starting…"
      : entry.can_run
        ? null
        : (entry.blocked_reason ?? sceneBlocked ?? "This shot cannot be defined now.");
  const define = (feedback?: string, confirmReplaceManual = false) =>
    defineOne.mutate({ sceneId: shotRef.sceneId, shotId: shotRef.shotId, confirmReplaceManual, feedback });

  return (
    <div className={classes.tab}>
      <PartSection
        title="Definition"
        icon={Icons.shots}
        status={active ? "running" : toStatus(entry.status)}
        actions={
          <RegenerateButtons
            made={made}
            refusal={refusal}
            cost={DEFINE_COST}
            loading={active || defineOne.isPending}
            onRun={() =>
              entry.needs_confirmation
                ? setConfirming(true)
                : confirmThen(
                    {
                      title: `${made ? "Regenerate" : "Generate"} the definition of ${name}?`,
                      body: "The model describes this shot. An earlier definition stays in its versions.",
                      cost: DEFINE_COST,
                      confirmLabel: made ? "Regenerate" : "Generate",
                    },
                    () => define(),
                  )
            }
            onNote={entry.definition !== null ? () => setNoting(true) : undefined}
          />
        }
      >
        {(entry.version !== null || entry.job) && (
          <div>
            <VersionBadge version={entry.version} />{" "}
            <FeedbackBadge text={entry.version?.feedback} />{" "}
            {entry.job && entry.job.status !== "succeeded" && <JobStatusBadge job={entry.job} />}
          </div>
        )}
        <PartNotes
          blocked={active ? null : entry.blocked_reason}
          outOfDate={entry.status === "out_of_date"}
          reasons={entry.reasons}
          failure={entry.job?.status === "failed" ? (entry.job.error ?? "The job failed.") : null}
          failureTitle="The last definition failed"
        />
        {entry.definition === null && !active && (
          <Text size="sm" c="dimmed">
            Not defined yet. Generate writes the shot&apos;s look, camera, action and sound from its plan.
          </Text>
        )}
      </PartSection>
      {entry.definition !== null && (
        <ShotDefinitionEditor
          initial={entry.definition}
          staging={entry.staging ?? null}
          innerPlace={entry.inner_place ?? null}
          sceneCharacterIds={sceneCharacterIds}
          characterNames={names}
          saving={save.isPending}
          error={save.error}
          onSave={(input, saved) =>
            save.mutate({ sceneId: shotRef.sceneId, shotId: shotRef.shotId, definition: input }, { onSuccess: saved })
          }
        />
      )}
      <RegenerateDialog
        opened={noting}
        title={`Regenerate the definition of ${name} with a note`}
        description="The model reads your note with the version you see now and writes the definition of this shot again. The step's fixed instructions and checks still apply, and the earlier versions stay."
        note="required"
        initialNote={entry.version?.feedback ?? ""}
        notice={entry.needs_confirmation ? "The newest version was written by you." : undefined}
        overwrite={entry.needs_confirmation ? OVERWRITE_OWN_VERSION : undefined}
        cost={DEFINE_COST}
        onClose={() => setNoting(false)}
        onSubmit={(text = "") => {
          define(text, entry.needs_confirmation);
          setNoting(false);
        }}
      />
      <ReplaceManualModal
        opened={confirming}
        title="Regenerate this shot's definition?"
        what={`The newest definition of ${name}`}
        confirmLabel="Regenerate"
        cost={DEFINE_COST}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          define(undefined, true);
          setConfirming(false);
        }}
      />
    </div>
  );
}
