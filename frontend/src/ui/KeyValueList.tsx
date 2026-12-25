import { Fragment } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Skeleton } from "@mantine/core";

import classes from "./kit.module.css";

export type KeyValueItem = {
  label: ReactNode;
  /** Null, undefined or "" shows a faint "None". */
  value: ReactNode;
  /** Ids, paths, codecs, hashes: in the monospace font. */
  mono?: boolean;
};

export type KeyValueListProps = {
  items: KeyValueItem[];
  /** The width of the label column (160 px by default). */
  labelWidth?: number | string;
  /** Rows of skeleton while the facts load. */
  loading?: boolean;
  loadingRows?: number;
};

function isMissing(value: ReactNode): boolean {
  return value === null || value === undefined || value === "";
}

/**
 * Technical facts as a two-column list (a `<dl>`): a muted label and its value, which wraps and
 * is never clipped. For a render's size and codec, a job's ids, a model's settings.
 */
export function KeyValueList({ items, labelWidth = 160, loading = false, loadingRows = 3 }: KeyValueListProps) {
  const style = {
    "--kv-label-width": typeof labelWidth === "number" ? `${labelWidth}px` : labelWidth,
  } as CSSProperties;
  if (loading) {
    return (
      <div className={classes.kvList} style={style} aria-busy>
        {Array.from({ length: loadingRows }, (_, index) => (
          <Fragment key={index}>
            <Skeleton h={10} w="70%" my={5} />
            <Skeleton h={10} w={index % 2 === 0 ? "55%" : "35%"} my={5} />
          </Fragment>
        ))}
      </div>
    );
  }
  return (
    <dl className={classes.kvList} style={style}>
      {items.map((item, index) => (
        <Fragment key={index}>
          <dt className={classes.kvLabel}>{item.label}</dt>
          <dd className={classes.kvValue} data-mono={item.mono || undefined}>
            {isMissing(item.value) ? <span className={classes.kvMissing}>None</span> : item.value}
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}
