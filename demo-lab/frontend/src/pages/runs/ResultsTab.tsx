import type { ReactNode } from "react";
import {
  Alert,
  Anchor,
  Card,
  Group,
  Loader,
  SegmentedControl,
  Select,
  Stack,
  Table,
  Text,
  Tooltip,
} from "@mantine/core";
import { Link, useSearchParams } from "react-router";

import {
  useResults,
  type Measure,
  type Results,
  type RunDetail,
  type TargetResults,
} from "../../api/runs";
import { Bar } from "../../components/Bar";
import { Calculation } from "../../components/Calculation";
import { count, formatDay, formatUnit, percent, plural, rate, type Unit } from "../../format";
import { bucketLabel, resultInfo } from "../../status";
import { RecheckButton, RecheckState } from "./RunActions";

/** A run's results: every number opens its calculation (§4.10, §4.11). */
export function ResultsTab({ run, active }: { run: RunDetail; active: boolean }) {
  const [params] = useSearchParams();
  const a = params.get("a");
  const b = params.get("b");
  const pair = a !== null && b !== null ? { a: Number(a), b: Number(b) } : null;
  const results = useResults(run.id, pair, active);

  if (results.isPending) return <Loader size="sm" />;
  if (results.isError) return <Alert color="red">{results.error.message}</Alert>;
  const data = results.data;
  const behind = data.judging.unjudged + data.judging.stale;

  return (
    <Stack gap="md">
      {data.messages.length > 0 && (
        <Alert color={behind > 0 ? "orange" : "blue"}>
          <Group justify="space-between" wrap="nowrap">
            <Stack gap={4}>
              {data.messages.map((message) => (
                <Text key={message} size="sm">
                  {message}
                </Text>
              ))}
            </Stack>
            {behind > 0 && <RecheckButton runId={run.id} />}
          </Group>
        </Alert>
      )}
      <RecheckState runId={run.id} />
      {data.judging.done === 0 ? (
        <Text c="dimmed">No answers yet. The results fill in as calls finish.</Text>
      ) : (
        <>
          <MainTable results={data} />
          <ByLength results={data} />
          <ByLevel results={data} />
          <ByField results={data} runId={run.id} />
          {data.pair && <SideBySide results={data} pair={data.pair} />}
          <AtScale results={data} />
          <EveryMeasure results={data} />
        </>
      )}
    </Stack>
  );
}

function Section({
  title,
  hint,
  right,
  children,
}: {
  title: string;
  hint?: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card withBorder>
      <Group justify="space-between" mb="sm" align="flex-start">
        <Stack gap={0}>
          <Text fw={600}>{title}</Text>
          {hint && (
            <Text size="sm" c="dimmed" maw={820}>
              {hint}
            </Text>
          )}
        </Stack>
        {right}
      </Group>
      {children}
    </Card>
  );
}

/** The scale of a column's bars: shares run to 100%, everything else to the largest value. */
function maxOf(measures: Measure[], unit: Unit): number {
  if (unit === "percent") return 1;
  return Math.max(0, ...measures.map((measure) => measure.value ?? 0));
}

type Column = {
  title: string;
  unit: Unit;
  measure: (target: TargetResults) => Measure;
  range?: boolean;
};

const MAIN_COLUMNS: Column[] = [
  { title: "Fully right", unit: "percent", measure: (t) => t.quality.passed_rate, range: true },
  { title: "Fields right", unit: "percent", measure: (t) => t.quality.item_accuracy },
  { title: "Cost per attempt", unit: "money", measure: (t) => t.money.cost_mean },
  {
    title: "Cost per fully right answer",
    unit: "money",
    measure: (t) => t.money.cost_per_passed,
  },
  { title: "Reasoning share", unit: "percent", measure: (t) => t.tokens.reasoning_share },
  { title: "Median time", unit: "seconds", measure: (t) => t.time.total_median },
];

