import { useState } from "react";
import { Popover, Stack, Table, Text, UnstyledButton } from "@mantine/core";

import type { Measure } from "../api/runs";
import { count, formatUnit, money, percent, type Unit } from "../format";

const INPUT_LABELS: Record<string, string> = {
  range_low: "95% range, low end",
  range_high: "95% range, high end",
  z: "z (for the 95% range)",
  min: "smallest",
  max: "largest",
};

const INPUT_UNITS: Record<string, Unit> = { usd: "money", s: "seconds", tokens: "count" };

function inputLabel(name: string): string {
  return INPUT_LABELS[name] ?? name.replace(/_usd$/, "").replaceAll("_", " ");
}

/** One input as the backend used it. Sums, smallest and largest carry the measure's own unit. */
function inputShown(name: string, value: unknown, unit: Unit | undefined): string {
  if (typeof value !== "number") return String(value);
  if (name.endsWith("_usd")) return money(value);
  if (name.startsWith("range_") || name.endsWith("_rate")) return percent(value);
  if (unit && ["min", "max", "sum"].includes(name)) return formatUnit(value, unit);
  return name === "z" ? String(value) : count(value);
}

/**
 * A number that opens "How this was worked out" (CD-15). The formula, the line with the real
 * figures and the inputs all come from the backend: nothing is calculated here.
 */
export function Calculation({
  measure,
  unit,
  label,
  size = "sm",
}: {
  measure: Measure;
  unit: Unit;
  /** What the number is, for the panel's title and for screen readers. */
  label: string;
  size?: string;
}) {
  const [opened, setOpened] = useState(false);
  const shown = measure.value === null ? "—" : formatUnit(measure.value, unit);
  const inputUnit = INPUT_UNITS[String(measure.inputs.unit)];
  const inputs = Object.entries(measure.inputs).filter(([name]) => name !== "unit");

  return (
    <Popover opened={opened} onChange={setOpened} width={340} position="bottom-start" withArrow>
      <Popover.Target>
        <UnstyledButton
          onClick={() => setOpened(!opened)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpened(false);
          }}
          aria-label={`${label}: ${shown}. How this was worked out`}
        >
          <Text
            span
            size={size}
            fw={500}
            style={{
              textDecoration: "underline dotted",
              textUnderlineOffset: 3,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {shown}
          </Text>
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="xs">
          <div>
            <Text size="xs" c="dimmed">
              How this was worked out
            </Text>
            <Text size="sm" fw={600}>
              {label}
            </Text>
          </div>
          <Text size="sm">{measure.shown}</Text>
          <Text size="xs" c="dimmed">
            {measure.formula}
          </Text>
          {inputs.length > 0 && (
            <Table fz="xs" verticalSpacing={2} horizontalSpacing={0} withRowBorders={false}>
              <Table.Tbody>
                {inputs.map(([name, value]) => (
                  <Table.Tr key={name}>
                    <Table.Td c="dimmed">{inputLabel(name)}</Table.Td>
                    <Table.Td ta="right">{inputShown(name, value, inputUnit)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
