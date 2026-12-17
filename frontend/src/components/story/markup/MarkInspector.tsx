import { useState, type ReactNode } from "react";
import { Alert, Button, Group, Select, Stack, Text, TextInput } from "@mantine/core";

import { EVIDENCE_KINDS } from "../../../api/evidenceClaims";
import { FOOTAGE_KINDS } from "../../../api/footageMarks";
import { confirmAction } from "../../../ui/confirmAction";
import { EmptyState } from "../../../ui/EmptyState";
import { Icons, ICON_SIZE } from "../../../ui/icons";
import { StatusBadge } from "../../../ui/StatusBadge";
import { FootageFilesSection } from "../FootageFilesSection";
import { SoundbiteControls } from "../SoundbiteControls";
import {
  canDismiss,
  canKeep,
  isOnStory,
  KIND_LABEL,
  overlaps,
  proposalKindLabel,
  type MarkEntry,
  type MarkRef,
  type MarkupLayer,
  type WordRange,
} from "./markModel";
import type { MarkRequest, StoryMarks } from "./useStoryMarks";
import classes from "./markup.module.css";

/** A text field saved when it loses the focus or on Enter, as the old cards did. */
function NoteField({
  label,
  placeholder,
  value,
  disabled,
  description,
  onSave,
}: {
  label: string;
  placeholder: string;
  value: string;
  disabled: boolean;
  description?: string;
  onSave: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const save = () => {
    if (draft.trim() !== value.trim()) {
      onSave(draft);
    }
  };
  return (
    <TextInput
      size="sm"
      label={label}
      description={description}
      placeholder={placeholder}
      maxLength={300}
      disabled={disabled}
      value={draft}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          save();
        }
      }}
    />
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack gap={6}>
      <h3 className={classes.sectionTitle}>{title}</h3>
      {children}
    </Stack>
  );
}

const ALSO_LABEL: Record<MarkupLayer, string> = {
  evidence: "Also mark as evidence",
  graphic: "Also suggest a graphic",
  footage: "Also mark as footage",
};

type Props = {
  marks: StoryMarks;
  markRef: MarkRef;
  /** Opens another mark (one on the same words). */
  onOpen: (ref: MarkRef) => void;
  /** Called once the mark is gone (removed): the inspector closes. */
  onGone?: () => void;
};

/**
 * One mark's details (UX-024), in the workspace's inspector (`?item=mark:claim:c3`), or beside
 * the story in the classic view: its words, why it was suggested, its settings (the research note
 * and kind of a claim, its sound bite, the note and kind of footage and its files, the note of a
 * graphic), its decision, and the other layers' marks on the same words, with "Also mark as…".
 */
export function MarkInspector({ marks, markRef, onOpen, onGone }: Props) {
  const entry = marks.find(markRef);
  if (marks.loading) {
    return (
      <Text size="sm" c="dimmed">
        Loading the mark…
      </Text>
    );
  }
  if (!entry) {
    return (
      <EmptyState
        size="sm"
        title="This mark is gone"
        description="It was removed, or the story changed under it. Open another mark from the list."
      />
    );
  }
  return <MarkDetails key={entry.key} entry={entry} marks={marks} onOpen={onOpen} onGone={onGone} />;
}

