import type { ReactNode } from "react";
import { Group } from "@mantine/core";

import type { AppIcon } from "../../ui/icons";
import { ICON_SIZE } from "../../ui/icons";
import { StatusBadge } from "../../ui/StatusBadge";
import type { StatusKey } from "../../ui/status";
import classes from "./entities.module.css";

type CardSectionProps = {
  title: string;
  icon?: AppIcon;
  status?: StatusKey;
  statusLabel?: string;
  statusDetail?: string;
  /** The section's buttons, at the right of its heading. */
  actions?: ReactNode;
  children?: ReactNode;
};

/** One part of a card in the inspector: a small heading with its status and buttons, then its content. */
export function CardSection({ title, icon: Icon, status, statusLabel, statusDetail, actions, children }: CardSectionProps) {
  return (
    <section className={classes.section} aria-label={title}>
      <div className={classes.sectionHead}>
        <Group gap="xs" wrap="nowrap">
          <span className={classes.sectionTitle}>
            {Icon && <Icon size={ICON_SIZE.inline} />}
            {title}
          </span>
          {status && <StatusBadge status={status} label={statusLabel} detail={statusDetail} />}
        </Group>
        {actions && (
          <Group gap={6} wrap="nowrap">
            {actions}
          </Group>
        )}
      </div>
      {children}
    </section>
  );
}
