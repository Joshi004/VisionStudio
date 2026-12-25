import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Divider,
  Group,
  Modal,
  MultiSelect,
  NumberInput,
  Paper,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
} from "@mantine/core";

import { useSaveManualBrief } from "../../api/graphicBriefs";
import type { GraphicShotBrief } from "../../api/graphicBriefs";
import { DISCARD_CHANGES, useUnsavedDraft } from "../../ui/forms/useUnsavedChanges";
import { askConfirm } from "../common/confirm";
import { KIND_LABELS, OP_LABELS } from "../graphicsLab/graphicsLabView";
import {
  BRIEF_LIMITS,
  SCALED_UNITS,
  SCALE_LABELS,
  UNIT_LABELS,
  draftProblem,
  moveBeat,
  newBeat,
  newDerived,
  newFact,
  removeNumber,
  toContent,
  toDraft,
} from "./briefDraft";
import type {
  BeatDraft,
  BriefDraft,
  BriefEditTarget,
  BriefKind,
  DerivedDraft,
  DerivedOp,
  FactDraft,
  FactScale,
  FactUnit,
} from "./briefDraft";
import { EditorActions } from "./editorParts";
import { ICON_SIZE, Icons } from "../../ui/icons";

const KIND_OPTIONS = Object.entries(KIND_LABELS).map(([value, label]) => ({ value, label }));
const UNIT_OPTIONS = Object.entries(UNIT_LABELS).map(([value, label]) => ({ value, label }));
const SCALE_OPTIONS = Object.entries(SCALE_LABELS).map(([value, label]) => ({ value, label }));
const OP_OPTIONS = Object.entries(OP_LABELS).map(([value, label]) => ({ value, label }));

type BriefEditorModalProps = {
  /** The newest brief, which the edit starts from. */
  brief: GraphicShotBrief;
  /** What is edited: "Scene 2, shot s3" or "the graphic over …". */
  label: string;
  wordsBefore: string;
  spokenText: string;
  wordsAfter: string;
  saving: boolean;
  error: unknown;
  /** `thenMake`: "Save and make the graphic" also makes a new graphic from the saved brief. */
  onSave: (content: Record<string, unknown>, thenMake: boolean) => void;
  onCancel: () => void;
};

/**
 * Edits a graphic's brief by hand, the way a video clip's prompt is edited (REV-007). Mount it only
 * while editing, so the draft starts from the newest brief every time. A refused save keeps what
 * was typed and shows the server's sentence.
 */
