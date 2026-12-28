import { useState } from "react";
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  Modal,
  NumberInput,
  Stack,
  Table,
  Text,
  Textarea,
  TextInput,
  Title,
} from "@mantine/core";

import { errorText } from "../api/client";
import {
  useAddPrice,
  useChangePrice,
  useConfirmPrice,
  usePrices,
  type Price,
} from "../api/prices";
import { formatDate, formatDay, plural, rate, todayUtc } from "../format";

/** One model's prices: the one a run started today would use, and the others by date. */
type ModelPrices = { key: string; shown: Price; others: Price[] };
type Editing = { price: Price; mode: "edit" | "new" };

function byModel(prices: Price[]): ModelPrices[] {
  const groups = new Map<string, Price[]>();
  for (const price of prices) {
    const key = `${price.provider}/${price.model}`;
    groups.set(key, [...(groups.get(key) ?? []), price]); // newest first, as the API sorts them
  }
  return [...groups.entries()]
    .map(([key, rows]) => {
      const shown = rows.find((row) => row.current) ?? rows[0];
      return { key, shown, others: rows.filter((row) => row !== shown) };
    })
    .sort(
      (a, b) =>
        Number(b.shown.default_target) - Number(a.shown.default_target) ||
        a.shown.label.localeCompare(b.shown.label),
    );
}

