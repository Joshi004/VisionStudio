import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Group,
  Modal,
  NumberInput,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  Title,
} from "@mantine/core";

import { describeError } from "../../api/errors";
import {
  useDeleteKitTake,
  useSetKitTakeState,
  useStartKitBatch,
  type KitRole,
  type KitSettableState,
  type KitSource,
  type KitTake,
  type SoundKit,
} from "../../api/soundKit";
import { askConfirm } from "../common/confirm";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import {
  SOURCE_STATUS,
  callsText,
  defaultForm,
  factsText,
  formProblem,
  kindText,
  originText,
  sourcesToShow,
  stateBadge,
  takesOf,
  targetColor,
  targetText,
  type KitBatchForm,
} from "./soundKitView";

const ENERGY_OPTIONS = [
  { value: "", label: "Not set" },
  { value: "soft", label: "Soft" },
  { value: "medium", label: "Medium" },
  { value: "bold", label: "Bold" },
];

/** One role of the kit: the generate form, what is being made, and the takes to curate. */
export function SoundKitRolePage({
  kit,
  role,
  onBack,
}: {
  kit: SoundKit;
  role: KitRole;
  onBack: () => void;
}) {
  const { shown, dropped } = takesOf(kit, role);
  const sources = sourcesToShow(kit, role);

  return (
    <Stack gap="md" maw={1100}>
      <Group>
        <Button variant="subtle" size="xs" onClick={onBack}>
          ← All roles
        </Button>
      </Group>
      <Group justify="space-between" align="flex-start">
        <Stack gap={2}>
          <Title order={3}>{role.label}</Title>
          <Text size="sm" c="dimmed">
            {kindText(role)} Keep {role.target_min} to {role.target_max} takes that sound like
            the same sound. Dropping a take deletes it and its file for good.
          </Text>
        </Stack>
        <Badge size="lg" color={targetColor(role)} variant="light">
          {targetText(role)}
        </Badge>
      </Group>

      <Paper withBorder p="md" radius="md">
        <GenerateForm kit={kit} role={role} />
      </Paper>

      {sources.length > 0 && (
        <Paper withBorder p="md" radius="md">
          <Stack gap="xs">
            <Text fw={600}>Being made</Text>
            {sources.map((source) => (
              <SourceRow key={source.id} source={source} />
            ))}
          </Stack>
        </Paper>
      )}

      {shown.length === 0 ? (
        <Text size="sm" c="dimmed">
          No takes yet. Generate some above.
        </Text>
      ) : (
        <SimpleGrid cols={{ base: 1, md: 2 }}>
          {shown.map((take) => (
            <TakeCard key={take.id} take={take} />
          ))}
        </SimpleGrid>
      )}

      {dropped.length > 0 && (
        <details>
          <summary>
            <Text span size="sm">
              Dropped earlier, not deleted yet ({dropped.length})
            </Text>
          </summary>
          <SimpleGrid cols={{ base: 1, md: 2 }} mt="sm">
            {dropped.map((take) => (
              <TakeCard key={take.id} take={take} />
            ))}
          </SimpleGrid>
        </details>
      )}
    </Stack>
  );
}

