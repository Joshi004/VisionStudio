import { useState } from "react";
import { Badge, Button, Group, Stack, Text } from "@mantine/core";

import { isJobActive } from "../../../api/polling";
import {
  useSaveShotReferences,
  useSelectOneShotReferences,
  type ShotReferenceManifest,
} from "../../../api/shotReferences";
import { confirmThen } from "../../../ui/confirmAction";
import { useFormDraft, useUnsavedChanges } from "../../../ui/forms";
import { IconAction } from "../../../ui/IconAction";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import type { LightboxItem } from "../../../ui/media";
import { toStatus } from "../../../ui/status";
import { H3_MAX_REFERENCES } from "../../videoLab/videoLabView";
import { EditorActions } from "../editorParts";
import { ReferencePictureCard } from "../ReferencePictureCard";
import { pictureLabel, referenceProblems, type PictureLike } from "../referencePictureFormat";
import { ReplaceManualModal } from "../ReplaceManualModal";
import { shotLabel } from "../takes/takeRules";
import { PartNotes, RegenerateButtons, VersionBadge, PartMissing, PartSection } from "./parts";
import type { ShotRef } from "./shotItem";
import classes from "./shot.module.css";
import { useShotReferenceEntry } from "./useShotData";

const SELECT_COST = { paidCalls: 1, upTo: true };

const FRAMING_LABELS: Record<string, string> = { close_up: "Close-up", medium: "Medium", wide: "Wide" };

const METHOD_LABELS: Record<ShotReferenceManifest["method"], string> = {
  llm: "Picked by the model",
  manual: "Picked by you",
  deterministic: "Picked by rule",
};

type Picture = PictureLike & {
  lab_image_id: number;
  url: string | null;
  reason?: string | null;
  fallback?: boolean;
  is_resolved?: boolean;
};

/**
 * The pictures the shot's clip is made from (the Shot references step's part). The chosen ones in
 * the order they are sent, then the other pictures the shot can use: each opens in the Lightbox,
 * which steps through the others and has **Use this**. A change shows Save, whose reason says
 * why it cannot be saved yet.
 */
export function ShotReferencesTab({ projectId, shotRef }: { projectId: number; shotRef: ShotRef }) {
  const references = useShotReferenceEntry(projectId, shotRef);
  const entry = references.entry;
  if (entry === null) {
    return (
      <PartMissing query={references} what="the shot references">
        <Text size="sm" c="dimmed">
          This shot has no pictures yet: its scene&apos;s shots are not planned.
        </Text>
      </PartMissing>
    );
  }
  return <ReferencesBody projectId={projectId} shotRef={shotRef} entry={entry} />;
}

