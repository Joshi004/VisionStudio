import { Text } from "@mantine/core";

import { costText, hasCost, isPaidCost } from "./cost";
import type { Cost } from "./cost";
import { ICON_SIZE, Icons } from "./icons";
import classes from "./kit.module.css";

export type CostLineProps = {
  cost: Cost;
  size?: "xs" | "sm";
};

/**
 * What an action starts, in words, with the coin (paid) or the server (remote) icon:
 * "Starts 5 paid model calls". Inside every paid confirmation (§4.12), and wherever a step shows
 * what its next run will cost. Nothing is drawn for a cost of nothing.
 */
export function CostLine({ cost, size = "sm" }: CostLineProps) {
  if (!hasCost(cost)) {
    return null;
  }
  return (
    <div className={classes.costLine}>
      <CostIcon cost={cost} size={size === "xs" ? ICON_SIZE.badge : ICON_SIZE.inline} />
      <Text size={size} span>
        {costText(cost)}
      </Text>
    </div>
  );
}

/** The coin for paid calls or a price, the server for remote work only (§4.3). */
export function CostIcon({ cost, size = ICON_SIZE.inline }: { cost: Cost; size?: number }) {
  return isPaidCost(cost) ? (
    <Icons.paid size={size} className={classes.costIcon} aria-hidden />
  ) : (
    <Icons.remoteServer size={size} className={classes.costIcon} aria-hidden />
  );
}
