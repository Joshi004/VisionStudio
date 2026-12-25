import type { ReactNode } from "react";
import { Skeleton } from "@mantine/core";

import classes from "./kit.module.css";

export type FilterChipOption<T extends string> = {
  value: T;
  label: ReactNode;
  /** How many items the filter shows. Undefined: not known (no number is drawn). */
  count?: number;
  disabled?: boolean;
};

type CommonProps<T extends string> = {
  options: FilterChipOption<T>[];
  /** For a screen reader: what the chips filter ("Filter the graphics"). */
  label: string;
  /** Hide the options whose count is 0, unless one is chosen. */
  hideEmpty?: boolean;
  disabled?: boolean;
  /** Counts are loading: chips show a short skeleton where the count goes. */
  loading?: boolean;
  /** `xs`: 24 px chips for a narrow column (the step rail). */
  size?: "sm" | "xs";
};

type SingleProps<T extends string> = CommonProps<T> & {
  multiple?: false;
  value: T;
  onChange: (value: T) => void;
};

type MultipleProps<T extends string> = CommonProps<T> & {
  multiple: true;
  value: T[];
  onChange: (value: T[]) => void;
};

export type FilterChipsProps<T extends string> = SingleProps<T> | MultipleProps<T>;

/**
 * Filters with counts, as a row of chips: (All 64) (To review 14) (Failed 2) (§4.9). One chosen
 * at a time by default; with `multiple` any number. Keep the choice in the address with
 * `useUrlState`, so a link reopens the same view.
 */
export function FilterChips<T extends string>(props: FilterChipsProps<T>) {
  const { options, label, hideEmpty = false, disabled = false, loading = false, size = "sm" } = props;
  const isSelected = (value: T) =>
    props.multiple ? props.value.includes(value) : props.value === value;

  const choose = (value: T) => {
    if (props.multiple) {
      props.onChange(
        props.value.includes(value)
          ? props.value.filter((item) => item !== value)
          : [...props.value, value],
      );
    } else {
      props.onChange(value);
    }
  };

  const shown = options.filter(
    (option) => !hideEmpty || option.count !== 0 || isSelected(option.value),
  );

  return (
    <div
      className={classes.chips}
      role={props.multiple ? "group" : "radiogroup"}
      aria-label={label}
      data-size={size === "sm" ? undefined : size}
    >
      {shown.map((option) => {
        const selected = isSelected(option.value);
        return (
          <button
            key={option.value}
            type="button"
            className={classes.chip}
            role={props.multiple ? undefined : "radio"}
            aria-checked={props.multiple ? undefined : selected}
            aria-pressed={props.multiple ? selected : undefined}
            data-selected={selected || undefined}
            data-empty={option.count === 0 || undefined}
            disabled={disabled || option.disabled}
            onClick={() => choose(option.value)}
          >
            <span>{option.label}</span>
            {loading ? (
              <Skeleton h={8} w={14} radius="sm" aria-hidden />
            ) : (
              option.count !== undefined && <span className={classes.chipCount}>{option.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
