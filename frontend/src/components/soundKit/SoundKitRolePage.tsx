import { useMemo, useState } from "react";
import {
  Button,
  Group,
  NumberInput,
  Paper,
  Select,
  Stack,
  Text,
  Textarea,
  Title,
} from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";

import { ApiError, describeError } from "../../api/errors";
import {
  requestDeleteKitTake,
  requestSetKitTakeState,
  SOUND_KIT_KEY,
  useSetKitTakeState,
  useStartKitBatch,
  type KitRole,
  type KitSettableState,
  type KitSource,
  type KitTake,
  type SoundKit,
} from "../../api/soundKit";
import { notify } from "../../ui/notify";
import { PaidButton } from "../../ui/PaidButton";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import {
  sourceDetail,
  callsText,
  defaultForm,
  factsText,
  formProblem,
  kindText,
  originText,
  sourcesToShow,
  takeStatus,
  takesOf,
  targetStatus,
  targetText,
  type KitBatchForm,
} from "./soundKitView";
import { BackLink } from "../../ui/BackLink";
import { StatusBadge, toStatus } from "../../ui/status";
import { AudioPlayer } from "../../ui/media";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { KeyValueList } from "../../ui/KeyValueList";
import { DeleteDialog, runBulk, type BulkAction } from "../../ui/selection";
import { urlParam, useUrlParam } from "../../ui/useUrlState";
import { LibraryGrid } from "../lab/library";
import {
  AudioPreview,
  MediaCard,
  RunDrawer,
  neighbours,
  type CardAction,
  type GalleryFilter,
  type GalleryQuery,
} from "../lab/playground";

const ENERGY_OPTIONS = [
  { value: "", label: "Not set" },
  { value: "soft", label: "Soft" },
  { value: "medium", label: "Medium" },
  { value: "bold", label: "Bold" },
];

const NOUN = ["take", "takes"] as const;

const keyOf = (take: KitTake) => take.id;
const labelOf = (take: KitTake) => `Take ${take.id}, hit ${take.hit_index + 1}`;
const searchText = (take: KitTake) => `${take.id} ${take.prompt ?? ""} ${take.seed ?? ""} ${take.energy ?? ""} ${originText(take)}`;

const FILTERS: GalleryFilter<KitTake>[] = [
  {
    param: "state",
    name: "Choice",
    options: [
      { value: "kept", label: "Kept" },
      { value: "candidate", label: "To listen to" },
      { value: "dropped", label: "Dismissed earlier" },
    ],
    test: (take, value) => take.state === value,
  },
  {
    param: "checks",
    name: "Checks",
    options: [
      { value: "passed", label: "Passed" },
      { value: "failed", label: "Did not pass" },
    ],
    test: (take, value) => (value === "passed" ? take.passed : !take.passed),
  },
];

const OPEN_TAKE = urlParam.id();

/** The bulk bar's Keep and "Put back to listen", take by take, with an Undo to each take's own choice. */
function choiceActions(selected: KitTake[], onSettled: () => void): BulkAction[] {
  const before = new Map(selected.map((take) => [take.id, take.state]));
  const back = (take: KitTake): KitSettableState => (before.get(take.id) === "kept" ? "kept" : "candidate");
  function run(targets: KitTake[], to: KitSettableState) {
    void runBulk({
      verb: to === "kept" ? { label: "Keep", doing: "Keeping", done: "kept" } : { label: "Put back", doing: "Putting back", done: "put back to listen to" },
      noun: NOUN,
      items: targets,
      keyOf,
      labelOf,
      run: (take) => requestSetKitTakeState(take.id, to),
      undo: { verb: { label: "Undo", doing: "Undoing", done: "undone" }, run: (take) => requestSetKitTakeState(take.id, back(take)) },
      onSettled,
    });
  }
  const toKeep = selected.filter((take) => take.state !== "kept");
  const toPutBack = selected.filter((take) => take.state !== "candidate");
  return [
    {
      id: "keep",
      label: "Keep",
      icon: Icons.accept,
      applies: toKeep.length,
      skipReason: "are kept already",
      noneReason: "The selected takes are kept already.",
      onRun: () => run(toKeep, "kept"),
    },
    {
      id: "candidate",
      label: "Put back to listen to",
      icon: Icons.toReview,
      inMenu: true,
      applies: toPutBack.length,
      skipReason: "are still to listen to",
      noneReason: "The selected takes are still to listen to.",
      onRun: () => run(toPutBack, "candidate"),
    },
  ];
}

