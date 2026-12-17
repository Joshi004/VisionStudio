import { useMemo, useRef, useState } from "react";
import { Anchor, Button, FileButton, Group, Stack, Text, TextInput, Textarea } from "@mantine/core";
import { Link } from "react-router";

import {
  useUpdateVoice,
  useUploadVoice,
  useVoiceDeletionPreview,
  useVoiceLabRuns,
  useVoices,
  VOICE_UPLOAD_MAX_MB,
  type Voice,
} from "../../api/voiceLab";
import { ApiError } from "../../api/errors";
import { audioFormatLabel, formatBytes, formatSeconds } from "../../format";
import { GuardedModal, useRequestClose, useUnsavedChanges } from "../../ui/forms";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { KeyValueList } from "../../ui/KeyValueList";
import { AudioPlayer } from "../../ui/media";
import { DeleteDialog } from "../../ui/selection";
import { TimeAgo } from "../../ui/TimeAgo";
import { urlParam, useUrlParam } from "../../ui/useUrlState";
import { LibraryGrid } from "../lab/library";
import { AudioPreview, MediaCard, RunDrawer, neighbours, type GalleryFilter, type GalleryQuery } from "../lab/playground";
import { LicenseNotice } from "./LicenseNotice";
import { useVoicesDeletion } from "./useVoicesDeletion";
import { NAME_MAX_CHARS, TRANSCRIPT_MAX_CHARS } from "./voiceLabView";

const NOUN = ["voice", "voices"] as const;

const keyOf = (voice: Voice) => voice.id;
const searchText = (voice: Voice) => `${voice.name} ${voice.transcript}`;
const originText = (voice: Voice) => (voice.origin === "upload" ? "Uploaded" : "Made in the Voice playground");

const FILTERS: GalleryFilter<Voice>[] = [
  {
    param: "origin",
    name: "Made by",
    options: [
      { value: "upload", label: "Uploaded" },
      { value: "lab_run", label: "The Voice playground" },
    ],
    test: (voice, value) => voice.origin === value,
  },
];

const OPEN_VOICE = urlParam.id();

/** What closing a voice dialog asks while something typed in it is not saved. */
const VOICE_DISCARD = {
  title: "Discard what you typed?",
  body: "It is not saved. It is lost if you go on.",
  confirmLabel: "Discard changes",
  cancelLabel: "Keep editing",
  destructive: true,
} as const;

/** The form of a new voice: a recording, its name and what it says. */
function AddVoiceForm({ onDone }: { onDone: () => void }) {
  const upload = useUploadVoice();
  const close = useRequestClose() ?? onDone;
  const resetFileButton = useRef<() => void>(null);
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [transcript, setTranscript] = useState("");
  useUnsavedChanges((file !== null || name !== "" || transcript !== "") && !upload.isSuccess, VOICE_DISCARD);
  const problem =
    file === null
      ? "Choose a recording."
      : name.trim() === ""
        ? "Give the voice a name."
        : transcript.trim() === ""
          ? "Write what the recording says."
          : null;

  return (
    <Stack gap="sm">
      <Text size="sm" c="dimmed">
        A clean recording with little background noise, and what it says word for word. The speech
        model copies the voice, rhythm and style of the recording.
      </Text>
      <Group gap="sm">
        <FileButton resetRef={resetFileButton} onChange={setFile} accept=".wav,.mp3,.m4a,.flac,audio/*">
          {(props) => (
            <Button {...props} variant="default" leftSection={<Icons.upload size={ICON_SIZE.button} />}>
              {file ? "Choose another recording" : "Choose a recording"}
            </Button>
          )}
        </FileButton>
        <Text size="xs" c="dimmed">
          {file ? file.name : `WAV, MP3, M4A or FLAC, up to ${VOICE_UPLOAD_MAX_MB} MB.`}
        </Text>
      </Group>
      <TextInput
        label="Name"
        value={name}
        maxLength={NAME_MAX_CHARS}
        onChange={(event) => setName(event.currentTarget.value)}
      />
      <Textarea
        label="What the recording says"
        description={`${transcript.trim().length} of ${TRANSCRIPT_MAX_CHARS} characters. Word for word: the server needs the exact words.`}
        value={transcript}
        onChange={(event) => setTranscript(event.currentTarget.value)}
        autosize
        minRows={3}
      />
      <LicenseNotice />
      <Group justify="flex-end">
        <Button variant="default" onClick={close}>
          Cancel
        </Button>
        <Button
          loading={upload.isPending}
          disabled={problem !== null}
          title={problem ?? undefined}
          onClick={() => {
            if (file !== null) {
              upload.mutate({ file, name: name.trim(), transcript }, { onSuccess: onDone });
            }
          }}
        >
          Save voice
        </Button>
      </Group>
    </Stack>
  );
}

