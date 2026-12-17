import { useEffect, useMemo, useState } from "react";
import { Anchor, Group, Skeleton, Stack, Text, Title } from "@mantine/core";
import { Link, useSearchParams } from "react-router";

import { useSettings } from "../api/settings";
import { DatabaseSnapshotsSection } from "../components/settings/DatabaseSnapshotsSection";
import { SecretsSection } from "../components/settings/SecretsSection";
import { SettingsGroupForm, type SettingTarget } from "../components/settings/SettingsGroupForm";
import { SettingsNav, type NavCount } from "../components/settings/SettingsNav";
import {
  BACKUPS_TAB,
  REMOTE_SERVER_TAB,
  SECRETS_TAB,
  YOUTUBE_TAB,
  buildSettingsGroups,
  differsFromDefault,
  groupForTab,
} from "../components/settings/settingsLayout";
import { buildSearchEntries, type SettingsSearchEntry } from "../components/settings/settingsSearch";
import classes from "../components/settings/settings.module.css";
import { YouTubeChannelsSection } from "../components/settings/YouTubeChannelsSection";
import { SYSTEM_REMOTE_SERVER, SYSTEM_REMOTE_SERVER_API } from "../components/shell/systemStatus";
import { usePageTitle } from "../hooks/usePageTitle";
import { ErrorState } from "../ui/ErrorState";
import { FormSection } from "../ui/forms";
import { PageHeader } from "../ui/PageHeader";
import { SkeletonRows } from "../ui/Skeletons";
import { urlParam, useUrlState } from "../ui/useUrlState";

/**
 * The open group is in the address (`/settings?tab=Backups`), so the status popover and the
 * command palette can link to it; older tab names ("Shot duration", "Job limits") still work.
 * `setting` names one setting to scroll to (`?tab=Music&setting=music_crossfade_ms`).
 */
const SETTINGS_URL = { tab: urlParam.string(), setting: urlParam.string() };

function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : many;
}