function GenerateForm({ kit, role }: { kit: SoundKit; role: KitRole }) {
  const [form, setForm] = useState<KitBatchForm>(() => defaultForm(role));
  const [confirming, setConfirming] = useState(false);
  const start = useStartKitBatch();
  const problem = formProblem(form, kit);
  const calls = callsText(form.calls, kit.model_label);

  function update(changes: Partial<KitBatchForm>) {
    setForm((current) => ({ ...current, ...changes }));
  }

  function close() {
    setConfirming(false);
    start.reset();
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
      { onSuccess: () => setConfirming(false) },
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
        This makes {calls} on the GPU server.
      </Text>
      <Group>
        <Button onClick={() => setConfirming(true)} disabled={problem !== null}>
          Generate…
        </Button>
        <Button variant="subtle" size="xs" onClick={() => setForm(defaultForm(role))}>
          Back to the starting prompt
        </Button>
      </Group>
      {problem !== null && (
        <Text size="xs" c="dimmed">
          {problem}
        </Text>
      )}
      {start.isSuccess && !confirming && (
        <Alert color="green" title="Started">
          {start.data.calls} {start.data.calls === 1 ? "call was" : "calls were"} sent. Each file
          is cut into takes when it is ready, and they appear below. You can leave this page.
        </Alert>
      )}

      <Modal opened={confirming} onClose={close} title={`Make ${calls}?`} centered>
        <Stack gap="md">
          <Text size="sm">
            This sends {calls} to the GPU server for the {role.label.toLowerCase()} role, each{" "}
            {form.seconds} s long. Nothing is sent until you start it.
          </Text>
          {start.isError && (
            <Alert color="red" title="The batch was not started">
              {describeError(start.error)}
            </Alert>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={close} disabled={start.isPending}>
              Cancel
            </Button>
            <Button onClick={begin} loading={start.isPending}>
              Start the calls
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}

function SourceRow({ source }: { source: KitSource }) {
  const status = SOURCE_STATUS[source.status];
  return (
    <Group gap="sm" wrap="nowrap" align="flex-start">
      <Badge color={status.color} variant="light" style={{ flexShrink: 0 }}>
        {status.label}
      </Badge>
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

function TakeCard({ take }: { take: KitTake }) {
  const change = useSetKitTakeState();
  const drop = useDeleteKitTake();
  const badge = stateBadge(take);
  const busy = change.isPending || drop.isPending;

  function set(state: KitSettableState) {
    change.mutate({ takeId: take.id, state });
  }

  return (
    <Paper
      withBorder
      p="sm"
      radius="md"
      style={
        take.state === "kept" ? { borderColor: "var(--mantine-color-green-6)" } : undefined
      }
    >
      <Stack gap={6}>
        <Group justify="space-between" wrap="nowrap">
          <Group gap="xs">
            <Badge color={badge.color} variant="light">
              {badge.label}
            </Badge>
            <Badge color={take.passed ? "teal" : "orange"} variant="outline">
              {take.passed ? "Passed" : "Did not pass"}
            </Badge>
          </Group>
          <Text size="xs" c="dimmed">
            Take {take.id}, hit {take.hit_index + 1}
          </Text>
        </Group>
        <audio controls preload="none" src={take.url} style={{ width: "100%" }} />
        <Text size="xs" c="dimmed">
          {factsText(take)}
        </Text>
        {take.passed ? (
          <Text size="xs" c="green">
            Passed the checks.
          </Text>
        ) : (
          <Text size="xs" c="orange">
            {take.problems.join(" ")}
          </Text>
        )}
        {take.state === "kept" && !take.passed && (
          <Text size="xs" c="orange" fw={600}>
            Kept although it failed a check.
          </Text>
        )}
        <Text size="xs" c="dimmed" lineClamp={2} title={take.prompt ?? undefined}>
          {originText(take)}
          {take.energy ? `, ${take.energy}` : ""}
          {take.prompt ? `: ${take.prompt}` : ""}
        </Text>
        <Group gap="xs">
          {take.state !== "kept" && (
            <Button size="xs" color="green" onClick={() => set("kept")} loading={busy}>
              Keep
            </Button>
          )}
          <Button
            size="xs"
            variant="default"
            color="red"
            title="Deletes the take and its file for good."
            onClick={() =>
              void askConfirm({
                title: `Delete take ${take.id} and its file?`,
                body: `Take ${take.id}, hit ${take.hit_index + 1}, and its sound file are deleted. This cannot be undone.`,
                confirmLabel: "Delete take",
                destructive: true,
              }).then((confirmed) => confirmed && drop.mutate(take.id))
            }
            loading={busy}
          >
            Drop
          </Button>
          {take.state !== "candidate" && (
            <Button size="xs" variant="subtle" onClick={() => set("candidate")} loading={busy}>
              Undo
            </Button>
          )}
        </Group>
        {(change.isError || drop.isError) && (
          <Text size="xs" c="red">
            {describeError(change.error ?? drop.error)}
          </Text>
        )}
      </Stack>
    </Paper>
  );
}
