import type { ReactNode } from "react";
import { Group, Radio, SimpleGrid, Stack, Text } from "@mantine/core";

import { FieldLabel } from "./FormShell";
import classes from "./forms.module.css";

export type ChoiceOption<V extends string> = {
  value: V;
  label: string;
  /** One line about the choice. */
  description?: ReactNode;
  /** A short "what you get" list under the description. */
  points?: string[];
  /** A picture on the left: a shape, an icon. */
  visual?: ReactNode;
  disabled?: boolean;
};

export type ChoiceCardsProps<V extends string> = {
  label: ReactNode;
  /** One line under the label. */
  description?: ReactNode;
  /** Longer help behind the info mark. */
  info?: string;
  /** The lock mark: the choice cannot be changed later. */
  locked?: boolean;
  lockReason?: string;
  value: V | null;
  onChange: (value: V) => void;
  options: readonly ChoiceOption<V>[];
  /** Cards side by side (2 or 3), or one under the other (1, the default). */
  columns?: 1 | 2 | 3;
  error?: ReactNode;
};

/**
 * A choice shown as cards (§4.6): a radio group where each value is a card with a picture, its
 * name, one line and an optional "what you get" list. Arrow keys move between the cards.
 */
export function ChoiceCards<V extends string>({
  label,
  description,
  info,
  locked = false,
  lockReason,
  value,
  onChange,
  options,
  columns = 1,
  error,
}: ChoiceCardsProps<V>) {
  return (
    <Radio.Group
      label={
        <FieldLabel locked={locked} lockReason={lockReason} info={info}>
          {label}
        </FieldLabel>
      }
      description={description}
      error={error}
      value={value ?? ""}
      onChange={(next) => {
        const option = options.find((item) => item.value === next);
        if (option !== undefined) {
          onChange(option.value);
        }
      }}
    >
      <SimpleGrid cols={columns} spacing="sm" verticalSpacing="sm" mt="xs">
        {options.map((option) => (
          <Radio.Card
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            data-disabled={option.disabled || undefined}
            className={classes.choiceCard}
            p="sm"
            radius="md"
          >
            <Group wrap="nowrap" align="flex-start" gap="sm">
              {option.visual !== undefined && (
                <div className={classes.choiceVisual} aria-hidden>
                  {option.visual}
                </div>
              )}
              <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
                <Group gap="xs" wrap="nowrap" justify="space-between" align="flex-start">
                  <Text fw={600} size="sm">
                    {option.label}
                  </Text>
                  <Radio.Indicator size="sm" />
                </Group>
                {option.description && (
                  <Text size="sm" c="dimmed">
                    {option.description}
                  </Text>
                )}
                {option.points && option.points.length > 0 && (
                  <ul className={classes.choicePoints}>
                    {option.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                )}
              </Stack>
            </Group>
          </Radio.Card>
        ))}
      </SimpleGrid>
    </Radio.Group>
  );
}

/** A frame in the video's shape (the orientation cards), `ratio` = width / height. */
export function ShapeFrame({ ratio, size = 40 }: { ratio: number; size?: number }) {
  const width = ratio >= 1 ? size : Math.round(size * ratio);
  const height = ratio >= 1 ? Math.round(size / ratio) : size;
  return <div className={classes.shape} style={{ width, height }} />;
}
