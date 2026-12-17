import { AppShell, Button, Group, NavLink, Title } from "@mantine/core";
import { useEffect } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";

import { useRefreshAll } from "../hooks/useRefreshAll";
import { ColorSchemeSwitch } from "../ui/ColorSchemeSwitch";
import { BackendStatus } from "./BackendStatus";
import { GpuBanner } from "./GpuBanner";
import { UnsavedChangesGuard } from "./common/UnsavedChangesGuard";
import { ICON_SIZE, Icons } from "../ui/icons";
import { setToastNavigator } from "../ui/notify";

const NAV_ITEMS = [
  { label: "Projects", to: "/projects" },
  { label: "Activity", to: "/activity" },
  { label: "Lab", to: "/lab" },
  { label: "Settings", to: "/settings" },
];

// The Demo lab (demo-lab/), a separate app opened in its own tab. Built from the host this page
// was opened on, so localhost stays localhost. Change the port together with DEMO_LAB_PORT.
const DEMO_LAB_PORT = 5490;
const DEMO_LAB_URL = `${window.location.protocol}//${window.location.hostname}:${DEMO_LAB_PORT}`;

export function AppLayout() {
  const location = useLocation();
  const { refresh, isRefreshing } = useRefreshAll();
  const navigate = useNavigate();

  // Toasts are drawn outside the router; their links ("Activity") move inside the app.
  useEffect(() => {
    setToastNavigator((to) => void navigate(to));
    return () => setToastNavigator(null);
  }, [navigate]);

  return (
    <AppShell header={{ height: 60 }} navbar={{ width: 220, breakpoint: "sm" }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Title order={3}>Vision AI STD</Title>
          <Group gap="md">
            <BackendStatus />
            <ColorSchemeSwitch />
            <Button variant="default" size="xs" onClick={refresh} loading={isRefreshing}>
              Refresh
            </Button>
          </Group>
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
        <NavLink
          component="a"
          href={DEMO_LAB_URL}
          target="_blank"
          rel="noopener noreferrer"
          label="Demo"
          rightSection={<Icons.external size={ICON_SIZE.inline} aria-label="Opens in a new tab" />}
        />
      </AppShell.Navbar>
      <AppShell.Main>
        <UnsavedChangesGuard />
        <GpuBanner />
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
