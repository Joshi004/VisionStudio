import type { ReactNode } from "react";
import { Group, Skeleton, Stack, Text, Title } from "@mantine/core";

import { BackLink } from "./BackLink";
import { ICON_SIZE } from "./icons";
import type { AppIcon } from "./icons";
import { InfoHint } from "./InfoHint";
import classes from "./kit.module.css";

/** Where the back link goes: a page (`to`) or a list on the same page (`onClick`). */
export type BackTarget = { label: string } & (
  | { to: string; onClick?: never }
  | { onClick: () => void; to?: never }
);

function Back({ back }: { back: BackTarget }) {
  return back.to !== undefined ? (
    <BackLink to={back.to}>{back.label}</BackLink>
  ) : (
    <BackLink onClick={back.onClick}>{back.label}</BackLink>
  );
}

export type PageHeaderProps = {
  title: ReactNode;
  /** One line under the title. Longer help goes in `info`. */
  description?: ReactNode;
  /** Buttons on the right: at most one filled (§4.2). */
  actions?: ReactNode;
  back?: BackTarget;
  icon?: AppIcon;
  /** Next to the title: a status or a kind. */
  badge?: ReactNode;
  /** Help in Markdown, behind the info mark after the title. */
  info?: string;
  /** The title is not known yet (the project is loading). */
  loading?: boolean;
};

/**
 * The top of a page (§4.1 "Page title", 24/32): an optional back link, the title with its icon,
 * badge and info mark, one line of description, and the page's actions on the right. One per page.
 */
export function PageHeader({
  title,
  description,
  actions,
  back,
  icon: Icon,
  badge,
  info,
  loading = false,
}: PageHeaderProps) {
  return (
    <Stack gap={8}>
      {back && <Back back={back} />}
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap="md">
        <Stack gap={2} miw={0}>
          <Group gap={8} wrap="nowrap" align="center" miw={0}>
            {Icon && <Icon size={ICON_SIZE.header} className={classes.headerIcon} aria-hidden />}
            {loading ? (
              <Skeleton h={24} w={260} radius="sm" my={4} />
            ) : (
              <Title order={2} style={{ overflowWrap: "anywhere" }}>
                {title}
              </Title>
            )}
            {!loading && badge}
            {!loading && info && <InfoHint size="sm">{info}</InfoHint>}
          </Group>
          {loading ? (
            <Skeleton h={12} w={360} radius="sm" mt={6} />
          ) : (
            description && (
              <Text size="sm" c="dimmed">
                {description}
              </Text>
            )
          )}
        </Stack>
        {actions && (
          <Group gap="sm" wrap="nowrap" style={{ flexShrink: 0 }}>
            {actions}
          </Group>
        )}
      </Group>
    </Stack>
  );
}

export type SectionHeaderProps = {
  title: ReactNode;
  /** How many things the section holds, after the title in faint numbers. */
  count?: number;
  /** One line under the title. */
  description?: ReactNode;
  actions?: ReactNode;
  icon?: AppIcon;
  badge?: ReactNode;
  /** Help in Markdown, behind the info mark after the title. */
  info?: string;
  /** `section` (18/26) for a section of a page or step, `card` (15/22) inside a card or drawer. */
  level?: "section" | "card";
};

/** The heading of a section (§4.1 "Section title") or of a card ("Card title"). */
export function SectionHeader({
  title,
  count,
  description,
  actions,
  icon: Icon,
  badge,
  info,
  level = "section",
}: SectionHeaderProps) {
  const order = level === "section" ? 4 : 5;
  return (
    <Group justify="space-between" align="flex-start" wrap="nowrap" gap="md">
      <Stack gap={2} miw={0}>
        <Group gap={8} wrap="nowrap" align="center" miw={0}>
          {Icon && (
            <Icon
              size={level === "section" ? ICON_SIZE.nav : ICON_SIZE.button}
              className={classes.headerIcon}
              aria-hidden
            />
          )}
          <Title order={order} style={{ overflowWrap: "anywhere" }}>
            {title}
            {count !== undefined && <span className={classes.headerCount}>{` ${count}`}</span>}
          </Title>
          {badge}
          {info && <InfoHint size={level === "section" ? "sm" : "xs"}>{info}</InfoHint>}
        </Group>
        {description && (
          <Text size="sm" c="dimmed">
            {description}
          </Text>
        )}
      </Stack>
      {actions && (
        <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
          {actions}
        </Group>
      )}
    </Group>
  );
}
