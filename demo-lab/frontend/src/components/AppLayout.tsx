import { Anchor, AppShell, Group, NavLink, Text, Title } from "@mantine/core";
import { Link, Outlet, useLocation } from "react-router";

import { VISION_URL } from "../links";
import { BackendStatus } from "./BackendStatus";
import { DataFolderBanner } from "./DataFolderBanner";

const NAV_ITEMS = [
  { label: "Test sets", to: "/suites" },
  { label: "Runs", to: "/runs" },
  { label: "Prices", to: "/prices" },
];

export function AppLayout() {
  const location = useLocation();

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 220, breakpoint: "sm" }}
      footer={{ height: 40 }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Title order={3}>Demo lab</Title>
          <BackendStatus />
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="md">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            component={Link}
            to={item.to}
            label={item.label}
            active={location.pathname.startsWith(item.to)}
          />
        ))}
      </AppShell.Navbar>
      <AppShell.Main>
        <DataFolderBanner />
        <Outlet />
      </AppShell.Main>
      <AppShell.Footer>
        <Group h="100%" px="md" justify="space-between">
          <Text size="xs" c="dimmed">
            Contracts: CUAD, The Atticus Project, CC BY 4.0
          </Text>
          <Anchor href={VISION_URL} size="xs">
            Back to Vision AI STD
          </Anchor>
        </Group>
      </AppShell.Footer>
    </AppShell>
  );
}