/** Prices: each model's dated price per 1M tokens, for the owner to confirm (§4.8, §4.11). */
export function PricesPage() {
  const prices = usePrices();
  const [editing, setEditing] = useState<Editing | null>(null);

  const models = byModel(prices.data ?? []);
  const open = models.filter((model) => model.shown.current && !model.shown.confirmed_at);

  return (
    <Stack gap="md">
      <Title order={2}>Prices</Title>
      <Text c="dimmed" size="sm" maw={820}>
        What each model costs per 1 million tokens. Costs are always worked out from these prices,
        never typed in. Compare each row with its source, then confirm it: a run starts only when
        every model in it has a confirmed price.
      </Text>

      {prices.isPending && <Loader size="sm" />}
      {prices.isError && <Alert color="red">{prices.error.message}</Alert>}
      {prices.isSuccess && models.length === 0 && <Text c="dimmed">No prices yet.</Text>}
      {open.length > 0 && (
        <Alert color="yellow">
          {plural(open.length, "price")} {open.length === 1 ? "is" : "are"} waiting for you to
          confirm.
        </Alert>
      )}
      {models.length > 0 && (
        <Card withBorder>
          <Table.ScrollContainer minWidth={980}>
            <Table fz="sm" verticalSpacing="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Model</Table.Th>
                  <Table.Th ta="right">Input</Table.Th>
                  <Table.Th ta="right">Output</Table.Th>
                  <Table.Th ta="right">Cached input</Table.Th>
                  <Table.Th>Valid from</Table.Th>
                  <Table.Th>Source</Table.Th>
                  <Table.Th>Confirmed</Table.Th>
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {models.map((model) => (
                  <ModelRows key={model.key} model={model} onEdit={setEditing} />
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Card>
      )}
      {editing && (
        <PriceForm
          key={`${editing.mode}:${editing.price.id}`}
          editing={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </Stack>
  );
}

function ModelRows({ model, onEdit }: { model: ModelPrices; onEdit: (next: Editing) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PriceRow price={model.shown} onEdit={onEdit}>
        {model.others.length > 0 && (
          <Anchor component="button" type="button" size="xs" onClick={() => setOpen(!open)}>
            {open ? "Hide" : "Show"} {plural(model.others.length, "other price")}
          </Anchor>
        )}
      </PriceRow>
      {open && model.others.map((price) => <PriceRow key={price.id} price={price} other onEdit={onEdit} />)}
    </>
  );
}

function PriceRow({
  price,
  other = false,
  onEdit,
  children,
}: {
  price: Price;
  /** A price of the same model that is not the one in force. */
  other?: boolean;
  onEdit: (next: Editing) => void;
  children?: React.ReactNode;
}) {
  const later = !price.current && price.valid_from > todayUtc();
  return (
    <Table.Tr bg={other ? "gray.0" : undefined}>
      <Table.Td maw={320}>
        {other ? (
          <Text size="sm" c="dimmed">
            {later ? "Not in force yet" : "Older price"}
          </Text>
        ) : (
          <>
            <Group gap={6}>
              <Text size="sm" fw={600}>
                {price.label}
              </Text>
              {!price.default_target && (
                <Badge size="xs" variant="outline" color="gray">
                  optional
                </Badge>
              )}
              {!price.current && (
                <Badge size="xs" variant="light" color="orange">
                  not in force yet
                </Badge>
              )}
            </Group>
            <Text size="xs" c="dimmed">
              {price.model}
            </Text>
          </>
        )}
        {price.note && (
          <Text size="xs" c="dimmed" mt={2}>
            {price.note}
          </Text>
        )}
        {children}
      </Table.Td>
      {(["input_per_m", "output_per_m", "cached_input_per_m"] as const).map((name) => (
        <Table.Td key={name} ta="right" style={{ fontVariantNumeric: "tabular-nums" }}>
          {rate(price.rates[name])}
        </Table.Td>
      ))}
      <Table.Td style={{ whiteSpace: "nowrap" }}>{formatDay(price.valid_from)}</Table.Td>
      <Table.Td>
        {price.source_url ? (
          <Anchor href={price.source_url} target="_blank" size="sm">
            Price page ↗
          </Anchor>
        ) : (
          <Text size="sm" c="dimmed">
            No source
          </Text>
        )}
        <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>
          {price.read_on ? `read ${formatDay(price.read_on)}` : "date not given"}
        </Text>
      </Table.Td>
      <Table.Td>
        <Confirmation price={price} quiet={other} />
      </Table.Td>
      <Table.Td>
        <Group gap="xs" justify="flex-end" wrap="nowrap">
          {!price.in_use && (
            <Button
              size="compact-xs"
              variant="subtle"
              onClick={() => onEdit({ price, mode: "edit" })}
            >
              Edit
            </Button>
          )}
          {!other && (
            <Button size="compact-xs" variant="subtle" onClick={() => onEdit({ price, mode: "new" })}>
              New price
            </Button>
          )}
        </Group>
      </Table.Td>
    </Table.Tr>
  );
}

function Confirmation({ price, quiet }: { price: Price; quiet: boolean }) {
  const confirm = useConfirmPrice();
  if (price.confirmed_at) {
    return (
      <>
        <Text size="sm">✓ Confirmed</Text>
        <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>
          {formatDate(price.confirmed_at)}
        </Text>
      </>
    );
  }
  return (
    <Stack gap={4} align="flex-start">
      <Button
        size="xs"
        variant={quiet ? "default" : "filled"}
        loading={confirm.isPending}
        onClick={() => confirm.mutate(price.id)}
        aria-label={`Confirm the price of ${price.label} valid from ${price.valid_from}`}
      >
        Confirm
      </Button>
      {confirm.isError && (
        <Text size="xs" c="red">
          {errorText(confirm.error, "Not confirmed.")}
        </Text>
      )}
    </Stack>
  );
}

function numberOf(value: string | number): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function initialRate(price: Price, name: string): string | number {
  const value = price.rates[name];
  return typeof value === "number" ? value : "";
}

/** Edits a price no run uses, or adds a new dated one that starts from the old figures. */
function PriceForm({ editing, onClose }: { editing: Editing; onClose: () => void }) {
  const { price, mode } = editing;
  const isNew = mode === "new";
  const add = useAddPrice();
  const change = useChangePrice();
  const [input, setInput] = useState<string | number>(initialRate(price, "input_per_m"));
  const [output, setOutput] = useState<string | number>(initialRate(price, "output_per_m"));
  const [cached, setCached] = useState<string | number>(initialRate(price, "cached_input_per_m"));
  const [validFrom, setValidFrom] = useState(isNew ? todayUtc() : price.valid_from);
  const [source, setSource] = useState(price.source_url ?? "");
  const [readOn, setReadOn] = useState(isNew ? todayUtc() : (price.read_on ?? ""));
  const [note, setNote] = useState(isNew ? "" : (price.note ?? ""));

  const inputValue = numberOf(input);
  const outputValue = numberOf(output);
  const ready = inputValue !== null && outputValue !== null && validFrom !== "";
  const saving = add.isPending || change.isPending;
  const error = add.error ?? change.error;

  function save() {
    if (!ready) return;
    const body = {
      rates: {
        input_per_m: inputValue,
        output_per_m: outputValue,
        cached_input_per_m: numberOf(cached),
      },
      valid_from: validFrom,
      source_url: source.trim() || null,
      read_on: readOn || null,
      note: note.trim() || null,
    };
    if (isNew) {
      add.mutate(
        { provider: price.provider, model: price.model, unit_kind: price.unit_kind, ...body },
        { onSuccess: onClose },
      );
    } else {
      change.mutate({ id: price.id, body }, { onSuccess: onClose });
    }
  }

  return (
    <Modal
      opened
      onClose={onClose}
      title={`${isNew ? "New price" : "Edit the price"}: ${price.label}`}
    >
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          {isNew
            ? "Runs from this date on use the new price. Older runs keep the price they were worked out with."
            : "Changing a price clears its confirmation."}
        </Text>
        <Group grow align="flex-start">
          <NumberInput label="Input" prefix="$" min={0} value={input} onChange={setInput} />
          <NumberInput label="Output" prefix="$" min={0} value={output} onChange={setOutput} />
          <NumberInput
            label="Cached input"
            prefix="$"
            min={0}
            value={cached}
            onChange={setCached}
          />
        </Group>
        <Text size="xs" c="dimmed">
          Per 1 million tokens. Leave cached input empty when the provider has no price for it.
        </Text>
        <Group grow>
          <TextInput
            type="date"
            label="Valid from"
            value={validFrom}
            onChange={(event) => setValidFrom(event.currentTarget.value)}
          />
          <TextInput
            type="date"
            label="Read on"
            value={readOn}
            onChange={(event) => setReadOn(event.currentTarget.value)}
          />
        </Group>
        <TextInput
          label="Source"
          value={source}
          onChange={(event) => setSource(event.currentTarget.value)}
        />
        <Textarea
          label="Note"
          autosize
          minRows={2}
          value={note}
          onChange={(event) => setNote(event.currentTarget.value)}
        />
        {error && <Alert color="red">{errorText(error, "The price was not saved.")}</Alert>}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!ready} loading={saving} onClick={save}>
            {isNew ? "Add the price" : "Save"}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
