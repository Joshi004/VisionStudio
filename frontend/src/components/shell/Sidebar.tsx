import type { ReactNode } from "react";
import { ScrollArea, Tooltip, UnstyledButton } from "@mantine/core";
import { Link, useLocation } from "react-router";

import { ICON_SIZE, Icons, type AppIcon } from "../../ui/icons";
import { AppLogo } from "./AppLogo";
import { useRecentProjects } from "./recentProjects";
import classes from "./shell.module.css";

const NAV_ITEMS: { label: string; to: string; icon: AppIcon }[] = [
  { label: "Projects", to: "/projects", icon: Icons.projects },
  { label: "Activity", to: "/activity", icon: Icons.activity },
  { label: "Lab", to: "/lab", icon: Icons.lab },
  { label: "Settings", to: "/settings", icon: Icons.settings },
  { label: "System", to: "/system", icon: Icons.systemStatus },
];

// The Demo lab (demo-lab/), a separate app opened in its own tab. Built from the host this page
// was opened on, so localhost stays localhost. Change the port together with DEMO_LAB_PORT.
const DEMO_LAB_PORT = 5490;
const DEMO_LAB_URL = `${window.location.protocol}//${window.location.hostname}:${DEMO_LAB_PORT}`;

type SideLinkProps = {
  label: string;
  /** The 18 px icon, or a recent project's monogram. */
  leading: ReactNode;
  collapsed: boolean;
  active?: boolean;
  /** The open project in Recent. */
  current?: boolean;
  /** Shown at the right while the sidebar is open (the external-link mark). */
  aside?: ReactNode;
  /** The tooltip while collapsed, when it says more than the label. */
  tooltip?: string;
} & ({ to: string; href?: never } | { href: string; to?: never });

/** One row of the sidebar. Collapsed, only the icon shows and the label moves to a tooltip. */
function SideLink({ label, leading, collapsed, active, current, aside, tooltip, to, href }: SideLinkProps) {
  const content = (
    <>
      {leading}
      {!collapsed && <span className={classes.linkLabel}>{label}</span>}
      {!collapsed && aside && <span className={classes.linkAside}>{aside}</span>}
    </>
  );
  const shared = {
    className: classes.link,
    "data-active": active || undefined,
    "data-current": current || undefined,
    "aria-current": active ? ("page" as const) : current ? ("true" as const) : undefined,
    "aria-label": collapsed ? (tooltip ?? label) : undefined,
  };
  const link =
    to !== undefined ? (
      <UnstyledButton component={Link} to={to} {...shared}>
        {content}
      </UnstyledButton>
    ) : (
      <UnstyledButton component="a" href={href} target="_blank" rel="noopener noreferrer" {...shared}>
        {content}
      </UnstyledButton>
    );
  return (
    <Tooltip label={tooltip ?? label} position="right" disabled={!collapsed} openDelay={150}>
      {link}
    </Tooltip>
  );
}

function SectionLabel({ collapsed, children }: { collapsed: boolean; children: string }) {
  return collapsed ? <div className={classes.sectionRule} role="separator" /> : <div className={classes.sectionLabel}>{children}</div>;
}

export type SidebarProps = {
  collapsed: boolean;
  onToggle: () => void;
  /** The project open now, marked in Recent. */
  currentProjectId: number | null;
};

/**
 * The app's sidebar (§4.4): the brand, the five places, the last five projects opened, the
 * tools, and a collapse toggle the browser remembers. Collapsed it is 64 px of icons with
 * tooltips.
 */
export function Sidebar({ collapsed, onToggle, currentProjectId }: SidebarProps) {
  const location = useLocation();
  const { recent } = useRecentProjects();

  return (
    <div className={classes.sidebar} data-collapsed={collapsed || undefined}>
      <Link to="/projects" className={classes.brand} aria-label="Vision AI STD: Projects">
        <AppLogo size={collapsed ? 26 : 24} />
        {!collapsed && <span className={classes.brandName}>Vision AI STD</span>}
      </Link>

      <ScrollArea className={classes.sidebarScroll} scrollbarSize={6} type="hover">
        <nav className={classes.nav} aria-label="Main">
          {NAV_ITEMS.map((item) => (
            <SideLink
              key={item.to}
              to={item.to}
              label={item.label}
              leading={<item.icon size={ICON_SIZE.nav} aria-hidden />}
              collapsed={collapsed}
              active={location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)}
            />
          ))}

          {recent.length > 0 && (
            <>
              <SectionLabel collapsed={collapsed}>Recent</SectionLabel>
              {recent.map((project) => (
                <SideLink
                  key={project.id}
                  to={`/projects/${project.id}`}
                  label={project.name}
                  leading={
                    <span className={classes.monogram} aria-hidden>
                      {project.name.trim().charAt(0).toUpperCase() || "?"}
                    </span>
                  }
                  collapsed={collapsed}
                  current={project.id === currentProjectId}
                />
              ))}
            </>
          )}

          <SectionLabel collapsed={collapsed}>Tools</SectionLabel>
          <SideLink
            href={DEMO_LAB_URL}
            label="Demo lab"
            tooltip="Demo lab (opens in a new tab)"
            leading={<Icons.demo size={ICON_SIZE.nav} aria-hidden />}
            aside={<Icons.external size={ICON_SIZE.inline} aria-label="Opens in a new tab" />}
            collapsed={collapsed}
          />
        </nav>
      </ScrollArea>

      <div className={classes.sidebarFooter}>
        <Tooltip label="Expand the sidebar" position="right" disabled={!collapsed} openDelay={150}>
          <UnstyledButton
            className={classes.link}
            onClick={onToggle}
            aria-label={collapsed ? "Expand the sidebar" : "Collapse the sidebar"}
            aria-expanded={!collapsed}
          >
            {collapsed ? (
              <Icons.expandSidebar size={ICON_SIZE.nav} aria-hidden />
            ) : (
              <>
                <Icons.collapseSidebar size={ICON_SIZE.nav} aria-hidden />
                <span className={classes.linkLabel}>Collapse</span>
              </>
            )}
          </UnstyledButton>
        </Tooltip>
      </div>
    </div>
  );
}
