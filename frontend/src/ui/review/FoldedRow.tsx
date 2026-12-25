import type { ReactNode } from "react";
import { Loader, Tooltip } from "@mantine/core";

import { StatusIcon } from "../StatusBadge";
import type { StatusKey } from "../status";
import { ICON_SIZE, Icons } from "../icons";
import type { RowSelectionProps } from "../selection";
import classes from "./review.module.css";

export type FoldedRowProps = {
  /** The item's status (§4.11): to review, changed, reviewed, accepted… */
  status: StatusKey;
  /** More about the status, for its tooltip. */
  statusDetail?: string;
  /** "Shot 4", "Over the words". */
  label: ReactNode;
  /** The words (the search's matches marked by the caller). Clamped to one line. */
  text: ReactNode;
  /** After the words: "Brief v3", "Used: try v1·2". */
  detail?: ReactNode;
  /** A still before the label: a poster frame. */
  thumb?: ReactNode;
  /** A request runs on it: a spinner instead of the status. */
  pending?: boolean;
  /** Its last request failed: the reason, in red, on hover. */
  error?: string | null;
  /** The row opens the item (in the review, or unfolds it). */
  onOpen?: () => void;
  /** Its title on hover: what a click does. */
  openHint?: string;
  /** At the right end: a small action or menu (not part of the open click). */
  actions?: ReactNode;
  /** The selection checkbox, before everything. */
  leading?: ReactNode;
  /** Spread on the row: `selectableRowProps` for a selectable list. */
  rowProps?: Partial<RowSelectionProps>;
  /** The row is the one in the address (`?scene=`, `?item=`): tinted. */
  highlighted?: boolean;
  id?: string;
};

/**
 * One item folded to one line (§4.14): its status, its name, its words and a detail. It
 * replaces the graphics "Reviewed" lines (UX-017) and the evidence and footage decided lines
 * (UX-018). Clicking it opens the item; it loads no media.
 */
export function FoldedRow({
  status,
  statusDetail,
  label,
  text,
  detail,
  thumb,
  pending = false,
  error = null,
  onOpen,
  openHint,
  actions,
  leading,
  rowProps,
  highlighted = false,
  id,
}: FoldedRowProps) {
  const statusMark = pending ? (
    <Loader size={14} aria-label="Working on it" />
  ) : (
    <StatusIcon status={status} detail={statusDetail} size={ICON_SIZE.inline} />
  );
  const { className: rowClass, ...restRow } = rowProps ?? {};
  return (
    <div
      id={id}
      {...restRow}
      className={rowClass ? `${classes.foldedRow} ${rowClass}` : classes.foldedRow}
      data-highlighted={highlighted || undefined}
      data-error={error ? true : undefined}
    >
      {leading}
      <button type="button" className={classes.foldedMain} onClick={onOpen} title={openHint} disabled={!onOpen}>
        <span className={classes.foldedStatus}>{statusMark}</span>
        {thumb}
        <span className={classes.foldedLabel}>{label}</span>
        <span className={classes.foldedText}>{text}</span>
        {detail !== undefined && detail !== null && <span className={classes.foldedDetail}>{detail}</span>}
      </button>
      {error && (
        <Tooltip label={error} multiline w={320} withArrow>
          <span className={classes.foldedError} aria-label={error}>
            <Icons.failed size={ICON_SIZE.inline} />
          </span>
        </Tooltip>
      )}
      {actions && <span className={classes.foldedActions}>{actions}</span>}
    </div>
  );
}
