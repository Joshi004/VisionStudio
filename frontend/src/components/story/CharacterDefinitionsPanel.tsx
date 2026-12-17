import { useRef } from "react";
import { Stack } from "@mantine/core";

import {
  useCharacterDefinitions,
  useDefineAll,
  type DefinitionEntry,
} from "../../api/characterDefinitions";
import { isJobActive } from "../../api/polling";
import { stepHelp } from "../../help";
import { EntityList, EntityRow } from "../../ui/EntityRow";
import { ErrorState } from "../../ui/ErrorState";
import { Icons } from "../../ui/icons";
import { PaidButton } from "../../ui/PaidButton";
import { BulkActionBar, SelectAllHeader } from "../../ui/selection";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader, StepToolbar } from "../../ui/step";
import { toStatus } from "../../ui/status";
import { CharacterCard } from "../entities/CharacterCard";
import { characterName, DEFINE_COST, isDefined, useCharacterActions, type CharacterActions } from "../entities/characterActions";
import { useEntityOpener } from "../entities/entityOpener";
import { FromLibraryBadge, StartButton } from "../entities/parts";
import { useCharacterPicture } from "../entities/pictures";
import { byId, useEntityList } from "../entities/useEntityList";

type CharacterDefinitionsPanelProps = {
  projectId: number;
};

type RowProps = {
  projectId: number;
  entry: DefinitionEntry;
  projectBlocked: boolean;
  actions: CharacterActions;
  list: ReturnType<typeof useEntityList<DefinitionEntry>>;
  opener: ReturnType<typeof useEntityOpener>;
};

function DefinitionRow({ projectId, entry, projectBlocked, actions, list, opener }: RowProps) {
  const name = characterName(entry);
  const picture = useCharacterPicture(entry.character_id, entry.pinned_version, name);
  const active = isJobActive(entry.job);
  const reason = projectBlocked || active ? null : entry.blocked_reason;
  return (
    <EntityRow
      title={name}
      subtitle={entry.id}
      picture={picture}
      placeholderIcon={Icons.characters}
      status={active ? "running" : toStatus(entry.status)}
      statusDetail={entry.status === "unlinked" ? "Link it to a library character first." : undefined}
      version={entry.pinned_version}
      badges={entry.needs_confirmation && <FromLibraryBadge what="generating its definition" />}
      description={entry.description}
      progress={active ? "Writing the definition…" : null}
      note={reason}
      reasons={entry.reasons}
      failure={entry.job?.status === "failed" ? { title: "The last definition failed", message: entry.job.error ?? "The job failed." } : null}
      actions={
        <StartButton
          cost={DEFINE_COST}
          loading={active || actions.defining(entry.id)}
          disabled={!entry.can_run}
          onClick={() => actions.define(entry)}
        >
          {isDefined(entry) ? "Regenerate" : "Generate"}
        </StartButton>
      }
      selection={{ selection: list.selection, itemKey: entry.id, label: name }}
      onOpen={() => opener.open(entry.id, "definition")}
      active={opener.isActive(entry.id)}
      focused={list.keyboard.focusedKey === entry.id}
    >
      {opener.inline === entry.id && <CharacterCard projectId={projectId} id={entry.id} tab="definition" />}
    </EntityRow>
  );
}

/**
 * The Character Definition stage, as the definitions' view of the characters (UX-025): one row
 * per character with its picture, status, the version the project uses and its last failure.
 * One model call per linked character writes its looks, default clothes, voice and behaviour,
 * saved onto its library character as a new version that the project pins. A row opens the
 * character's card on its Definition tab. **Generate all** covers the characters made for this
 * project; one chosen from the library is defined on its own, after its own question.
 */
export function CharacterDefinitionsPanel({ projectId }: CharacterDefinitionsPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } =
    useCharacterDefinitions(projectId);
  const defineAll = useDefineAll(projectId);
  const actions = useCharacterActions(projectId);
  const opener = useEntityOpener("character");
  const entries = data?.entries ?? [];
  const listRef = useRef<HTMLDivElement>(null);
  const list = useEntityList(listRef, entries, byId, (key) => opener.open(key, "definition"));

  const projectBlocked = (data?.blocked_reason ?? null) !== null;
  // What "Generate all" would start: the linked characters made for this project that may run.
  const allCount = entries.filter((entry) => entry.can_run && !entry.needs_confirmation).length;
  const skipped = defineAll.data?.skipped ?? [];
  const anyDefined = entries.some(isDefined);
  const bulkable = list.selected.filter((entry) => entry.can_run && !entry.needs_confirmation);

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Character definitions"
        help={stepHelp("character_definitions")}
        updatedAt={dataUpdatedAt}
        blocked={
          data?.blocked_reason ??
          (data && data.discovery_version === null
            ? "Find the characters and link them to the Character Lab first."
            : null)
        }
        notes={skipped.map((item) => ({
          key: item.discovery_id,
          tone: "warning" as const,
          text: `Not started: ${item.name}. ${item.reason}`,
        }))}
        primary={
          <PaidButton
            cost={{ paidCalls: allCount }}
            confirm={{
              title: anyDefined ? "Regenerate all the character definitions?" : "Generate all the character definitions?",
              body: "The model writes each character made for this project. Characters chosen from the library are defined one at a time. Earlier versions stay.",
              confirmLabel: anyDefined ? "Regenerate all" : "Generate all",
            }}
            onConfirm={() => defineAll.mutate()}
            loading={defineAll.isPending}
            disabled={isLoading || isError || defineAll.isPending || projectBlocked || allCount === 0}
          >
            {`${anyDefined ? "Regenerate" : "Generate"} all (${allCount})`}
          </PaidButton>
        }
      />
      {isLoading && <SkeletonRows count={4} withLeading />}
      {isError && (
        <ErrorState size="sm" title="Could not load the definitions" error={error} onRetry={refetch} retrying={isRefetching} />
      )}
      {entries.length > 1 && <StepToolbar select={<SelectAllHeader selection={list.selection} noun="characters" />} />}
      {entries.length > 0 && (
        <EntityList ref={listRef} aria-label="Characters">
          {entries.map((entry) => (
            <DefinitionRow
              key={entry.id}
              projectId={projectId}
              entry={entry}
              projectBlocked={projectBlocked}
              actions={actions}
              list={list}
              opener={opener}
            />
          ))}
        </EntityList>
      )}
      <BulkActionBar
        selection={list.selection}
        actions={[
          {
            id: "define",
            label: list.selected.some(isDefined) ? "Regenerate" : "Generate",
            icon: list.selected.some(isDefined) ? Icons.regenerate : Icons.generate,
            applies: bulkable.length,
            skipReason: "cannot be defined now, or were chosen from the library (define those one at a time)",
            noneReason: "None of the selected characters can be defined in bulk: they are not linked yet, are being written, or were chosen from the library.",
            cost: { paidCalls: bulkable.length },
            onRun: () => void actions.defineMany(bulkable),
          },
        ]}
      />
    </Stack>
  );
}
