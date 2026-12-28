import { useMemo, useState } from "react";
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Checkbox,
  Grid,
  Group,
  Loader,
  NumberInput,
  SegmentedControl,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
} from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { Link, useNavigate } from "react-router";

import { errorText } from "../../api/client";
import { usePrices, type Price } from "../../api/prices";
import {
  useCreateRun,
  useEstimate,
  type Estimate,
  type EstimateTarget,
  type RunIn,
} from "../../api/runs";
import { useSuites, type SuiteSummary } from "../../api/suites";
import { count, money, plural, rate } from "../../format";

/** How long the form rests before the estimate is asked for again. */
const ESTIMATE_PAUSE_MS = 400;
const DEFAULT_CAP_USD = 50;

/** New run: the choices on the left, what they would cost on the right (§4.11). */
export function NewRunPanel({ onClose }: { onClose: () => void }) {
  const suites = useSuites();
  const prices = usePrices();
  const error = suites.error ?? prices.error;

  return (
    <Card withBorder>
      <Group justify="space-between" mb="sm">
        <Text fw={600}>New run</Text>
        <Button size="compact-sm" variant="subtle" onClick={onClose}>
          Close
        </Button>
      </Group>
      {error && <Alert color="red">{error.message}</Alert>}
      {(suites.isPending || prices.isPending) && <Loader size="sm" />}
      {suites.isSuccess && suites.data.length === 0 && (
        <Text size="sm">
          There is no test set yet.{" "}
          <Anchor component={Link} to="/suites">
            Import one first
          </Anchor>
          .
        </Text>
      )}
      {suites.isSuccess && suites.data.length > 0 && prices.isSuccess && (
        <NewRunForm suites={suites.data} prices={prices.data} />
      )}
    </Card>
  );
}

/** One row per model: its price today, or its next one when none is in force. */
function modelsOf(prices: Price[]): Price[] {
  const models = new Map<string, Price>();
  for (const price of prices) {
    if (price.current || !models.has(price.model)) models.set(price.model, price);
  }
  return [...models.values()].sort(
    (a, b) =>
      Number(b.default_target) - Number(a.default_target) || a.label.localeCompare(b.label),
  );
}

function NewRunForm({ suites, prices }: { suites: SuiteSummary[]; prices: Price[] }) {
  const navigate = useNavigate();
  const create = useCreateRun();
  const models = modelsOf(prices);

  const [suiteId, setSuiteId] = useState(
    () => (suites.find((suite) => suite.status === "frozen") ?? suites[0]).id,
  );
  const [picked, setPicked] = useState<string[]>(() =>
    models.filter((model) => model.default_target).map((model) => model.model),
  );
  const [cases, setCases] = useState<"quick" | "all">("quick");
  const [repeats, setRepeats] = useState(3);
  const [cap, setCap] = useState<string | number>(DEFAULT_CAP_USD);
  const [label, setLabel] = useState("");

  const suite = suites.find((candidate) => candidate.id === suiteId) ?? suites[0];
  const capUsd = typeof cap === "number" && cap > 0 ? cap : null;
  const targets = models.filter((model) => picked.includes(model.model));

  // The same body prices the run and starts it. The key says whether the estimate on screen
  // belongs to the form as it is now.
  const body: RunIn | null =
    targets.length === 0 || capUsd === null
      ? null
      : {
          suite_id: suite.id,
          targets: targets.map(({ provider, model }) => ({ provider, model })),
          cases,
          repeats,
          cap_usd: capUsd,
          allow_unconfirmed_prices: false,
        };
  const formKey = JSON.stringify(body);
  const [restedKey] = useDebouncedValue(formKey, ESTIMATE_PAUSE_MS);
  const restedBody = useMemo(() => JSON.parse(restedKey) as RunIn | null, [restedKey]);
  const estimate = useEstimate(restedBody);
  const fresh =
    body !== null &&
    formKey === restedKey &&
    estimate.isSuccess &&
    !estimate.isFetching &&
    !estimate.isPlaceholderData;

  function start() {
    if (!body || !fresh) return;
    create.mutate(
      { ...body, label: label.trim() || null },
      { onSuccess: (run) => navigate(`/runs/${run.id}`) },
    );
  }

  return (
    <Grid gap="xl">
      <Grid.Col span={{ base: 12, lg: 5 }}>
        <Stack gap="md">
          {suites.length > 1 && (
            <Select
              label="Test set"
              allowDeselect={false}
              data={suites.map((entry) => ({ value: String(entry.id), label: entry.title }))}
              value={String(suite.id)}
              onChange={(value) => value && setSuiteId(Number(value))}
            />
          )}
          <Checkbox.Group label="Models" value={picked} onChange={setPicked}>
            <Stack gap="xs" mt={6}>
              {models.map((model) => (
                <Checkbox
                  key={model.model}
                  value={model.model}
                  label={
                    <Group gap={6}>
                      <Text size="sm">{model.label}</Text>
                      {!model.default_target && (
                        <Badge size="xs" variant="outline" color="gray">
                          optional
                        </Badge>
                      )}
                      {!model.confirmed_at && (
                        <Badge size="xs" variant="light" color="orange">
                          price not confirmed
                        </Badge>
                      )}
                    </Group>
                  }
                  description={`${rate(model.rates.input_per_m)} in, ${rate(model.rates.output_per_m)} out per 1M tokens`}
                />
              ))}
            </Stack>
          </Checkbox.Group>
          <Group gap="xl" align="flex-start">
            <div>
              <Text size="sm" fw={500} mb={4}>
                Contracts
              </Text>
              <SegmentedControl
                aria-label="Contracts"
                value={cases}
                onChange={(value) => setCases(value as "quick" | "all")}
                data={[
                  { value: "quick", label: `Quick ${suite.quick_count}` },
                  { value: "all", label: `All ${suite.case_count}` },
                ]}
              />
            </div>
            <div>
              <Text size="sm" fw={500} mb={4}>
                Repeats
              </Text>
              <SegmentedControl
                aria-label="Repeats"
                value={String(repeats)}
                onChange={(value) => setRepeats(Number(value))}
                data={["1", "2", "3", "4", "5"]}
              />
            </div>
          </Group>
          <Group grow align="flex-start">
            <NumberInput
              label="Budget cap"
              description="The run stops starting calls here"
              prefix="$"
              min={0}
              decimalScale={2}
              value={cap}
              onChange={setCap}
              error={capUsd === null ? "Give an amount above $0" : undefined}
            />
            <TextInput
              label="Label"
              description="Optional, for the list"
              maxLength={200}
              value={label}
              onChange={(event) => setLabel(event.currentTarget.value)}
            />
          </Group>
        </Stack>
      </Grid.Col>
      <Grid.Col span={{ base: 12, lg: 7 }}>
        <Stack gap="sm">
          <Group justify="space-between">
            <Text size="sm" fw={500}>
              Estimate
            </Text>
            {body !== null && !fresh && !estimate.isError && (
              <Group gap="xs">
                <Loader size="xs" />
                <Text size="xs" c="dimmed">
                  Working it out…
                </Text>
              </Group>
            )}
          </Group>
          {targets.length === 0 && (
            <Text size="sm" c="dimmed">
              Tick at least one model.
            </Text>
          )}
          {estimate.isError && body !== null && (
            <Alert color="red">{errorText(estimate.error, "There is no estimate.")}</Alert>
          )}
          {body !== null && estimate.data && !estimate.isError && (
            <EstimateView estimate={estimate.data} dim={!fresh} />
          )}
          {create.isError && (
            <Alert color="red">{errorText(create.error, "The run did not start.")}</Alert>
          )}
          <Group justify="flex-end">
            <Button
              disabled={!fresh || !estimate.data?.can_start}
              loading={create.isPending}
              onClick={start}
            >
              {fresh && estimate.data?.can_start
                ? `Start, about ${money(estimate.data.total_usd)}`
                : "Start"}
            </Button>
          </Group>
        </Stack>
      </Grid.Col>
    </Grid>
  );
}