/**
 * One role of the kit (§4.16, UX-030): the generate form, what is being made, and the takes in the
 * library grid, with search, filters (choice, checks), selection and bulk **Keep**, **Put back to
 * listen to** (both with Undo) and **Drop…**. A take opens in a drawer (`?take=`). Dropping a take
 * deletes its row and file for good, so it always asks first, naming the takes.
 */
export function SoundKitRolePage({
  kit,
  role,
  onBack,
}: {
  kit: SoundKit;
  role: KitRole;
  onBack: () => void;
}) {
  const queryClient = useQueryClient();
  // Kept first, then those to listen to, newest first, then those dismissed earlier.
  const takes = useMemo(() => {
    const { shown, dropped } = takesOf(kit, role);
    return [...shown, ...dropped];
  }, [kit, role]);
  const sources = sourcesToShow(kit, role);
  const [openId, setOpenId] = useUrlParam("take", OPEN_TAKE, { history: "push" });
  const [dropping, setDropping] = useState<KitTake[] | null>(null);
  const opened = openId !== null ? (takes.find((take) => take.id === openId) ?? null) : null;
  const around = neighbours(takes.map(keyOf), openId);
  const refresh = () => void queryClient.invalidateQueries({ queryKey: SOUND_KIT_KEY });
  const setState = (take: KitTake, state: KitSettableState) =>
    void requestSetKitTakeState(take.id, state).then(refresh, (error: unknown) =>
      notify.error({ title: "The take was not changed", message: describeError(error) }),
    );

  const query: GalleryQuery = {
    isLoading: false,
    isError: false,
    error: null,
    refetch: () => undefined,
    isRefetching: false,
    hasNextPage: false,
    fetchNextPage: () => undefined,
    isFetchingNextPage: false,
  };

  return (
    <Stack gap="md">
      <BackLink onClick={onBack}>All roles</BackLink>
      <Group justify="space-between" align="flex-start">
        <Stack gap={2}>
          <Title order={3}>{role.label}</Title>
          <Text size="sm" c="dimmed">
            {kindText(role)} Keep {role.target_min} to {role.target_max} takes that sound like the
            same sound.
          </Text>
        </Stack>
        <StatusBadge size="lg" status={targetStatus(role)} label={targetText(role)} />
      </Group>

      <Paper withBorder p="md" maw={1100}>
        <GenerateForm kit={kit} role={role} />
      </Paper>

      {sources.length > 0 && (
        <Paper withBorder p="md" maw={1100}>
          <Stack gap="xs">
            <Text fw={600}>Being made</Text>
            {sources.map((source) => (
              <SourceRow key={source.id} source={source} />
            ))}
          </Stack>
        </Paper>
      )}

      <LibraryGrid
        items={takes}
        keyOf={keyOf}
        searchText={searchText}
        noun={NOUN}
        query={query}
        onOpen={(id) => setOpenId(id)}
        filters={FILTERS}
        minCardWidth={260}
        skeletonRatio={4}
        emptyTitle="No takes yet."
        emptyDescription="Generate some above: each file is cut into one take per hit."
        renderCard={(take, context) => (
          <MediaCard
            itemKey={take.id}
            selection={context.selection}
            focused={context.focused}
            open={openId === take.id}
            onOpen={() => setOpenId(take.id)}
            label={labelOf(take)}
            preview={<AudioPreview src={take.url} label={labelOf(take)} durationS={take.duration_s} />}
            title={labelOf(take)}
            subtitle={factsText(take)}
            status={<TakeBadges take={take} />}
            actions={takeActions(take, () => setDropping([take]), setState)}
          />
        )}
        bulkActions={(selected) => [
          ...choiceActions(selected, refresh),
          {
            id: "drop",
            label: "Delete…",
            icon: Icons.delete,
            destructive: true,
            onRun: () => setDropping(selected),
          },
        ]}
      >
        <RunDrawer
          runId={openId}
          noun="take"
          deleteLabel="Delete…"
          onClose={() => setOpenId(null)}
          title={opened ? labelOf(opened) : undefined}
          status={opened ? <TakeBadges take={opened} /> : undefined}
          error={openId !== null && opened === null ? new ApiError("This take is gone.", 404) : null}
          onDelete={opened ? () => setDropping([opened]) : undefined}
          onPrevious={around.previous !== null ? () => setOpenId(around.previous) : null}
          onNext={around.next !== null ? () => setOpenId(around.next) : null}
          ratio={4}
        >
          {opened && <TakeDetail take={opened} />}
        </RunDrawer>
        <DropTakesDialog
          takes={dropping}
          onClose={() => setDropping(null)}
          onFinished={(dropped) => openId !== null && dropped.includes(openId) && setOpenId(null)}
        />
      </LibraryGrid>
    </Stack>
  );
}

