import { Group, Text } from "@mantine/core";
import { useRef, type KeyboardEvent, type ReactNode } from "react";

import { StatusDot } from "../StatusBadge";
import type { StatusKey } from "../status";
import classes from "./media.module.css";
import { mediaContentClass } from "./constants";
import { MediaStage } from "./MediaStage";
import { smallPictureUrl } from "./smallPictureUrl";
import type { MediaRatio } from "./ratio";
import { isTypingTarget } from "./useFullscreen";

/** One version, take or piece of a Filmstrip. */
export type FilmstripItem = {
  key: string;
  /** "Take 3", "v2". */
  label: ReactNode;
  /** A still of it (a poster frame or a picture); none draws an empty frame. */
  thumb?: string | null;
  status?: StatusKey;
  /** More about the status, for its tooltip. */
  detail?: string;
  disabled?: boolean;
};

export type FilmstripProps = {
  items: readonly FilmstripItem[];
  /** The key of the item shown. */
  value: string | null;
  onChange: (key: string) => void;
  ratio?: MediaRatio;
  label?: string;
};

/**
 * A row of versions, takes or pieces with a still and a status each (§4.13). Click one, or with
 * the row focused press 1 to 9 to pick by place, and ← and → to move.
 */
export function Filmstrip({ items, value, onChange, ratio = "16:9", label = "Versions" }: FilmstripProps) {
  const row = useRef<HTMLDivElement | null>(null);
  const current = items.findIndex((item) => item.key === value);

  function pick(index: number) {
    const item = items[index];
    if (item !== undefined && !item.disabled) {
      onChange(item.key);
      row.current?.querySelectorAll<HTMLButtonElement>("button")[index]?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    if (/^[1-9]$/.test(event.key)) {
      event.preventDefault();
      pick(Number(event.key) - 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const from = current < 0 ? 0 : current;
      pick(Math.min(Math.max(from + (event.key === "ArrowLeft" ? -1 : 1), 0), items.length - 1));
    }
  }

  return (
    <div ref={row} className={classes.filmstrip} role="listbox" aria-label={label} tabIndex={0} onKeyDown={onKeyDown}>
      {items.map((item, index) => (
        <button
          key={item.key}
          type="button"
          role="option"
          aria-selected={item.key === value}
          className={classes.film}
          data-active={item.key === value || undefined}
          data-disabled={item.disabled || undefined}
          disabled={item.disabled}
          tabIndex={-1}
          onClick={() => pick(index)}
        >
          <MediaStage ratio={ratio}>
            {item.thumb ? <img src={smallPictureUrl(item.thumb)} alt="" loading="lazy" decoding="async" draggable={false} className={mediaContentClass} /> : null}
          </MediaStage>
          <Group gap={6} wrap="nowrap" justify="space-between">
            <Text size="xs" fw={500} truncate>
              {item.label}
            </Text>
            <Group gap={4} wrap="nowrap">
              {item.status !== undefined && <StatusDot status={item.status} detail={item.detail} />}
              {index < 9 && <span className={classes.filmKey}>{index + 1}</span>}
            </Group>
          </Group>
        </button>
      ))}
    </div>
  );
}