/** The number of calls and what they would cost, with the calculation and any refusals. */
function EstimateView({ estimate, dim }: { estimate: Estimate; dim: boolean }) {
  const [open, setOpen] = useState(false);
  const targets = estimate.targets as unknown as EstimateTarget[];
  return (
    <Stack gap="sm" opacity={dim ? 0.5 : 1}>
      <Group gap="xl" align="flex-start">
        <Figure label="Calls" value={count(estimate.calls)}>
          {estimate.cases} contracts × {plural(targets.length, "model")} ×{" "}
          {plural(estimate.repeats, "repeat")}
        </Figure>
        <Figure label="Estimated cost" value={money(estimate.total_usd)}>
          cap {money(estimate.cap_usd)}
        </Figure>
        <Figure label="At most" value={money(estimate.worst_case_usd)}>
          if every answer were as long as allowed
        </Figure>
      </Group>
      <Table fz="sm">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Model</Table.Th>
            <Table.Th ta="right">Calls</Table.Th>
            <Table.Th ta="right">Estimate</Table.Th>
            <Table.Th ta="right">At most</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {targets.map((target) => (
            <Table.Tr key={target.model}>
              <Table.Td>
                {target.label}
                {open && target.shown && (
                  <Text size="xs" c="dimmed">
                    {target.shown}. {target.completion_source?.shown}.
                  </Text>
                )}
              </Table.Td>
              <Table.Td ta="right">{count(target.calls)}</Table.Td>
              <Table.Td ta="right">{target.usd === null ? "—" : money(target.usd)}</Table.Td>
              <Table.Td ta="right">
                {target.worst_case_usd === null ? "—" : money(target.worst_case_usd)}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
      <div>
        <Anchor component="button" type="button" size="sm" onClick={() => setOpen(!open)}>
          {open ? "Hide the calculation" : "How this was worked out"}
        </Anchor>
        {open && (
          <Text size="xs" c="dimmed" mt={4}>
            {estimate.formula}
          </Text>
        )}
      </div>
      {estimate.refusals.length > 0 && (
        <Alert color="orange" title="This run can't start yet">
          <Stack gap={4}>
            {estimate.refusals.map((refusal, index) => (
              <Text key={index} size="sm">
                {refusal.message}
              </Text>
            ))}
            {estimate.refusals.some((refusal) => refusal.code.startsWith("price_")) && (
              <Anchor component={Link} to="/prices" size="sm">
                Go to Prices
              </Anchor>
            )}
            {estimate.refusals.some((refusal) => refusal.code === "suite_not_frozen") && (
              <Anchor component={Link} to={`/suites/${estimate.suite_id}`} size="sm">
                Go to the test set
              </Anchor>
            )}
          </Stack>
        </Alert>
      )}
    </Stack>
  );
}

function Figure({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text size="xl" fw={600}>
        {value}
      </Text>
      <Text size="xs" c="dimmed">
        {children}
      </Text>
    </div>
  );
}