/** Renaming a voice, and correcting what its recording says. The recording stays. */
function RenameVoiceForm({ voice, onDone }: { voice: Voice; onDone: () => void }) {
  const update = useUpdateVoice();
  const close = useRequestClose() ?? onDone;
  const [name, setName] = useState(voice.name);
  const [transcript, setTranscript] = useState(voice.transcript);
  useUnsavedChanges((name !== voice.name || transcript !== voice.transcript) && !update.isSuccess, VOICE_DISCARD);
  const problem =
    name.trim() === "" ? "Give the voice a name." : transcript.trim() === "" ? "Write what the recording says." : null;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (problem === null) {
          update.mutate({ voiceId: voice.id, body: { name: name.trim(), transcript } }, { onSuccess: onDone });
        }
      }}
    >
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          The recording stays. A speech that is already being made keeps the words it started with.
        </Text>
        <TextInput
          label="Name"
          value={name}
          maxLength={NAME_MAX_CHARS}
          onChange={(event) => setName(event.currentTarget.value)}
          data-autofocus
        />
        <Textarea
          label="What the recording says"
          description={`${transcript.trim().length} of ${TRANSCRIPT_MAX_CHARS} characters.`}
          value={transcript}
          onChange={(event) => setTranscript(event.currentTarget.value)}
          autosize
          minRows={3}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" loading={update.isPending} disabled={problem !== null} title={problem ?? undefined}>
            Save
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

/** Where the voice is used, and the speech the Voice playground made with it. */
function VoiceDetail({ voice, onRename }: { voice: Voice; onRename: () => void }) {
  const usage = useVoiceDeletionPreview(voice.id);
  const runs = useVoiceLabRuns();
  const made = useMemo(
    () => (runs.data?.pages.flat() ?? []).filter((run) => run.voice?.id === voice.id && run.url !== null).slice(0, 5),
    [runs.data, voice.id],
  );

  return (
    <Stack gap="md">
      <Group>
        <Button size="xs" variant="default" leftSection={<Icons.edit size={ICON_SIZE.button} />} onClick={onRename}>
          Rename…
        </Button>
      </Group>
      <AudioPlayer key={voice.id} src={voice.url} label={voice.name} duration={voice.duration_s} preload="metadata" />
      <Stack gap={2}>
        <Text size="xs" c="dimmed">
          What the recording says
        </Text>
        <Text size="sm">“{voice.transcript}”</Text>
      </Stack>
      <KeyValueList
        labelWidth={130}
        items={[
          {
            label: "Used by",
            value: usage.isLoading
              ? "…"
              : usage.data && usage.data.used_by.length > 0
                ? usage.data.used_by.join(" · ")
                : "Nothing: it can be deleted.",
          },
          { label: "Made by", value: originText(voice) },
          { label: "Length", value: formatSeconds(voice.duration_s) },
          { label: "File", value: `${audioFormatLabel(voice.mime)} · ${formatBytes(voice.size_bytes)}` },
          { label: "Saved", value: <TimeAgo time={voice.created_at} size="sm" c="inherit" /> },
        ]}
      />
      <Stack gap="xs">
        <Text size="sm" fw={600}>
          Samples: speech made with this voice
        </Text>
        {made.length === 0 ? (
          <Text size="sm" c="dimmed">
            None among the newest runs of the Voice playground. Clone or direct this voice there to
            hear it read another text.
          </Text>
        ) : (
          made.map((run) => (
            <Stack key={run.id} gap={2}>
              <AudioPlayer src={run.url as string} label={`Speech ${run.id}`} duration={run.duration_s} variant="compact" preload="none" />
              <Group gap="xs" wrap="nowrap">
                <Text size="xs" c="dimmed" lineClamp={1} style={{ flex: 1 }}>
                  {run.text}
                </Text>
                <Anchor component={Link} to={`/lab/voice?run=${run.id}`} size="xs">
                  Open run {run.id}
                </Anchor>
              </Group>
            </Stack>
          ))
        )}
      </Stack>
    </Stack>
  );
}

