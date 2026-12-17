import { useRef } from "react";
import { Stack } from "@mantine/core";

import {
  useCharacterVoices,
  useMakeAllVoices,
  useNarratorVoice,
  type VoiceEntry,
} from "../../api/storyVoices";
import { panelHelp } from "../../help";
import { EntityList, EntityRow } from "../../ui/EntityRow";
import { ErrorState } from "../../ui/ErrorState";
import { Icons } from "../../ui/icons";
import { AudioPlayer } from "../../ui/media";
import { PaidButton } from "../../ui/PaidButton";
import { BulkActionBar, SelectAllHeader } from "../../ui/selection";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader, StepToolbar } from "../../ui/step";
import { toStatus } from "../../ui/status";
import { CharacterCard } from "../entities/CharacterCard";
import {
  characterName,
  useCharacterActions,
  voiceCost,
  voiceNeedsWork,
  voiceVerb,
  type CharacterActions,
} from "../entities/characterActions";
import { useEntityOpener } from "../entities/entityOpener";
import { FromLibraryBadge, StartButton } from "../entities/parts";
import { useCharacterPicture } from "../entities/pictures";
import { byId, useEntityList } from "../entities/useEntityList";

type CharacterVoicesPanelProps = {
  projectId: number;
};

/** Where a voice that is being made stands, in words. */
function progressText(entry: VoiceEntry): string | null {
  if (entry.status !== "in_progress") {
    return null;
  }
  switch (entry.stage) {
    case "writing_description":
      return "Writing the voice description.";
    case "making_sample":
      return "Making the voice sample.";
    default:
      return "Being made.";
  }
}

type RowProps = {
  projectId: number;
  entry: VoiceEntry;
  actions: CharacterActions;
  list: ReturnType<typeof useEntityList<VoiceEntry>>;
  opener: ReturnType<typeof useEntityOpener>;
};

function VoiceRow({ projectId, entry, actions, list, opener }: RowProps) {
  const name = characterName(entry);
  const picture = useCharacterPicture(entry.character_id, entry.pinned_version, name);
  const progress = progressText(entry);
  const active = entry.status === "in_progress";
  return (
    <EntityRow
      title={name}
      subtitle={entry.id}
      picture={picture}
      placeholderIcon={Icons.characters}
      status={toStatus(entry.status)}
      statusDetail={progress ?? undefined}
      version={entry.pinned_version}
      badges={entry.needs_confirmation && <FromLibraryBadge what="making its voice again" />}
      description={entry.instruction !== null ? `Designed from: ${entry.instruction}` : null}
      progress={progress}
      note={entry.blocked_reason !== null && !active && entry.status !== "ready" ? entry.blocked_reason : null}
      reasons={entry.reasons}
      failure={entry.status === "failed" && entry.error !== null ? { title: "The voice could not be made", message: entry.error } : null}
      actions={
        <StartButton cost={voiceCost(1)} loading={active || actions.makingVoice(entry.id)} disabled={!entry.can_run} onClick={() => actions.makeVoice(entry)}>
          {voiceVerb(entry)}
        </StartButton>
      }
      selection={{ selection: list.selection, itemKey: entry.id, label: name }}
      onOpen={() => opener.open(entry.id, "overview")}
      active={opener.isActive(entry.id)}
      focused={list.keyboard.focusedKey === entry.id}
    >
      {entry.voice !== null && (
        <AudioPlayer src={entry.voice.url} label={`The voice of ${name}`} duration={entry.voice.duration_s} variant="compact" />
      )}
      {opener.inline === entry.id && <CharacterCard projectId={projectId} id={entry.id} tab="overview" />}
    </EntityRow>
  );
}

/**
 * The character half of the Voices stage, as the voices' view of the characters (UX-025): for
 * each defined character the model writes a description of its voice from the definition, one
 * sample is made from it and saved as a voice, and the character gets that voice as a new
 * version that this project pins. **Generate missing** also derives the narrator's voice; a
 * character chosen from the library is done on its own, after its own question.
 */
export function CharacterVoicesPanel({ projectId }: CharacterVoicesPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useCharacterVoices(projectId);
  const makeAll = useMakeAllVoices(projectId);
  const actions = useCharacterActions(projectId);
  const opener = useEntityOpener("character");
  const entries = data?.entries ?? [];
  const listRef = useRef<HTMLDivElement>(null);
  const list = useEntityList(listRef, entries, byId, (key) => opener.open(key, "overview"));
  const narrator = useNarratorVoice(projectId).data;

  // What "Generate missing" would start: characters the pipeline made that may run and do not
  // have an up-to-date voice yet, and the narrator when it has none (or a derived one that is
  // out of date), never one chosen by hand.
  const narratorCount =
    narrator !== undefined &&
    narrator.can_run &&
    !narrator.needs_confirmation &&
    (narrator.status === "none" || narrator.status === "failed" || narrator.status === "out_of_date")
      ? 1
      : 0;
  const allCount =
    narratorCount + entries.filter((entry) => entry.can_run && !entry.needs_confirmation && voiceNeedsWork(entry)).length;
  const skipped = makeAll.data?.skipped ?? [];
  const anyMade = entries.some((entry) => entry.voice !== null || entry.status === "ready" || entry.status === "out_of_date");
  const bulkable = list.selected.filter((entry) => entry.can_run && !entry.needs_confirmation && entry.status !== "in_progress");

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Character voices"
        help={panelHelp("character_voices")}
        updatedAt={dataUpdatedAt}
        blocked={data && data.discovery_version === null ? "Find, link and define the characters first." : null}
        notes={skipped.map((item) => ({
          key: item.discovery_id,
          tone: "warning" as const,
          text: `Not started: ${item.name}. ${item.reason}`,
        }))}
        primary={
          <PaidButton
            cost={{ ...voiceCost(allCount), upTo: narratorCount > 0 }}
            confirm={{
              title: anyMade ? `Generate the ${allCount} missing voices?` : "Generate all the voices?",
              body: "Each character made for this project without an up-to-date voice gets one: the model describes it and the remote server makes a sample. The narrator's voice is derived too when it has none. Earlier voices stay.",
              confirmLabel: anyMade ? "Generate missing" : "Generate all",
            }}
            onConfirm={() => makeAll.mutate()}
            loading={makeAll.isPending}
            disabled={isLoading || isError || makeAll.isPending || allCount === 0}
          >
            {anyMade ? `Generate missing (${allCount})` : `Generate all (${allCount})`}
          </PaidButton>
        }
      />
      {isLoading && <SkeletonRows count={3} withLeading />}
      {isError && (
        <ErrorState size="sm" title="Could not load the character voices" error={error} onRetry={refetch} retrying={isRefetching} />
      )}
      {entries.length > 1 && <StepToolbar select={<SelectAllHeader selection={list.selection} noun="characters" />} />}
      {entries.length > 0 && (
        <EntityList ref={listRef} aria-label="Character voices">
          {entries.map((entry) => (
            <VoiceRow key={entry.id} projectId={projectId} entry={entry} actions={actions} list={list} opener={opener} />
          ))}
        </EntityList>
      )}
      <BulkActionBar
        selection={list.selection}
        actions={[
          {
            id: "make",
            label: "Generate",
            icon: Icons.generate,
            applies: bulkable.length,
            skipReason: "cannot be made now, or were chosen from the library (make those one at a time)",
            noneReason: "None of the selected voices can be made in bulk: the characters are not defined yet, are being made, or were chosen from the library.",
            cost: voiceCost(bulkable.length),
            onRun: () => void actions.makeVoicesMany(bulkable),
          },
        ]}
      />
    </Stack>
  );
}
