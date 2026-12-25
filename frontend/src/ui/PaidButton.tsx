import type { ReactNode, Ref } from "react";
import { Button, Tooltip } from "@mantine/core";
import type { ButtonProps, ElementProps } from "@mantine/core";

import { confirmAction } from "./confirmAction";
import type { ConfirmActionOptions } from "./confirmAction";
import { CostIcon } from "./CostLine";
import { costText, hasCost } from "./cost";
import type { Cost } from "./cost";
import classes from "./kit.module.css";

export type PaidButtonProps = ButtonProps &
  Omit<ElementProps<"button">, "onClick" | "children"> & {
    children: ReactNode;
    /** What one press starts. With no count it starts at once, without asking. */
    cost: Cost;
    /** The question: its title, body and confirm label. The cost line is added to it. */
    confirm: Omit<ConfirmActionOptions, "cost" | "destructive">;
    /** Called once the owner confirmed. */
    onConfirm: () => void;
    /**
     * When given, a press calls it instead of asking here: the caller asks in a dialog of its own
     * that states the cost too (for example "This replaces what you wrote"), so it still asks once.
     */
    askInstead?: () => void;
    /** More for the tooltip, after the cost ("Makes the missing clips."). */
    tooltip?: ReactNode;
    /** Why the button cannot be used now; shown as the tooltip while `disabled`. */
    disabledReason?: string | null;
    ref?: Ref<HTMLButtonElement>;
  };

/**
 * A button that starts paid or remote-server work (§4.12, D-11). It carries the coin icon (or the
 * server icon for remote work only), says the cost in its tooltip, and asks once before it starts,
 * stating the cost again in words.
 */
export function PaidButton({
  cost,
  confirm,
  onConfirm,
  askInstead,
  tooltip,
  disabledReason,
  disabled,
  children,
  rightSection,
  ref,
  ...rest
}: PaidButtonProps) {
  const paid = hasCost(cost);
  const tip =
    disabled && disabledReason ? (
      disabledReason
    ) : (
      <>
        {paid && <div>{costText(cost)}</div>}
        {tooltip && <div>{tooltip}</div>}
      </>
    );
  const hasTip = (disabled && !!disabledReason) || paid || !!tooltip;

  async function press() {
    if (askInstead) {
      askInstead();
      return;
    }
    if (!paid || (await confirmAction({ ...confirm, cost }))) {
      onConfirm();
    }
  }

  const button = (
    <Button
      ref={ref}
      disabled={disabled}
      rightSection={
        rightSection ?? (paid ? <CostIcon cost={cost} /> : undefined)
      }
      onClick={() => void press()}
      {...rest}
    >
      {children}
    </Button>
  );
  if (!hasTip) {
    return button;
  }
  return (
    <Tooltip label={tip} multiline maw={280}>
      {/* A disabled button gets no pointer events: the wrapper keeps the tooltip working. */}
      {disabled ? <span className={classes.tooltipWrap}>{button}</span> : button}
    </Tooltip>
  );
}