/**
 * The Voices library (§4.16, UX-030): every saved voice (a clean recording and its exact words)
 * as a card with its player, search and a "Made by" filter. A voice opens in a drawer
 * (`?voice=`) with where it is used and the speech made with it; it can be renamed, and deleted
 * through the one `DeleteDialog`, which keeps a voice that a character or a project's narrator
 * still speaks with and says so.
 */
export function VoicesLibrary() {
  const voices = useVoices();
  const items = useMemo(() => voices.data ?? [], [voices.data]);
  const [openId, setOpenId] = useUrlParam("voice", OPEN_VOICE, { history: "push" });
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<Voice | null>(null);
  const [deleting, setDeleting] = useState<{ id: number; name: string }[] | null>(null);
  const deletion = useVoicesDeletion({
    items: deleting,
    onClose: () => setDeleting(null),
    onFinished: (deleted) => openId !== null && deleted.includes(openId) && setOpenId(null),
  });
  const opened = openId !== null ? (items.find((voice) => voice.id === openId) ?? null) : null;
  const around = neighbours(
    items.map((voice) => voice.id),
    openId,
  );

  const query: GalleryQuery = {
    isLoading: voices.isLoading,
    isError: voices.isError,
    error: voices.error,
    refetch: voices.refetch,
    isRefetching: voices.isRefetching,
    hasNextPage: false,
    fetchNextPage: () => undefined,
    isFetchingNextPage: false,
  };

  const addButton = (
    <Button size="xs" leftSection={<Icons.add size={ICON_SIZE.button} />} onClick={() => setAdding(true)}>
      Add a voice
    </Button>
  );

  return (
    <LibraryGrid
      items={items}
      keyOf={keyOf}
      searchText={searchText}
      noun={NOUN}
      query={query}
      onOpen={(id) => setOpenId(id)}
      description="A saved voice is a clean recording and its exact words: the Voice playground clones it, a character speaks with it, and a project's narrator can read the script with it."
      actions={addButton}
      filters={FILTERS}
      minCardWidth={260}
      skeletonRatio={4}
      emptyTitle="No saved voices yet."
      emptyDescription="Add a recording, or save a speech from a run of the Voice playground."
      emptyAction={addButton}
      renderCard={(voice, context) => (
        <MediaCard
          itemKey={voice.id}
          selection={context.selection}
          focused={context.focused}
          open={openId === voice.id}
          onOpen={() => setOpenId(voice.id)}
          label={voice.name}
          preview={<AudioPreview src={voice.url} label={voice.name} durationS={voice.duration_s} />}
          title={voice.name}
          subtitle={`“${voice.transcript}”`}
          meta={`${originText(voice)} · ${formatSeconds(voice.duration_s)}`}
          actions={[
            { label: "Rename…", icon: Icons.edit, onClick: () => setRenaming(voice) },
            {
              label: "Delete…",
              icon: Icons.delete,
              destructive: true,
              onClick: () => setDeleting([{ id: voice.id, name: voice.name }]),
            },
          ]}
        />
      )}
      bulkActions={(selected) => [
        {
          id: "delete",
          label: "Delete…",
          icon: Icons.delete,
          destructive: true,
          onRun: () => setDeleting(selected.map((voice) => ({ id: voice.id, name: voice.name }))),
        },
      ]}
    >
      <RunDrawer
        runId={openId}
        noun="voice"
        onClose={() => setOpenId(null)}
        title={opened?.name}
        error={openId !== null && voices.data && opened === null ? new ApiError("This voice is gone.", 404) : null}
        onDelete={opened ? () => setDeleting([{ id: opened.id, name: opened.name }]) : undefined}
        onPrevious={around.previous !== null ? () => setOpenId(around.previous) : null}
        onNext={around.next !== null ? () => setOpenId(around.next) : null}
        ratio={4}
      >
        {opened && <VoiceDetail voice={opened} onRename={() => setRenaming(opened)} />}
      </RunDrawer>

      <GuardedModal opened={adding} onClose={() => setAdding(false)} title="Add a voice" size="lg">
        {adding && <AddVoiceForm onDone={() => setAdding(false)} />}
      </GuardedModal>
      <GuardedModal opened={renaming !== null} onClose={() => setRenaming(null)} title="Rename the voice" size="lg">
        {renaming !== null && <RenameVoiceForm key={renaming.id} voice={renaming} onDone={() => setRenaming(null)} />}
      </GuardedModal>
      <DeleteDialog {...deletion} />
    </LibraryGrid>
  );
}