/** The ⋯ menu of a take: Keep or put back, and Drop… (which asks). */
function takeActions(
  take: KitTake,
  askDrop: () => void,
  setState: (take: KitTake, state: KitSettableState) => void,
): CardAction[] {
  const actions: CardAction[] = [];
  const set = (state: KitSettableState) => () => setState(take, state);
  if (take.state !== "kept") {
    actions.push({ label: "Keep", icon: Icons.accept, onClick: set("kept") });
  }
  if (take.state !== "candidate") {
    actions.push({ label: "Put back to listen to", icon: Icons.toReview, onClick: set("candidate") });
  }
  actions.push({ label: "Delete…", icon: Icons.delete, destructive: true, onClick: askDrop });
  return actions;
}

/** The choice and the checks of a take, as badges. */
function TakeBadges({ take }: { take: KitTake }) {
  const decision = takeStatus(take);
  return (
    <Group gap={4} wrap="nowrap">
      <StatusBadge status={decision.status} label={decision.label} />
      <StatusBadge
        status={take.passed ? "done" : "warning"}
        label={take.passed ? "Passed" : "Did not pass"}
        withIcon={false}
      />
    </Group>
  );
}

/** A take in the drawer: the player, the choice, the measurements and where it came from. */
function TakeDetail({ take }: { take: KitTake }) {
  const change = useSetKitTakeState();
  return (
    <Stack gap="md">
      <AudioPlayer key={take.id} src={take.url} label={labelOf(take)} duration={take.duration_s} preload="metadata" />
      <Group gap="xs">
        {take.state !== "kept" && (
          <Button
            size="xs"
            leftSection={<Icons.accept size={ICON_SIZE.button} />}
            loading={change.isPending && change.variables?.state === "kept"}
            onClick={() => change.mutate({ takeId: take.id, state: "kept" })}
          >
            Keep
          </Button>
        )}
        {take.state !== "candidate" && (
          <Button
            size="xs"
            variant="default"
            loading={change.isPending && change.variables?.state === "candidate"}
            onClick={() => change.mutate({ takeId: take.id, state: "candidate" })}
          >
            Put back to listen to
          </Button>
        )}
      </Group>
      {change.isError && (
        <Text size="xs" c="red">
          {describeError(change.error)}
        </Text>
      )}
      {take.passed ? (
        <Text size="sm" c="green">
          Passed the checks.
        </Text>
      ) : (
        <Text size="sm" c="orange">
          {take.problems.join(" ")}
          {take.state === "kept" ? " Kept although it failed a check." : ""}
        </Text>
      )}
      <KeyValueList
        labelWidth={130}
        items={[
          { label: "Measured", value: factsText(take) },
          { label: "From", value: `${originText(take)}${take.energy ? `, ${take.energy}` : ""}` },
          { label: "Prompt", value: take.prompt },
          { label: "Hit", value: `${take.hit_index + 1} of its recording (source ${take.source_id})` },
        ]}
      />
    </Stack>
  );
}

/** The one dialog that drops takes: it names them, asks once in red, and drops them one by one. */
function DropTakesDialog({
  takes,
  onClose,
  onFinished,
}: {
  takes: KitTake[] | null;
  onClose: () => void;
  onFinished: (dropped: number[]) => void;
}) {
  const queryClient = useQueryClient();
  return (
    <DeleteDialog
      opened={takes !== null}
      onClose={onClose}
      noun={NOUN}
      verb={{ label: "Delete", doing: "Deleting", done: "deleted" }}
      title={takes?.length === 1 ? `Delete ${labelOf(takes[0])}?` : `Delete ${takes?.length ?? 0} takes?`}
      items={(takes ?? []).map((take) => ({ key: String(take.id), label: labelOf(take) }))}
      description={(count) =>
        `${count === 1 ? "The take and its sound file are" : `These ${count} takes and their sound files are`} deleted for good. It cannot be undone.`
      }
      deleteItem={(key) => requestDeleteKitTake(Number(key))}
      onSettled={() => void queryClient.invalidateQueries({ queryKey: SOUND_KIT_KEY })}
      onFinished={(keys) => onFinished(keys.map(Number))}
    />
  );
}