export function SettingsPage() {
  const { data, isLoading, isError, error, refetch, isRefetching } = useSettings();
  const [searchParams, setSearchParams] = useSearchParams();
  // Google sends the browser back with `?youtube=<result>`. Keep the result, open the YouTube group
  // and take the parameter out of the address so a reload does not show it again.
  const [signInResult, setSignInResult] = useState<string | null>(() =>
    searchParams.get("youtube"),
  );
  const [url, setUrl] = useUrlState(SETTINGS_URL);
  useEffect(() => {
    if (searchParams.has("youtube")) {
      setSearchParams({ tab: YOUTUBE_TAB }, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const groups = useMemo(() => (data ? buildSettingsGroups(data.settings) : []), [data]);
  const specs = useMemo(() => groups.map((group) => group.spec), [groups]);

  const requested = searchParams.has("youtube") ? YOUTUBE_TAB : url.tab;
  // A group's own name, an older tab name, or (for a group this page does not know) its exact name.
  const active =
    (requested !== "" &&
      (groupForTab(requested) ?? specs.find((spec) => spec.id === requested)?.id)) ||
    (specs[0]?.id ?? SECRETS_TAB);
  const group = groups.find((candidate) => candidate.spec.id === active);
  usePageTitle(data ? active : null, "Settings");

  // The setting to scroll to: from the address once, then from the search.
  const [target, setTarget] = useState<SettingTarget | null>(null);
  const [seenSettingParam, setSeenSettingParam] = useState("");
  if (url.setting !== seenSettingParam) {
    setSeenSettingParam(url.setting);
    if (url.setting !== "") {
      setTarget({ key: url.setting, nonce: (target?.nonce ?? 0) + 1 });
    }
  }

  function openGroup(tab: string) {
    if (tab !== active) {
      setTarget(null);
      setUrl({ tab, setting: "" });
    }
  }

  function find(entry: SettingsSearchEntry) {
    if (entry.key !== null) {
      setTarget({ key: entry.key, nonce: (target?.nonce ?? 0) + 1 });
    }
    if (entry.tab !== active) {
      // Leaving a group with changes asks first (the leave guard watches the address).
      setUrl({ tab: entry.tab, setting: entry.key ?? "" });
    }
  }

  const counts = useMemo(() => {
    const result: Record<string, NavCount | undefined> = {};
    for (const candidate of groups) {
      const changed = candidate.all.filter((setting) => differsFromDefault(setting)).length;
      if (changed > 0) {
        result[candidate.spec.id] = {
          text: `${changed} changed`,
          tooltip: `${changed} ${plural(changed, "setting here differs", "settings here differ")} from the default. Each one shows the default and a Reset.`,
        };
      }
    }
    const missing = data?.secrets.filter((secret) => !secret.is_set).length ?? 0;
    if (missing > 0) {
      result[SECRETS_TAB] = {
        text: `${missing} not set`,
        tooltip: `${missing} ${plural(missing, "key is", "keys are")} not set in .env.`,
        warning: true,
      };
    }
    return result;
  }, [groups, data]);

  const entries = useMemo(
    () =>
      buildSearchEntries(groups, [
        ...(data?.secrets ?? []).map((secret) => ({
          id: `secret:${secret.name}`,
          label: secret.label,
          place: SECRETS_TAB,
          line: `${secret.name} in .env. Never shown.`,
          tab: SECRETS_TAB,
          key: null,
        })),
        {
          id: "youtube:channels",
          label: "YouTube channels",
          place: YOUTUBE_TAB,
          line: "Connect, check, reconnect or disconnect a channel.",
          tab: YOUTUBE_TAB,
          key: null,
        },
        {
          id: "remote:test",
          label: "Remote server connection test",
          place: REMOTE_SERVER_TAB,
          line: "On the System page, with the remote server's API and its approval.",
          tab: REMOTE_SERVER_TAB,
          key: null,
        },
        {
          id: "backups:snapshot",
          label: "Database snapshot",
          place: BACKUPS_TAB,
          line: "A checked copy of the database, made once a day. Backup.",
          tab: BACKUPS_TAB,
          key: null,
        },
      ]),
    [groups, data],
  );

  let content = null;
  if (data) {
    if (active === SECRETS_TAB) {
      content = <SecretsSection secrets={data.secrets} />;
    } else if (active === BACKUPS_TAB) {
      content = <DatabaseSnapshotsSection />;
    } else if (group) {
      content = (
        <Stack gap="lg">
          {active === YOUTUBE_TAB && (
            <YouTubeChannelsSection
              signInResult={signInResult}
              onDismissSignInResult={() => setSignInResult(null)}
            />
          )}
          {active === REMOTE_SERVER_TAB && (
            <FormSection
              title="Connection test and API"
              description="Testing the connection and approving the remote server's API are on the System page."
            >
              <Group gap="md">
                <Anchor component={Link} to={SYSTEM_REMOTE_SERVER} size="sm">
                  Test the connection
                </Anchor>
                <Anchor component={Link} to={SYSTEM_REMOTE_SERVER_API} size="sm">
                  Review the API
                </Anchor>
              </Group>
            </FormSection>
          )}
          <SettingsGroupForm key={active} group={group} target={target} />
        </Stack>
      );
    }
  }

  const activeSpec = specs.find((spec) => spec.id === active);

  return (
    <Stack gap="xl">
      <PageHeader
        title="Settings"
        description="Defaults for every project, the models and services the app calls, and your accounts."
      />

      {isLoading && (
        <div className={classes.layout}>
          <Stack gap="xs">
            <Skeleton height={36} radius="md" />
            <SkeletonRows count={8} />
          </Stack>
          <SkeletonRows count={6} />
        </div>
      )}

      {isError && (
        <ErrorState
          title="Could not load the settings"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}

      {data && (
        <div className={classes.layout}>
          <SettingsNav
            groups={specs}
            active={active}
            onSelect={openGroup}
            counts={counts}
            entries={entries}
            onFind={find}
          />
          <Stack gap="lg" miw={0}>
            <Stack gap={2}>
              <Title order={3}>{active}</Title>
              {activeSpec?.description && (
                <Text size="sm" c="dimmed">
                  {activeSpec.description}
                </Text>
              )}
            </Stack>
            {content}
          </Stack>
        </div>
      )}
    </Stack>
  );
}