function MarkDetails({
  entry,
  marks,
  onOpen,
  onGone,
}: {
  entry: MarkEntry;
  marks: StoryMarks;
  onOpen: (ref: MarkRef) => void;
  onGone?: () => void;
}) {
  const locked = marks.locked[entry.layer];
  const busy = marks.pending.has(entry.key) || locked;
  const { claim, footage, proposal, graphic } = entry;
  const dismissed = entry.decision === "dismissed";

  const range: WordRange | null = entry.wordsChanged ? null : { start: entry.start, end: entry.end, text: entry.text };
  const others = range
    ? marks.entries.filter(
        (other) => other.key !== entry.key && other.layer !== entry.layer && isOnStory(other) && overlaps(other, range),
      )
    : [];
  const missingLayers = range
    ? (["evidence", "graphic", "footage"] as const).filter(
        (layer) =>
          layer !== entry.layer && marks.has[layer] && !others.some((other) => other.layer === layer),
      )
    : [];

  async function confirmRemove() {
    const confirmed = await confirmAction({
      title: "Remove this mark?",
      body: "The words stay in the story; the mark goes with its note, and the steps made from it go out of date. There is no undo: mark the words again to bring it back.",
      confirmLabel: "Remove",
      cancelLabel: "Keep it",
    });
    if (confirmed) {
      marks.remove(entry);
      onGone?.();
    }
  }

  function alsoMark(layer: MarkupLayer) {
    if (!range) {
      return;
    }
    const request: MarkRequest =
      layer === "evidence"
        ? { layer, range, hint: "", kind: null }
        : layer === "graphic"
          ? { layer, range, note: "" }
          : { layer, range, note: "", kind: "any" };
    void marks.mark([request]);
  }

  const ownOverlap = (layer: MarkupLayer) =>
    range !== null &&
    marks.entries.some(
      (other) => other.layer === layer && other.origin === "owner" && isOnStory(other) && overlaps(other, range),
    );

  return (
    <Stack gap="md">
      <Group gap={6} wrap="wrap">
        <Text size="sm" fw={600}>
          {KIND_LABEL[entry.ref.kind]}
        </Text>
        <Text size="sm" c="dimmed">
          · {entry.origin === "owner" ? "You" : "Suggestion"}
          {proposal ? ` · ${proposalKindLabel(proposal)}` : ""}
        </Text>
        {entry.decision === "to_review" && <StatusBadge status="to_review" />}
        {dismissed && <StatusBadge status="off" label="Dismissed" />}
        {claim?.want === "soundbite" && !dismissed && (
          <StatusBadge status="done" label={claim.want_by === "glm" ? "Sound bite · suggested" : "Sound bite"} withIcon={false} />
        )}
      </Group>

      <blockquote className={classes.quote} data-layer={entry.layer}>
        {entry.text}
      </blockquote>

      {entry.wordsChanged && !dismissed && (
        <Alert color="yellow" variant="light" p="xs" icon={<Icons.warning size={ICON_SIZE.button} />}>
          <Text size="sm">
            {entry.origin === "owner"
              ? "These words are no longer in the story. Remove the mark and mark the new words."
              : "These words are no longer in the story. Dismiss the suggestion."}
          </Text>
        </Alert>
      )}
      {locked && (
        <Text size="sm" c="dimmed">
          {marks.lockReason(entry.layer)}
        </Text>
      )}

      {entry.reason !== "" && (
        <Section title="Why it was suggested">
          <Text size="sm">{entry.reason}</Text>
        </Section>
      )}

      {claim && !dismissed && (
        <Section title="For the research">
          <Select
            size="sm"
            label="Kind of claim"
            data={EVIDENCE_KINDS.map((kind) => ({ value: kind.value, label: kind.label }))}
            value={claim.kind_hint}
            allowDeselect={false}
            disabled={busy}
            onChange={(value) => {
              const kind = EVIDENCE_KINDS.find((item) => item.value === value);
              if (kind && kind.value !== claim.kind_hint) {
                marks.editClaimFields(entry, { kind_hint: kind.value });
              }
            }}
          />
          <NoteField
            label="Note for the research"
            placeholder="Optional, for example: must be the SEC filing"
            value={claim.hint}
            disabled={busy}
            onSave={(hint) => marks.editClaimFields(entry, { hint })}
          />
          {!claim.words_changed && claim.kept !== null && (
            <SoundbiteControls claim={claim} busy={busy} onEdit={(edit) => marks.editClaimFields(entry, edit)} />
          )}
          {claim.want === "soundbite" && claim.kept === null && (
            <Text size="xs" c="dimmed">
              Suggested as a sound bite{claim.speaker ? `, said by ${claim.speaker}` : ""}. Keep the claim to change
              the speaker or make it ordinary evidence.
            </Text>
          )}
        </Section>
      )}

      {footage && !dismissed && (
        <Section title="What to show">
          <Select
            size="sm"
            label="Kind of footage"
            data={FOOTAGE_KINDS.map((kind) => ({ value: kind.value, label: kind.label }))}
            value={footage.kind_hint}
            allowDeselect={false}
            disabled={busy}
            onChange={(value) => {
              const kind = FOOTAGE_KINDS.find((item) => item.value === value);
              if (kind && kind.value !== footage.kind_hint) {
                marks.editFootageFields(entry, { kind_hint: kind.value });
              }
            }}
          />
          <NoteField
            label="What should the viewer see?"
            placeholder="Optional"
            value={footage.note}
            disabled={busy}
            onSave={(note) => marks.editFootageFields(entry, { note })}
          />
          {!footage.words_changed && (
            <FootageFilesSection
              projectId={marks.projectId}
              markId={footage.id}
              files={marks.filesByMark.get(footage.id) ?? []}
              markText={footage.text}
            />
          )}
        </Section>
      )}

      {graphic && (
        <Section title="What the graphic shows">
          <NoteField
            label="What should the graphic show?"
            description="The graphic's brief follows this note; changing it makes the brief out of date."
            placeholder="Optional, for example: a before and after bar pair"
            value={graphic.note ?? ""}
            disabled={busy}
            onSave={(note) => marks.setGraphicNote(entry, note)}
          />
        </Section>
      )}

      <Group gap="xs">
        {entry.origin === "glm" && entry.kept !== true && (
          <Button
            size="sm"
            leftSection={<Icons.accept size={ICON_SIZE.button} />}
            disabled={busy || !canKeep(entry)}
            loading={marks.pending.has(entry.key)}
            onClick={() => marks.setKept(entry, true)}
          >
            Keep
          </Button>
        )}
        {canDismiss(entry) && (
          <Button
            size="sm"
            variant="default"
            leftSection={<Icons.reject size={ICON_SIZE.button} />}
            disabled={busy}
            onClick={() => marks.setKept(entry, false)}
          >
            Dismiss
          </Button>
        )}
        {entry.origin === "owner" && (
          <Button
            size="sm"
            variant="default"
            leftSection={<Icons.remove size={ICON_SIZE.button} />}
            disabled={busy}
            onClick={() => void confirmRemove()}
          >
            Remove…
          </Button>
        )}
      </Group>
      {dismissed && (
        <Text size="xs" c="dimmed">
          Dismissed suggestions are not suggested again. Keep it to use it after all.
        </Text>
      )}

      {range && (others.length > 0 || missingLayers.length > 0) && (
        <Section title="On the same words">
          {others.map((other) => (
            <Button
              key={other.key}
              variant="subtle"
              size="compact-sm"
              justify="flex-start"
              leftSection={<span className={classes.layerSwatch} data-layer={other.layer} aria-hidden />}
              onClick={() => onOpen(other.ref)}
            >
              {KIND_LABEL[other.ref.kind]} · {other.origin === "owner" ? "You" : "Suggestion"}
            </Button>
          ))}
          {missingLayers.length > 0 && (
            <Group gap="xs">
              {missingLayers.map((layer) => (
                <Button
                  key={layer}
                  size="compact-sm"
                  variant="default"
                  disabled={marks.marking || marks.locked[layer] || ((layer === "evidence" || layer === "footage") && ownOverlap(layer))}
                  title={
                    marks.lockReason(layer) ??
                    ((layer === "evidence" || layer === "footage") && ownOverlap(layer)
                      ? "These words overlap a mark of yours on that layer."
                      : undefined)
                  }
                  onClick={() => alsoMark(layer)}
                >
                  {ALSO_LABEL[layer]}
                </Button>
              ))}
            </Group>
          )}
        </Section>
      )}
    </Stack>
  );
}