/** Rows of models against some measures, each number with a bar under it. */
function BarTable({ results, columns }: { results: Results; columns: Column[] }) {
  return (
    <Table.ScrollContainer minWidth={180 + columns.length * 130}>
      <Table fz="sm" verticalSpacing="sm">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Model</Table.Th>
            {columns.map((column) => (
              <Table.Th key={column.title}>{column.title}</Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {results.targets.map((target) => (
            <Table.Tr key={target.index}>
              <Table.Td fw={500}>{target.label}</Table.Td>
              {columns.map((column) => {
                const measure = column.measure(target);
                const { range_low: low, range_high: high } = measure.inputs;
                return (
                  <Table.Td key={column.title} style={{ verticalAlign: "top" }}>
                    <Group gap={6} wrap="nowrap">
                      <Calculation
                        measure={measure}
                        unit={column.unit}
                        label={`${column.title}, ${target.label}`}
                      />
                      {column.range && typeof low === "number" && typeof high === "number" && (
                        <Tooltip label="95% range (Wilson)" withArrow>
                          <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>
                            {percent(low)} to {percent(high)}
                          </Text>
                        </Tooltip>
                      )}
                    </Group>
                    <Bar
                      value={measure.value}
                      max={maxOf(results.targets.map(column.measure), column.unit)}
                    />
                  </Table.Td>
                );
              })}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

function MainTable({ results }: { results: Results }) {
  return (
    <Section
      title="Results by model"
      hint="Click any number to see how it was worked out. An answer is fully right when every scored field in it is right."
    >
      <BarTable results={results} columns={MAIN_COLUMNS} />
      <Text size="xs" c="dimmed" mt="sm">
        Public contracts; models may have seen them. Compare models with each other, and don't
        read the accuracy as an absolute score.
      </Text>
    </Section>
  );
}

const LENGTH_MEASURES = [
  { key: "passed_rate", label: "Fully right", unit: "percent" },
  { key: "item_accuracy", label: "Fields right", unit: "percent" },
  { key: "cost_mean", label: "Cost per attempt", unit: "money" },
  { key: "completion_mean", label: "Completion tokens", unit: "count" },
  { key: "total_median", label: "Median time", unit: "seconds" },
] as const;

function ByLength({ results }: { results: Results }) {
  const [params, setParams] = useSearchParams();
  const chosen =
    LENGTH_MEASURES.find((entry) => entry.key === params.get("length")) ?? LENGTH_MEASURES[0];
  // Targets run the same contracts, so the first one's buckets are everyone's.
  const buckets = results.targets[0].by_bucket;
  const all = results.targets.flatMap((target) => target.by_bucket.map((b) => b[chosen.key]));

  return (
    <Section
      title="By contract length"
      right={
        <SegmentedControl
          size="xs"
          aria-label="Measure by contract length"
          value={chosen.key}
          data={LENGTH_MEASURES.map(({ key, label }) => ({ value: key, label }))}
          onChange={(value) => {
            const next = new URLSearchParams(params);
            next.set("length", value);
            setParams(next, { replace: true });
          }}
        />
      }
    >
      <Table.ScrollContainer minWidth={200 + buckets.length * 120}>
        <Table fz="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Model</Table.Th>
              {buckets.map((bucket) => (
                <Table.Th key={bucket.bucket}>
                  {bucketLabel(bucket.bucket)}
                  <Text size="xs" c="dimmed">
                    {plural(bucket.cases, "contract")}
                  </Text>
                </Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {results.targets.map((target) => (
              <Table.Tr key={target.index}>
                <Table.Td fw={500}>{target.label}</Table.Td>
                {target.by_bucket.map((bucket) => (
                  <Table.Td key={bucket.bucket}>
                    <Calculation
                      measure={bucket[chosen.key]}
                      unit={chosen.unit}
                      label={`${chosen.label}, ${bucketLabel(bucket.bucket).toLowerCase()} contracts, ${target.label}`}
                    />
                    <Bar value={bucket[chosen.key].value} max={maxOf(all, chosen.unit)} />
                  </Table.Td>
                ))}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Section>
  );
}

// As the family gives them (backend/app/families/base.py, `Item.level`).
const LEVEL_MEANINGS: Record<number, string> = {
  1: "stated plainly",
  2: "needs reading legal wording",
  3: "needs a calculation",
};

function ByLevel({ results }: { results: Results }) {
  const levels = results.targets[0].by_level;
  const columns: Column[] = [
    ...levels.map((level, index): Column => ({
      title: `Level ${level.level}${LEVEL_MEANINGS[level.level] ? `: ${LEVEL_MEANINGS[level.level]}` : ""}`,
      unit: "percent",
      measure: (target) => target.by_level[index].item_accuracy,
    })),
    { title: "Made-up answers", unit: "percent", measure: (t) => t.quality.made_up_rate },
  ];
  return (
    <Section
      title="By difficulty, and made-up answers"
      hint="The share of fields right at each level. A made-up answer is a value for something the contract does not say, so lower is better there."
    >
      <BarTable results={results} columns={columns} />
    </Section>
  );
}

/** Each field's accuracy, with links to the attempts behind every kind of mistake. */
function ByField({ results, runId }: { results: Results; runId: number }) {
  return (
    <Section
      title="By field"
      hint="Under each share: how many answers went wrong, and how. Click one to see those attempts."
    >
      <Table.ScrollContainer minWidth={200 + results.targets.length * 140}>
        <Table fz="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Field</Table.Th>
              {results.targets.map((target) => (
                <Table.Th key={target.index}>{target.label}</Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {results.targets[0].by_item.map((item, row) => (
              <Table.Tr key={item.item}>
                <Table.Td>
                  {item.label}
                  <Text size="xs" c="dimmed">
                    level {item.level}
                  </Text>
                </Table.Td>
                {results.targets.map((target) => {
                  const field = target.by_item[row];
                  return (
                    <Table.Td key={target.index} style={{ verticalAlign: "top" }}>
                      <Calculation
                        measure={field.accuracy}
                        unit="percent"
                        label={`${field.label}, ${target.label}`}
                      />
                      {(["wrong", "made_up", "missed"] as const)
                        .filter((kind) => field.results[kind] > 0)
                        .map((kind) => (
                          <div key={kind}>
                            <Anchor
                              component={Link}
                              size="xs"
                              to={`/runs/${runId}?${new URLSearchParams({
                                tab: "attempts",
                                model: target.model,
                                item: field.item,
                                result: kind,
                              })}`}
                            >
                              {field.results[kind]} {resultInfo(kind).label.toLowerCase()}
                            </Anchor>
                          </div>
                        ))}
                      {field.format_problems > 0 && (
                        <Text size="xs" c="dimmed">
                          {plural(field.format_problems, "format problem")}
                        </Text>
                      )}
                      {field.quotes_not_found > 0 && (
                        <Text size="xs" c="dimmed">
                          {plural(field.quotes_not_found, "quote")} not in the contract
                        </Text>
                      )}
                    </Table.Td>
                  );
                })}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Section>
  );
}

const PAIR_UNITS: Record<string, Unit> = {
  passed_rate: "percent",
  item_accuracy: "percent",
  made_up_rate: "percent",
  cost_mean: "money",
  cost_per_passed: "money",
  completion_mean: "count",
  reasoning_mean: "count",
  reasoning_share: "percent",
  total_median: "seconds",
};

/** A difference with its sign. One that rounds to zero has no sign. */
function signed(value: number, unit: Unit): string {
  const size = Math.abs(value);
  const shown =
    unit === "percent" ? `${percent(size).slice(0, -1)} points` : formatUnit(size, unit);
  if (!/[1-9]/.test(shown)) return shown;
  return `${value > 0 ? "+" : "−"}${shown}`;
}

function SideBySide({
  results,
  pair,
}: {
  results: Results;
  pair: NonNullable<Results["pair"]>;
}) {
  const [params, setParams] = useSearchParams();
  const options = results.targets.map((target) => ({
    value: String(target.index),
    label: target.label,
  }));
  // Choosing the model that is already on the other side swaps the two.
  function choose(side: "a" | "b", value: number) {
    const chosen = { a: pair.a, b: pair.b, [side]: value };
    if (chosen.a === chosen.b) chosen[side === "a" ? "b" : "a"] = pair[side];
    const next = new URLSearchParams(params);
    next.set("a", String(chosen.a));
    next.set("b", String(chosen.b));
    setParams(next, { replace: true });
  }

  return (
    <Section
      title="Side by side"
      right={
        <Group gap="xs">
          {(["a", "b"] as const).map((side) => (
            <Select
              key={side}
              size="xs"
              w={210}
              aria-label={side === "a" ? "First model" : "Second model"}
              allowDeselect={false}
              data={options}
              value={String(pair[side])}
              onChange={(value) => value && choose(side, Number(value))}
            />
          ))}
        </Group>
      }
    >
      <Table.ScrollContainer minWidth={640}>
        <Table fz="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Measure</Table.Th>
              <Table.Th ta="right">{pair.a_label}</Table.Th>
              <Table.Th ta="right">{pair.b_label}</Table.Th>
              <Table.Th ta="right">Difference (second − first)</Table.Th>
              <Table.Th ta="right">Second ÷ first</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {pair.measures.map((row) => {
              const unit = PAIR_UNITS[row.key] ?? "count";
              return (
                <Table.Tr key={row.key}>
                  <Table.Td>{row.label}</Table.Td>
                  <Table.Td ta="right">
                    <Calculation
                      measure={row.a}
                      unit={unit}
                      label={`${row.label}, ${pair.a_label}`}
                    />
                  </Table.Td>
                  <Table.Td ta="right">
                    <Calculation
                      measure={row.b}
                      unit={unit}
                      label={`${row.label}, ${pair.b_label}`}
                    />
                  </Table.Td>
                  <Table.Td ta="right">
                    {row.difference === null ? "—" : signed(row.difference, unit)}
                  </Table.Td>
                  <Table.Td ta="right">
                    {row.ratio === null ? "—" : `${row.ratio.toFixed(2)}×`}
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      <Text size="sm" mt="sm">
        {pair.paired.shown}
      </Text>
    </Section>
  );
}

function AtScale({ results }: { results: Results }) {
  return (
    <Section
      title="At scale"
      hint="The bill for this many contracts, and how many would need a person to fix them."
    >
      <Table.ScrollContainer minWidth={640}>
        <Table fz="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Model</Table.Th>
              {results.scales.flatMap((scale) => [
                <Table.Th key={`${scale}-bill`} ta="right">
                  {count(scale)} contracts
                </Table.Th>,
                <Table.Th key={`${scale}-fixes`} ta="right">
                  Need a fix
                </Table.Th>,
              ])}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {results.targets.map((target) => (
              <Table.Tr key={target.index}>
                <Table.Td fw={500}>{target.label}</Table.Td>
                {target.at_scale.flatMap((scale) => [
                  <Table.Td key={`${scale.cases}-bill`} ta="right">
                    <Calculation
                      measure={scale.bill}
                      unit="money"
                      label={`The bill for ${count(scale.cases)} contracts, ${target.label}`}
                    />
                  </Table.Td>,
                  <Table.Td key={`${scale.cases}-fixes`} ta="right">
                    <Calculation
                      measure={scale.human_fixes}
                      unit="whole"
                      label={`Contracts that need a fix, of ${count(scale.cases)}, ${target.label}`}
                    />
                  </Table.Td>,
                ])}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Section>
  );
}

type MeasureRow = { label: string; unit: Unit; measure: (target: TargetResults) => Measure };

const GROUPS: { title: string; rows: MeasureRow[] }[] = [
  {
    title: "Quality",
    rows: [
      { label: "Fully right", unit: "percent", measure: (t) => t.quality.passed_rate },
      { label: "Fields right", unit: "percent", measure: (t) => t.quality.item_accuracy },
      { label: "Made-up answers", unit: "percent", measure: (t) => t.quality.made_up_rate },
      { label: "Same answers every time", unit: "percent", measure: (t) => t.quality.consistency },
    ],
  },
  {
    title: "Tokens per attempt",
    rows: [
      ...(["prompt", "completion", "reasoning"] as const).flatMap((name) =>
        (["mean", "median"] as const).map(
          (how): MeasureRow => ({
            label: `${bucketLabel(name)}, ${how}`,
            unit: "count",
            measure: (t) => t.tokens[`${name}_${how}`],
          }),
        ),
      ),
      { label: "Reasoning share", unit: "percent", measure: (t) => t.tokens.reasoning_share },
    ],
  },
  {
    title: "Money",
    rows: [
      { label: "Cost per attempt, mean", unit: "money", measure: (t) => t.money.cost_mean },
      { label: "Cost per attempt, median", unit: "money", measure: (t) => t.money.cost_median },
      { label: "Cost per attempt, 90th percentile", unit: "money", measure: (t) => t.money.cost_p90 },
      { label: "Total spend", unit: "money", measure: (t) => t.money.total_spend },
      {
        label: "Cost per fully right answer",
        unit: "money",
        measure: (t) => t.money.cost_per_passed,
      },
      {
        label: "Possibly billed, not in the spend",
        unit: "money",
        measure: (t) => t.money.possibly_billed,
      },
    ],
  },
  {
    title: "Time",
    rows: [
      { label: "First token, median", unit: "seconds", measure: (t) => t.time.ttft_median },
      { label: "First token, 90th percentile", unit: "seconds", measure: (t) => t.time.ttft_p90 },
      { label: "Whole call, median", unit: "seconds", measure: (t) => t.time.total_median },
      { label: "Whole call, 90th percentile", unit: "seconds", measure: (t) => t.time.total_p90 },
    ],
  },
];

const COUNT_ROWS: { key: string; label: string }[] = [
  { key: "calls", label: "Calls" },
  { key: "done", label: "Answered" },
  { key: "failed", label: "Failed" },
  { key: "interrupted", label: "Interrupted" },
  { key: "waiting", label: "Waiting" },
  { key: "judged", label: "Judged" },
  { key: "unjudged", label: "Not judged" },
  { key: "stale", label: "Judged with an older judge or labels" },
  { key: "parse_failures", label: "Not readable as JSON" },
  { key: "cut_off", label: "Cut off at the token limit" },
  { key: "format_problems", label: "Format problems (fields)" },
  { key: "missing_usage", label: "No token counts from the provider" },
];

/** Every measure of §4.10 in one table, with the prices used and the counts behind them. */
function EveryMeasure({ results }: { results: Results }) {
  const columns = results.targets.length + 1;
  return (
    <Section title="Every measure">
      <Table.ScrollContainer minWidth={260 + results.targets.length * 130}>
        <Table fz="sm" verticalSpacing={4}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th />
              {results.targets.map((target) => (
                <Table.Th key={target.index} ta="right">
                  {target.label}
                </Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {GROUPS.flatMap((group) => [
              <GroupRow key={group.title} title={group.title} columns={columns} />,
              ...group.rows.map((row) => (
                <Table.Tr key={`${group.title}-${row.label}`}>
                  <Table.Td>{row.label}</Table.Td>
                  {results.targets.map((target) => (
                    <Table.Td key={target.index} ta="right">
                      <Calculation
                        measure={row.measure(target)}
                        unit={row.unit}
                        label={`${row.label}, ${target.label}`}
                      />
                    </Table.Td>
                  ))}
                </Table.Tr>
              )),
            ])}
            <GroupRow title="Attempts" columns={columns} />
            {COUNT_ROWS.map((row) => (
              <Table.Tr key={row.key}>
                <Table.Td>{row.label}</Table.Td>
                {results.targets.map((target) => (
                  <Table.Td key={target.index} ta="right">
                    {count(Number(target.counts[row.key] ?? 0))}
                  </Table.Td>
                ))}
              </Table.Tr>
            ))}
            <GroupRow title="Prices used, per 1M tokens" columns={columns} />
            <Table.Tr>
              <Table.Td>In, out, cached</Table.Td>
              {results.targets.map((target) => (
                <Table.Td key={target.index} ta="right">
                  {target.price ? (
                    <>
                      {rate(target.price.rates.input_per_m)}, {rate(target.price.rates.output_per_m)}
                      , {rate(target.price.rates.cached_input_per_m)}
                      <Text size="xs" c="dimmed">
                        valid from {formatDay(target.price.valid_from)}
                        {target.price.priced_on && `, priced on ${formatDay(target.price.priced_on)}`}
                        {!target.price.confirmed && ", not confirmed"}
                      </Text>
                    </>
                  ) : (
                    "—"
                  )}
                </Table.Td>
              ))}
            </Table.Tr>
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Section>
  );
}

function GroupRow({ title, columns }: { title: string; columns: number }) {
  return (
    <Table.Tr bg="gray.0">
      <Table.Td colSpan={columns}>
        <Text size="xs" fw={600} c="dimmed">
          {title}
        </Text>
      </Table.Td>
    </Table.Tr>
  );
}