export function BriefEditorModal({
  brief,
  label,
  wordsBefore,
  spokenText,
  wordsAfter,
  saving,
  error,
  onSave,
  onCancel,
}: BriefEditorModalProps) {
  const [draft, setDraft] = useState<BriefDraft>(() => toDraft(brief));
  const changed = useUnsavedDraft(draft);
  const problem = draftProblem(draft);
  // X and Escape ask first when something changed (UX-001). Cancel discards on purpose.
  const requestClose = () => {
    if (saving) {
      return;
    }
    if (!changed) {
      onCancel();
      return;
    }
    void askConfirm(DISCARD_CHANGES).then((discard) => {
      if (discard) {
        onCancel();
      }
    });
  };
  const factOptions = draft.facts.map((fact) => ({
    value: fact.id,
    label: fact.label.trim() ? `${fact.id} · ${fact.label}` : fact.id,
  }));
  const numberOptions = [
    ...factOptions,
    ...draft.derived.map((item) => ({
      value: item.id,
      label: item.label.trim() ? `${item.id} · ${item.label}` : item.id,
    })),
  ];

  const setFact = (id: string, change: Partial<FactDraft>) =>
    setDraft((current) => ({
      ...current,
      facts: current.facts.map((fact) => (fact.id === id ? { ...fact, ...change } : fact)),
    }));
  const setDerived = (id: string, change: Partial<DerivedDraft>) =>
    setDraft((current) => ({
      ...current,
      derived: current.derived.map((item) => (item.id === id ? { ...item, ...change } : item)),
    }));
  const setBeat = (id: string, change: Partial<BeatDraft>) =>
    setDraft((current) => ({
      ...current,
      beats: current.beats.map((beat) => (beat.id === id ? { ...beat, ...change } : beat)),
    }));

  return (
    <Modal
      opened
      onClose={requestClose}
      title={`Edit the brief of ${label} (from v${brief.version})`}
      size="xl"
      closeOnClickOutside={false}
    >
      <Stack gap="md">
        <Paper withBorder p="sm" radius="sm" bg="var(--mantine-color-gray-light)">
          <Text size="xs" c="dimmed" mb={4}>
            The words, to copy phrases from. A number must be said in them; a beat&apos;s phrase
            must be in the shot&apos;s own words (in bold).
          </Text>
          <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
            {wordsBefore && <Text span c="dimmed">{`${wordsBefore} `}</Text>}
            <Text span fw={600}>
              {spokenText}
            </Text>
            {wordsAfter && <Text span c="dimmed">{` ${wordsAfter}`}</Text>}
          </Text>
        </Paper>

        <Select
          label="Kind"
          data={KIND_OPTIONS}
          value={draft.kind}
          allowDeselect={false}
          w={260}
          onChange={(value) =>
            value !== null && setDraft((current) => ({ ...current, kind: value as BriefKind }))
          }
        />
        <TextInput
          label="Intent"
          value={draft.intent}
          maxLength={BRIEF_LIMITS.intent}
          description={`What the viewer should take away. ${draft.intent.length} / ${BRIEF_LIMITS.intent}`}
          onChange={(event) => {
            const intent = event.currentTarget.value;
            setDraft((current) => ({ ...current, intent }));
          }}
        />
        <Textarea
          label="Visual brief"
          autosize
          minRows={3}
          value={draft.visual_brief}
          maxLength={BRIEF_LIMITS.visualBrief}
          description={`What the graphic looks like and how it moves. ${draft.visual_brief.length} / ${BRIEF_LIMITS.visualBrief}`}
          onChange={(event) => {
            const visual_brief = event.currentTarget.value;
            setDraft((current) => ({ ...current, visual_brief }));
          }}
        />

        <Divider label="Numbers said in the words" labelPosition="left" />
        {draft.facts.length === 0 && (
          <Text size="sm" c="dimmed">
            No numbers.
          </Text>
        )}
        {draft.facts.map((fact) => {
          const scaled = SCALED_UNITS.includes(fact.unit);
          return (
            <Paper key={fact.id} withBorder p="xs" radius="sm">
              <Group gap="xs" align="flex-end" wrap="wrap">
                <Badge variant="light" tt="none" mb={6}>
                  {fact.id}
                </Badge>
                <TextInput
                  label="Label"
                  value={fact.label}
                  maxLength={BRIEF_LIMITS.label}
                  w={200}
                  onChange={(event) => setFact(fact.id, { label: event.currentTarget.value })}
                />
                <NumberInput
                  label="Value"
                  value={fact.value}
                  w={130}
                  hideControls
                  onChange={(value) =>
                    setFact(fact.id, { value: typeof value === "number" ? value : "" })
                  }
                />
                <Select
                  label="Unit"
                  data={UNIT_OPTIONS}
                  value={fact.unit}
                  allowDeselect={false}
                  w={150}
                  onChange={(value) =>
                    value !== null &&
                    setFact(fact.id, {
                      unit: value as FactUnit,
                      scale: SCALED_UNITS.includes(value as FactUnit) ? fact.scale : "none",
                    })
                  }
                />
                <Select
                  label="Scale"
                  data={SCALE_OPTIONS}
                  value={scaled ? fact.scale : "none"}
                  allowDeselect={false}
                  disabled={!scaled}
                  w={120}
                  title={
                    scaled ? undefined : "Only US dollars, Indian rupees and counts have a scale."
                  }
                  onChange={(value) =>
                    value !== null && setFact(fact.id, { scale: value as FactScale })
                  }
                />
                <TextInput
                  label="Said as"
                  description="The words that say it"
                  value={fact.said_as}
                  maxLength={BRIEF_LIMITS.saidAs}
                  style={{ flex: 1, minWidth: 200 }}
                  onChange={(event) => setFact(fact.id, { said_as: event.currentTarget.value })}
                />
                <Button
                  variant="default"
                  aria-label={`Remove the number ${fact.id}`}
                  onClick={() => setDraft((current) => removeNumber(current, fact.id))}
                >
                  Remove
                </Button>
              </Group>
            </Paper>
          );
        })}
        <Group>
          <Button
            variant="light"
            size="compact-sm"
            disabled={draft.facts.length >= BRIEF_LIMITS.facts}
            onClick={() =>
              setDraft((current) => ({ ...current, facts: [...current.facts, newFact(current)] }))
            }
          >
            Add a number
          </Button>
        </Group>

        <Divider label="Worked out from the numbers" labelPosition="left" />
        {draft.derived.length === 0 && (
          <Text size="sm" c="dimmed">
            Nothing worked out.
          </Text>
        )}
        {draft.derived.map((item) => (
          <Paper key={item.id} withBorder p="xs" radius="sm">
            <Group gap="xs" align="flex-end" wrap="wrap">
              <Badge variant="light" tt="none" color="grape" mb={6}>
                {item.id}
              </Badge>
              <TextInput
                label="Label"
                value={item.label}
                maxLength={BRIEF_LIMITS.label}
                w={200}
                onChange={(event) => setDerived(item.id, { label: event.currentTarget.value })}
              />
              <Select
                label="Worked out as"
                data={OP_OPTIONS}
                value={item.op}
                allowDeselect={false}
                w={160}
                onChange={(value) =>
                  value !== null && setDerived(item.id, { op: value as DerivedOp })
                }
              />
              <MultiSelect
                label="Of"
                description={item.op === "sum" ? "Two numbers or more" : "Two numbers, in order"}
                data={factOptions}
                value={item.of}
                style={{ flex: 1, minWidth: 220 }}
                onChange={(of) => setDerived(item.id, { of })}
              />
              <Button
                variant="default"
                aria-label={`Remove ${item.id}`}
                onClick={() => setDraft((current) => removeNumber(current, item.id))}
              >
                Remove
              </Button>
            </Group>
          </Paper>
        ))}
        <Group>
          <Button
            variant="light"
            size="compact-sm"
            disabled={draft.derived.length >= BRIEF_LIMITS.derived || draft.facts.length < 2}
            title={draft.facts.length < 2 ? "Needs two numbers to work from." : undefined}
            onClick={() =>
              setDraft((current) => ({
                ...current,
                derived: [...current.derived, newDerived(current)],
              }))
            }
          >
            Add a worked-out value
          </Button>
        </Group>

        <Divider label="Beats, in the order they are said" labelPosition="left" />
        {draft.beats.map((beat, index) => (
          <Paper key={beat.id} withBorder p="xs" radius="sm">
            <Group gap="xs" align="flex-end" wrap="wrap">
              <Badge variant="light" tt="none" color="teal" mb={6}>
                {beat.id}
              </Badge>
              <TextInput
                label="When the shot says"
                value={beat.phrase}
                maxLength={BRIEF_LIMITS.phrase}
                style={{ flex: 1, minWidth: 200 }}
                onChange={(event) => setBeat(beat.id, { phrase: event.currentTarget.value })}
              />
              <TextInput
                label="It shows"
                value={beat.shows}
                maxLength={BRIEF_LIMITS.shows}
                style={{ flex: 1, minWidth: 200 }}
                onChange={(event) => setBeat(beat.id, { shows: event.currentTarget.value })}
              />
              <MultiSelect
                label="Numbers"
                data={numberOptions}
                value={beat.refs}
                w={200}
                onChange={(refs) => setBeat(beat.id, { refs })}
              />
              <Button.Group>
                <Button
                  variant="default"
                  aria-label={`Move the beat ${beat.id} up`}
                  disabled={index === 0}
                  onClick={() => setDraft((current) => moveBeat(current, index, -1))}
                  px={9}
                >
                  <Icons.moveUp size={ICON_SIZE.button} />
                </Button>
                <Button
                  variant="default"
                  aria-label={`Move the beat ${beat.id} down`}
                  disabled={index === draft.beats.length - 1}
                  onClick={() => setDraft((current) => moveBeat(current, index, 1))}
                  px={9}
                >
                  <Icons.moveDown size={ICON_SIZE.button} />
                </Button>
              </Button.Group>
              <Button
                variant="default"
                aria-label={`Remove the beat ${beat.id}`}
                disabled={draft.beats.length <= BRIEF_LIMITS.minBeats}
                onClick={() =>
                  setDraft((current) => ({
                    ...current,
                    beats: current.beats.filter((entry) => entry.id !== beat.id),
                  }))
                }
              >
                Remove
              </Button>
            </Group>
          </Paper>
        ))}
        <Group>
          <Button
            variant="light"
            size="compact-sm"
            disabled={draft.beats.length >= BRIEF_LIMITS.maxBeats}
            onClick={() =>
              setDraft((current) => ({ ...current, beats: [...current.beats, newBeat(current)] }))
            }
          >
            Add a beat
          </Button>
        </Group>

        <Divider />
        {problem !== null && (
          <Text size="sm" c="orange">
            {problem}
          </Text>
        )}
        <Text size="xs" c="dimmed">
          Saved as the next version, checked the same way as the model&apos;s brief. Saving asks no
          model. The graphics of the earlier brief stay and can still be used.
        </Text>
        <EditorActions
          saving={saving}
          error={error}
          errorTitle="The brief was not saved"
          dirty={changed}
          canSave={problem === null}
          onSave={() => onSave(toContent(draft), false)}
          onCancel={onCancel}
          extra={
            <Button
              variant="light"
              disabled={problem !== null || saving}
              title="Saves the brief, then generates the graphic from it: 1 paid model call."
              onClick={() => onSave(toContent(draft), true)}
            >
              Save and generate the graphic
            </Button>
          }
        />
      </Stack>
    </Modal>
  );
}

