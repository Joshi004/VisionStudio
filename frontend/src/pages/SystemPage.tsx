import { useEffect } from "react";
import { Anchor, Button, Stack } from "@mantine/core";
import { Link, useLocation } from "react-router";

import { useHealth } from "../api/health";
import { PoolCapacityPanel } from "../components/jobs/PoolCapacityPanel";
import { SchedulerHealthPanel } from "../components/jobs/SchedulerHealthPanel";
import { ContractSection } from "../components/settings/ContractSection";
import { GpuConnectionTest } from "../components/settings/GpuConnectionTest";
import { useSystemStatus } from "../components/shell/useSystemStatus";
import { SystemChecks } from "../components/system/SystemChecks";
import classes from "../components/system/system.module.css";
import { usePageTitle } from "../hooks/usePageTitle";
import { ICON_SIZE, Icons } from "../ui/icons";
import { PageHeader, SectionHeader } from "../ui/PageHeader";
import { TimeAgo } from "../ui/TimeAgo";

/** Where the job limits are set (UX-028's Limits group). */
const LIMITS_SETTINGS = "/settings?tab=Limits";

/** The sections a link can open at (`/system#remote-server`). */
const SECTION_IDS = ["status", "capacity", "scheduler", "remote-server", "remote-server-api"];

/**
 * Scrolls to the section the address names, once the page has drawn it. The status popover and
 * the banner link here.
 */
function useScrollToSection() {
  const { hash, key } = useLocation();
  useEffect(() => {
    const id = decodeURIComponent(hash.slice(1));
    if (!SECTION_IDS.includes(id)) {
      return;
    }
    // The sections above load on their own and grow, so the section moves down: scroll once the
    // page has drawn, and again while it still moves, until it stays put (at most 3 s).
    let lastTop: number | null = null;
    let tries = 0;
    let timer = 0;
    const scroll = () => {
      const element = document.getElementById(id);
      if (!element) {
        return;
      }
      const top = element.getBoundingClientRect().top + window.scrollY;
      if (top !== lastTop) {
        lastTop = top;
        element.scrollIntoView({ block: "start" });
      }
      tries += 1;
      if (tries < 12) {
        timer = window.setTimeout(scroll, 250);
      }
    };
    timer = window.setTimeout(scroll, 100);
    // A scroll of the person's own stops following the section.
    const stop = () => window.clearTimeout(timer);
    window.addEventListener("wheel", stop, { once: true, passive: true });
    window.addEventListener("keydown", stop, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("keydown", stop);
    };
  }, [hash, key]);
}

/**
 * System (UI/UX revamp §4.17, UX-027): how the app and the remote server are doing. Every check
 * behind the top bar's status dot, the job capacity of the two shared pools, the scheduler's
 * health, the remote server connection test and the API approval. They moved here from Activity
 * and Settings.
 */
export function SystemPage() {
  usePageTitle("System");
  useScrollToSection();
  const status = useSystemStatus();
  const health = useHealth();

  return (
    <Stack gap="xl">
      <PageHeader
        title="System"
        icon={Icons.systemStatus}
        description={
          status.checkedAt > 0 ? (
            <>
              How the app, its jobs and the remote server are doing.{" "}
              <TimeAgo time={new Date(status.checkedAt)} prefix="Checked" size="sm" c="inherit" />.
            </>
          ) : (
            "How the app, its jobs and the remote server are doing."
          )
        }
        actions={
          <Button
            variant="default"
            onClick={status.recheck}
            loading={status.rechecking}
            leftSection={<Icons.reload size={ICON_SIZE.button} />}
          >
            Check now
          </Button>
        }
      />

      <section id="status" className={classes.section}>
        <Stack gap="sm">
          <SectionHeader
            title="Status"
            description="The checks behind the status dot in the top bar, asked again every 30 seconds."
          />
          <SystemChecks checks={status.checks} health={health.data} loading={status.overall === "loading"} />
        </Stack>
      </section>

      <section id="capacity" className={classes.section}>
        <Stack gap="sm">
          <SectionHeader
            title="Job capacity"
            description={
              <>
                How many jobs may run at once in each shared pool, and what uses it now. The limits are in{" "}
                <Anchor component={Link} to={LIMITS_SETTINGS} size="sm">
                  Settings
                </Anchor>
                .
              </>
            }
          />
          <PoolCapacityPanel />
        </Stack>
      </section>

      <section id="scheduler" className={classes.section}>
        <Stack gap="sm">
          <SectionHeader
            title="Scheduler health"
            description="Where the time goes between a job being wanted and running."
            info="The dispatcher's rounds, the story pipeline run's passes, how long jobs wait for a slot, whether the backend is blocked, and the database connections. Hover a name for what it measures."
          />
          <SchedulerHealthPanel />
        </Stack>
      </section>

      <section id="remote-server" className={classes.section}>
        <GpuConnectionTest />
      </section>

      <section id="remote-server-api" className={classes.section}>
        <ContractSection />
      </section>
    </Stack>
  );
}
