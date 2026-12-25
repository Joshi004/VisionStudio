import type { ReactNode } from "react";
import { Anchor } from "@mantine/core";
import { Link } from "react-router";

import { ICON_SIZE, Icons } from "./icons";
import classes from "./kit.module.css";

export type BackLinkProps = {
  children: ReactNode;
} & ({ to: string; onClick?: never } | { onClick: () => void; to?: never });

/**
 * "All projects" after a back arrow: the way back to the page above, muted until hovered. A
 * link with `to`, or a button with `onClick` (a list and its open item on the same page).
 * `PageHeader` shows one.
 */
export function BackLink({ children, to, onClick }: BackLinkProps) {
  const content = (
    <>
      <Icons.back size={ICON_SIZE.inline} aria-hidden />
      {children}
    </>
  );
  if (to !== undefined) {
    return (
      <Anchor component={Link} to={to} className={classes.backLink} underline="never">
        {content}
      </Anchor>
    );
  }
  return (
    <Anchor component="button" type="button" onClick={onClick} className={classes.backLink} underline="never">
      {content}
    </Anchor>
  );
}