/**
 * The editor of a brief with its save (REV-007), shared by the Graphic briefs and the Graphics
 * steps. Mount it only while editing. It closes when the brief is saved, unless the graphic asked
 * for with "Save and make the graphic" could not be started: then it says so before closing.
 */
export function BriefEditing({
  projectId,
  target,
  onClose,
}: {
  projectId: number;
  target: BriefEditTarget;
  onClose: () => void;
}) {
  const save = useSaveManualBrief(projectId);
  const [notice, setNotice] = useState<{ version: number; error: string } | null>(null);

  if (notice !== null) {
    return (
      <Modal opened onClose={onClose} title={`Brief of ${target.label} saved`} size="md">
        <Stack gap="sm">
          <Alert color="yellow" title={`Saved as brief v${notice.version}`}>
            The graphic was not started: {notice.error}
          </Alert>
          <Group justify="flex-end">
            <Button onClick={onClose}>Close</Button>
          </Group>
        </Stack>
      </Modal>
    );
  }
  return (
    <BriefEditorModal
      brief={target.brief}
      label={target.label}
      wordsBefore={target.wordsBefore}
      spokenText={target.spokenText}
      wordsAfter={target.wordsAfter}
      saving={save.isPending}
      error={save.error}
      onCancel={onClose}
      onSave={(content, thenMake) =>
        save.mutate(
          {
            sceneId: target.sceneId,
            itemId: target.itemId,
            overlay: target.overlay,
            content,
            baseVersion: target.brief.version,
            thenMake,
          },
          {
            onSuccess: (saved) => {
              if (saved.then_make_error) {
                setNotice({ version: saved.brief.version, error: saved.then_make_error });
              } else {
                onClose();
              }
            },
          },
        )
      }
    />
  );
}