function ReferencesBody({
  projectId,
  shotRef,
  entry,
}: {
  projectId: number;
  shotRef: ShotRef;
  entry: NonNullable<ReturnType<typeof useShotReferenceEntry>["entry"]>;
}) {
  const selectOne = useSelectOneShotReferences(projectId);
  const save = useSaveShotReferences(projectId);
  const [confirming, setConfirming] = useState(false);
  const manifest = entry.manifest;
  const form = useFormDraft<number[]>(manifest?.references.map((picture) => picture.lab_image_id) ?? []);
  useUnsavedChanges(form.dirty);
  const chosen = form.draft;

  const name = shotLabel(shotRef.shotId).toLowerCase();
  const made = entry.status !== "not_selected";
  const choosing = isJobActive(entry.job);
  const refusal = choosing
    ? "The pictures are being chosen."
    : selectOne.isPending
      ? "Starting…"
      : !entry.can_run
        ? (entry.blocked_reason ?? "This shot's pictures cannot be chosen now.")
        : form.dirty
          ? "Save or discard your changes first."
          : entry.status === "selected"
            ? "The pictures are up to date. Change them by hand below."
            : null;
  const failure = entry.job?.status === "failed" && entry.status !== "selected" ? (entry.job.error ?? "The job failed.") : null;

  // The chosen pictures are looked up first, so one that is no longer in the catalog still shows.
  const pictures = new Map<number, Picture>(
    [...(manifest?.catalog ?? []), ...(manifest?.references ?? [])].map((picture) => [picture.lab_image_id, picture]),
  );
  const chosenPictures = chosen.flatMap((id) => {
    const picture = pictures.get(id);
    return picture ? [picture] : [];
  });
  const available = (manifest?.catalog ?? []).filter((picture) => !chosen.includes(picture.lab_image_id));
  const full = chosen.length >= H3_MAX_REFERENCES;
  const use = (id: number) => form.update((current) => (current.includes(id) || current.length >= H3_MAX_REFERENCES ? current : [...current, id]));
  const move = (index: number, offset: number) =>
    form.update((current) => {
      const target = index + offset;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const chosenGallery: LightboxItem[] = chosenPictures.flatMap((picture, index) =>
    picture.url
      ? [{ src: picture.url, alt: pictureLabel(picture), title: `${index + 1}. ${pictureLabel(picture)}`, caption: picture.reason ?? undefined }]
      : [],
  );
  const availableGallery: LightboxItem[] = available.flatMap((picture) =>
    picture.url
      ? [
          {
            src: picture.url,
            alt: pictureLabel(picture),
            title: pictureLabel(picture),
            caption: (
              <Button size="xs" disabled={full} onClick={() => use(picture.lab_image_id)} leftSection={<Icons.useThis size={ICON_SIZE.inline} />}>
                {full ? `${H3_MAX_REFERENCES} pictures are chosen` : "Use this"}
              </Button>
            ),
          },
        ]
      : [],
  );
  const galleryIndex = (gallery: LightboxItem[], picture: Picture) => {
    const index = gallery.findIndex((item) => item.src === picture.url);
    return index >= 0 ? index : undefined;
  };

  return (
    <div className={classes.tab}>
      <PartSection
        title="References"
        icon={Icons.characters}
        status={choosing ? "running" : toStatus(entry.status)}
        actions={
          <RegenerateButtons
            made={made}
            refusal={refusal}
            cost={SELECT_COST}
            loading={choosing || selectOne.isPending}
            onRun={() =>
              entry.needs_confirmation
                ? setConfirming(true)
                : confirmThen(
                    {
                      title: `${made ? "Regenerate" : "Generate"} the pictures for ${name}?`,
                      body: "The language model chooses this shot's pictures. An earlier choice stays in its versions. With the model turned off in the settings, the fixed rule chooses at no cost.",
                      cost: SELECT_COST,
                      confirmLabel: made ? "Regenerate" : "Generate",
                    },
                    () => selectOne.mutate({ sceneId: shotRef.sceneId, shotId: shotRef.shotId, confirmReplaceManual: false }),
                  )
            }
          />
        }
      >
        {manifest !== null && (
          <Group gap={6}>
            <VersionBadge version={entry.version} codeNote="Chosen by the fixed rule in code. No model was asked." />
            <Badge variant="light" size="sm" color={manifest.method === "llm" ? "teal" : "gray"}>
              {METHOD_LABELS[manifest.method]}
              {manifest.method === "deterministic" && manifest.fallback_reason != null ? " (model not used)" : ""}
            </Badge>
            <Badge variant="light" size="sm" color="gray">
              {FRAMING_LABELS[manifest.framing] ?? manifest.framing} framing
            </Badge>
          </Group>
        )}
        <PartNotes
          blocked={!entry.can_run && !choosing ? entry.blocked_reason : null}
          outOfDate={entry.status === "out_of_date"}
          reasons={entry.reasons}
          failure={failure}
          failureTitle="The pictures could not be chosen"
          extra={[
            ...(manifest?.fallback_reason != null ? [`The model was not used: ${manifest.fallback_reason}`] : []),
            ...(manifest?.notes ?? []),
          ]}
        />
        {manifest === null && !choosing && (
          <Text size="sm" c="dimmed">
            No pictures chosen yet. They are chosen by themselves once the shot is defined.
          </Text>
        )}
      </PartSection>

      {manifest !== null && (
        <>
          <Stack gap="xs">
            <Text size="sm" fw={600}>
              Chosen, in the order they are sent ({chosen.length} of {H3_MAX_REFERENCES})
            </Text>
            {chosenPictures.length === 0 ? (
              <Text size="sm" c="dimmed">
                Nothing chosen. A shot needs at least one picture.
              </Text>
            ) : (
              <div className={classes.pictures}>
                {chosenPictures.map((picture, index) => (
                  <ReferencePictureCard
                    key={picture.lab_image_id}
                    picture={picture}
                    caption={`${index + 1}. ${pictureLabel(picture)}`}
                    gallery={chosenGallery}
                    galleryIndex={galleryIndex(chosenGallery, picture)}
                    lightboxCaption={picture.reason ?? undefined}
                  >
                    {picture.fallback && (
                      <Text size="xs" c="dimmed">
                        Default look (fallback)
                      </Text>
                    )}
                    <Group gap={2} wrap="nowrap">
                      <IconAction
                        icon={Icons.moveEarlier}
                        label={`Send picture ${index + 1} earlier`}
                        size="sm"
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                      />
                      <IconAction
                        icon={Icons.moveLater}
                        label={`Send picture ${index + 1} later`}
                        size="sm"
                        disabled={index === chosenPictures.length - 1}
                        onClick={() => move(index, 1)}
                      />
                      <IconAction
                        icon={Icons.remove}
                        label={`Do not use picture ${index + 1}`}
                        size="sm"
                        onClick={() => form.update((current) => current.filter((id) => id !== picture.lab_image_id))}
                      />
                    </Group>
                  </ReferencePictureCard>
                ))}
              </div>
            )}
          </Stack>

          {form.dirty && (
            <EditorActions
              dirty
              saving={save.isPending}
              error={save.error}
              errorTitle="Could not save the references"
              problems={referenceProblems(chosen.length)}
              onSave={() => {
                const saved = chosen;
                save.mutate(
                  { sceneId: shotRef.sceneId, shotId: shotRef.shotId, labImageIds: saved },
                  { onSuccess: () => form.acceptSaved(saved) },
                );
              }}
              onCancel={() => {
                save.reset();
                form.discard();
              }}
            />
          )}

          <Stack gap="xs">
            <Text size="sm" fw={600}>
              Other pictures this shot can use
            </Text>
            {available.length === 0 ? (
              <Text size="sm" c="dimmed">
                Every picture the shot can use is chosen.
              </Text>
            ) : (
              <div className={classes.pictures}>
                {available.map((picture) => (
                  <ReferencePictureCard
                    key={picture.lab_image_id}
                    picture={picture}
                    gallery={availableGallery}
                    galleryIndex={galleryIndex(availableGallery, picture)}
                  >
                    {!picture.is_resolved && (
                      <Text size="xs" c="dimmed">
                        Default look
                      </Text>
                    )}
                    <Button
                      size="compact-xs"
                      variant="default"
                      disabled={full}
                      title={full ? `${H3_MAX_REFERENCES} pictures are chosen: the video model takes no more.` : undefined}
                      onClick={() => use(picture.lab_image_id)}
                    >
                      Use this
                    </Button>
                  </ReferencePictureCard>
                ))}
              </div>
            )}
          </Stack>
          <Text size="xs" c="dimmed">
            Saving adds a new choice written by you. The request and the prompt of this shot are then worked out again
            from it, except a prompt you wrote yourself, which stays as it is and says it is out of date.
          </Text>
        </>
      )}

      <ReplaceManualModal
        opened={confirming}
        title="Regenerate the pictures?"
        what={`The newest choice of pictures for ${name}`}
        confirmLabel="Regenerate"
        cost={SELECT_COST}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          selectOne.mutate({ sceneId: shotRef.sceneId, shotId: shotRef.shotId, confirmReplaceManual: true });
          setConfirming(false);
        }}
      />
    </div>
  );
}
