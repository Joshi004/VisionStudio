import type { ReactNode } from "react";
import { ActionIcon, Group, Menu, Skeleton, Stack, Tabs, Text, Title } from "@mantine/core";

import { BackLink } from "../../../ui/BackLink";
import { ErrorState } from "../../../ui/ErrorState";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { useUrlParam, type UrlCodec } from "../../../ui/useUrlState";
import type { CardAction } from "../playground";
import classes from "./library.module.css";

/** One tab of an item page: only the open one is drawn. */
export type LibraryItemTab<V extends string> = {
  value: V;
  label: string;
  /** Faint, after the label: how many there are. */
  count?: number | null;
  content: () => ReactNode;
};

export type LibraryItemPageProps<V extends string> = {
  /** "All characters": the way back to the grid. */
  backLabel: string;
  onBack: () => void;
  /** The item is loading, or could not be loaded. */
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  errorTitle?: string;
  /** A small picture before the name. */
  picture?: ReactNode;
  title?: ReactNode;
  /** After the name: the version, "Archived", where it came from. */
  badges?: ReactNode;
  /** One line under the name. */
  subtitle?: ReactNode;
  /** The header's buttons: at most one filled (§4.2). */
  actions?: ReactNode;
  /** The header's ⋯ menu: Archive, Delete… (red). */
  menu?: CardAction[];
  /** Between the header and the tabs: work under way ("A new look is being made"). */
  banner?: ReactNode;
  tabs: LibraryItemTab<V>[];
  /** The tab in the address (`?tab=`); its default is the first tab. Make it once, outside. */
  tabCodec: UrlCodec<V>;
};

/**
 * One item of a Lab library (§4.16, UX-030): a header with the way back, the picture, the name,
 * its badges and one line, the actions and a ⋯ menu (Archive, Delete…), then tabs kept in the
 * address (`?tab=looks`). Characters and Environments use it alike; only the open tab is drawn,
 * so a hidden tab makes no requests.
 */
export function LibraryItemPage<V extends string>({
  backLabel,
  onBack,
  loading = false,
  error,
  onRetry,
  errorTitle = "Could not open it",
  picture,
  title,
  badges,
  subtitle,
  actions,
  menu = [],
  banner,
  tabs,
  tabCodec,
}: LibraryItemPageProps<V>) {
  const [tab, setTab] = useUrlParam("tab", tabCodec);
  const back = <BackLink onClick={onBack}>{backLabel}</BackLink>;

  if (loading) {
    return (
      <Stack gap="md">
        {back}
        <Group gap="md" wrap="nowrap">
          <Skeleton w={56} h={56} radius="sm" />
          <Stack gap={8}>
            <Skeleton w={220} h={22} />
            <Skeleton w={320} h={14} />
          </Stack>
        </Group>
        <Skeleton h={36} />
        <Skeleton h={320} />
      </Stack>
    );
  }
  if (error !== undefined && error !== null) {
    return (
      <Stack gap="md">
        {back}
        <ErrorState title={errorTitle} error={error} onRetry={onRetry} />
      </Stack>
    );
  }

  const current = tabs.find((item) => item.value === tab) ?? tabs[0];

  return (
    <Stack gap="md">
      {back}
      <div className={classes.itemHeader}>
        {picture !== undefined && <div className={classes.itemPicture}>{picture}</div>}
        <Stack gap={4} miw={0} style={{ flex: 1 }}>
          <Group gap="xs" align="center" miw={0}>
            <Title order={2} lineClamp={1}>
              {title}
            </Title>
            {badges}
          </Group>
          {subtitle !== undefined && subtitle !== null && subtitle !== "" && (
            <Text size="sm" c="dimmed" lineClamp={2}>
              {subtitle}
            </Text>
          )}
        </Stack>
        <Group gap="xs" wrap="nowrap" align="center">
          {actions}
          {menu.length > 0 && (
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon variant="default" size="lg" aria-label="More actions">
                  <Icons.moreActions size={ICON_SIZE.button} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                {menu.map((item) => (
                  <Menu.Item
                    key={item.label}
                    color={item.destructive ? "red" : undefined}
                    disabled={item.disabled}
                    leftSection={item.icon ? <item.icon size={ICON_SIZE.button} /> : undefined}
                    onClick={item.onClick}
                  >
                    {item.label}
                  </Menu.Item>
                ))}
              </Menu.Dropdown>
            </Menu>
          )}
        </Group>
      </div>

      {banner}

      <Tabs value={current.value} onChange={(value) => value !== null && setTab(value as V)} keepMounted={false}>
        <Tabs.List>
          {tabs.map((item) => (
            <Tabs.Tab key={item.value} value={item.value}>
              {item.label}
              {item.count !== undefined && item.count !== null && (
                <Text span size="xs" c="dimmed" ml={6}>
                  {item.count}
                </Text>
              )}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Tabs.Panel value={current.value} pt="md">
          {current.content()}
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