function GenerateForm({ kit, role }: { kit: SoundKit; role: KitRole }) {
  const [form, setForm] = useState<KitBatchForm>(() => defaultForm(role));
  const start = useStartKitBatch();
  const problem = formProblem(form, kit);
  const calls = callsText(form.calls, kit.model_label);

  function update(changes: Partial<KitBatchForm>) {
    setForm((current) => ({ ...current, ...changes }));
  }

  function begin() {
    start.mutate(
      {
        role: role.name,
        prompt: form.prompt,
        calls: form.calls,
        seconds: form.seconds,
        energy: form.energy === "" ? null : form.energy,
      },
      {
        onSuccess: (started) =>
          notify.started(`${started.calls} ${started.calls === 1 ? "call" : "calls"}`, {
            detail: "Each file is cut into takes when it is ready; they appear below.",
          }),
      },
    );
  }

  return (
    <Stack gap="sm">
      <Text fw={600}>Generate takes</Text>
      <Textarea
        label="Prompt"
        description='Sent as "TrackType: SFX. …". For single hits, ask for separate hits with silence between them: each file is cut into one take per hit.'
        autosize
        minRows={2}
        maxRows={6}
        value={form.prompt}
        onChange={(event) => update({ prompt: event.currentTarget.value })}
      />
      <Group align="flex-end" grow>
        <NumberInput
          label="Calls"
          description="One file each, with a seed of its own."
          min={1}
          max={kit.max_calls_per_batch}
          step={1}
          allowDecimal={false}
          value={form.calls}
          onChange={(value) => update({ calls: typeof value === "number" ? value : NaN })}
        />
        <NumberInput
          label="Seconds per file"
          min={kit.min_seconds}
          max={kit.max_seconds}
          step={0.5}
          decimalScale={2}
          value={form.seconds}
          onChange={(value) => update({ seconds: typeof value === "number" ? value : NaN })}
        />
        <Select
          label="Energy (optional)"
          data={ENERGY_OPTIONS}
          value={form.energy}
          allowDeselect={false}
          onChange={(value) => update({ energy: (value ?? "") as KitBatchForm["energy"] })}
        />
      </Group>
      <Text size="sm" fw={600}>
        This makes {calls} on the remote server.
      </Text>
      <Group>
        <PaidButton
          cost={{ remoteJobs: form.calls, remoteUnit: "call" }}
          confirm={{
            title: `Generate ${calls}?`,
            body: `This sends ${calls} to the remote server for the ${role.label.toLowerCase()} role, each ${form.seconds} s long. Each file is cut into takes when it is ready.`,
            confirmLabel: "Generate",
          }}
          onConfirm={begin}
          loading={start.isPending}
          disabled={problem !== null}
        >
          Generate…
        </PaidButton>
        <Button variant="subtle" size="xs" onClick={() => setForm(defaultForm(role))}>
          Back to the starting prompt
        </Button>
      </Group>
      {problem !== null && (
        <Text size="xs" c="dimmed">
          {problem}
        </Text>
      )}
    </Stack>
  );
}

function SourceRow({ source }: { source: KitSource }) {
  return (
    <Group gap="sm" wrap="nowrap" align="flex-start">
      <StatusBadge
        status={toStatus(source.status, "soundSource")}
        detail={sourceDetail(source)}
        style={{ flexShrink: 0 }}
      />
      {source.job && source.status !== "done" && <JobStatusBadge job={source.job} />}
      <Stack gap={0} style={{ minWidth: 0 }}>
        <Text size="xs" c="dimmed">
          {originText(source)}
          {source.status === "done" ? `, ${source.takes} takes` : ""}
        </Text>
        {source.problem && (
          <Text size="xs" c={source.status === "failed" ? "red" : "orange"}>
            {source.problem}
          </Text>
        )}
      </Stack>
    </Group>
  );
}
