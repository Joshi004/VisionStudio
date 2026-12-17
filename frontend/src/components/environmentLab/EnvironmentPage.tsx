import { useState } from "react";
import { Button, Grid, Paper, Spoiler, Stack, Text } from "@mantine/core";

import type { EnvironmentDefinition } from "../../api/environmentDefinitions";
import { useEditEnvironment, useLibraryEnvironment, type LibraryEnvironment } from "../../api/environmentLab";
import { Disclosure } from "../../ui/Disclosure";
import { EmptyState } from "../../ui/EmptyState";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { KeyValueList } from "../../ui/KeyValueList";
import { ImageThumb } from "../../ui/media";
import { notify } from "../../ui/notify";
import { DeleteDialog } from "../../ui/selection";
import { urlParam, useUrlParam } from "../../ui/useUrlState";
import { LibraryItemPage, type LibraryItemTab } from "../lab/library";
import { useLibraryItemsDeletion } from "../library/useLibraryItemsDeletion";
import { EnvironmentBadges } from "./EnvironmentLibrary";
import { EnvironmentDefinitionView } from "./EnvironmentDefinitionView";
import { EnvironmentStates } from "./EnvironmentStates";
import { EnvironmentViews } from "./EnvironmentViews";
import { EnvironmentUsedByProjects } from "./EnvironmentUsedByProjects";
import { EnvironmentVersionHistory } from "./EnvironmentVersionHistory";
import { eraText } from "./environmentLabView";
import { ReferencePicker } from "./ReferencePicker";
import { SectionHeader } from "../../ui/PageHeader";

type EnvironmentPageProps = {
  environmentId: number;
  onBack: () => void;
  /** Opens the drawer to edit the profile. */
  onEdit: () => void;
};

/** The tabs of an environment (§4.16, the characters' template), in the address as `?tab=`. */
const TABS = ["overview", "picture", "views", "usage"] as const;
type EnvironmentTab = (typeof TABS)[number];
const TAB_CODEC = urlParam.oneOf(TABS, "overview");

/**
 * The structured definition (architecture, layout, look, landmarks, mood, continuity rules),
 * read only. It is written by a project's Environment definitions step, never edited here; the
 * profile is what a person edits.
 */
function DefinitionSection({ definition }: { definition: EnvironmentDefinition | null }) {
  if (definition === null) {
    return (
      <Text size="xs" c="dimmed">
        No definition yet. A project&apos;s Environment definitions step writes one.
      </Text>
    );
  }
  return (
    <Disclosure label="Definition, written by a project">
      <EnvironmentDefinitionView definition={definition} />
    </Disclosure>
  );
}

function Overview({
  environment,
  onEdit,
  onOpenPicture,
}: {
  environment: LibraryEnvironment;
  onEdit: () => void;
  onOpenPicture: () => void;
}) {
  return (
    <Grid gap="lg">
      <Grid.Col span={{ base: 12, lg: 7 }}>
        <Paper withBorder p="md">
          <Stack gap="sm">
            <SectionHeader
              title={`Picture in use${environment.version !== null ? ` (version ${environment.version})` : ""}`}
              actions={
                <Button size="compact-sm" variant="subtle" onClick={onOpenPicture}>
                  All pictures
                </Button>
              }
            />
            {environment.image !== null ? (
              <ImageThumb src={environment.image.url} alt={`${environment.name}, reference picture`} ratio="16:9" />
            ) : (
              <EmptyState
                size="sm"
                framed
                title="No picture for this version yet."
                description="The reference picture is what every shot of this place starts from."
                action={
                  <Button size="xs" variant="default" onClick={onOpenPicture}>
                    Open Picture
                  </Button>
                }
              />
            )}
          </Stack>
        </Paper>
      </Grid.Col>
      <Grid.Col span={{ base: 12, lg: 5 }}>
        <Paper withBorder p="md">
          <Stack gap="sm">
            <SectionHeader
              title="Profile"
              actions={
                <Button size="compact-sm" variant="subtle" onClick={onEdit}>
                  Edit
                </Button>
              }
            />
            <KeyValueList
              labelWidth={110}
              items={[
                { label: "Era", value: eraText(environment) },
                {
                  label: "Description",
                  value: environment.description ? (
                    <Spoiler maxHeight={120} showLabel="Show all" hideLabel="Show less">
                      {environment.description}
                    </Spoiler>
                  ) : null,
                },
                { label: "Atmosphere", value: environment.atmosphere },
                { label: "Notes", value: environment.notes },
              ]}
            />
            <DefinitionSection definition={environment.definition} />
          </Stack>
        </Paper>
      </Grid.Col>
    </Grid>
  );
}

/**
 * One environment (§4.16, UX-030), on the library item template the characters use: the header
 * with Edit and the ⋯ menu (Archive, Delete…), then the tabs Overview, Picture, States and views,
 * and Usage and versions, kept in the address. The profile is changed in the drawer.
 */
export function EnvironmentPage({ environmentId, onBack, onEdit }: EnvironmentPageProps) {
  const environment = useLibraryEnvironment(environmentId);
  const edit = useEditEnvironment();
  const [deleting, setDeleting] = useState<{ id: number; name: string }[] | null>(null);
  const deletion = useLibraryItemsDeletion({
    kind: "environment",
    items: deleting,
    onClose: () => setDeleting(null),
    onFinished: (deleted) => deleted.includes(environmentId) && onBack(),
  });
  const [, setTab] = useUrlParam("tab", TAB_CODEC);
  const data = environment.data;

  const tabs: LibraryItemTab<EnvironmentTab>[] = data
    ? [
        {
          value: "overview",
          label: "Overview",
          content: () => <Overview environment={data} onEdit={onEdit} onOpenPicture={() => setTab("picture")} />,
        },
        {
          value: "picture",
          label: "Picture",
          content: () => (
            <Paper withBorder p="md">
              <ReferencePicker environment={data} />
            </Paper>
          ),
        },
        {
          value: "views",
          label: "States and views",
          content: () => (
            <Stack gap="lg">
              <Paper withBorder p="md">
                <EnvironmentViews environmentId={data.id} />
              </Paper>
              <EnvironmentStatesPanel environmentId={data.id} />
            </Stack>
          ),
        },
        {
          value: "usage",
          label: "Usage and versions",
          content: () => (
            <Grid gap="lg">
              <Grid.Col span={{ base: 12, lg: 6 }}>
                <Paper withBorder p="md">
                  <EnvironmentUsedByProjects environmentId={data.id} name={data.name} />
                </Paper>
              </Grid.Col>
              <Grid.Col span={{ base: 12, lg: 6 }}>
                <Paper withBorder p="md">
                  <EnvironmentVersionHistory environmentId={data.id} />
                </Paper>
              </Grid.Col>
            </Grid>
          ),
        },
      ]
    : [];

  return (
    <>
      <LibraryItemPage
        backLabel="All environments"
        onBack={onBack}
        loading={environment.isLoading}
        error={environment.isError ? environment.error : null}
        onRetry={() => void environment.refetch()}
        errorTitle="Could not open the environment"
        picture={data?.image ? <img src={data.image.url} alt="" /> : undefined}
        title={data?.name}
        badges={data && <EnvironmentBadges environment={data} full />}
        subtitle={data ? eraText(data) : undefined}
        actions={
          data && (
            <Button variant="default" leftSection={<Icons.edit size={ICON_SIZE.button} />} onClick={onEdit}>
              Edit profile
            </Button>
          )
        }
        menu={
          data
            ? [
                {
                  label: data.archived ? "Unarchive" : "Archive",
                  icon: data.archived ? Icons.unarchive : Icons.archive,
                  disabled: edit.isPending,
                  onClick: () =>
                    edit.mutate(
                      { environmentId: data.id, body: { archived: !data.archived } },
                      {
                        onSuccess: () =>
                          notify.success(data.archived ? `${data.name} brought back.` : `${data.name} archived.`, {
                            undo: () => edit.mutate({ environmentId: data.id, body: { archived: data.archived } }),
                          }),
                      },
                    ),
                },
                {
                  label: "Delete…",
                  icon: Icons.delete,
                  destructive: true,
                  onClick: () => setDeleting([{ id: data.id, name: data.name }]),
                },
              ]
            : []
        }
        tabs={tabs}
        tabCodec={TAB_CODEC}
      />
      <DeleteDialog {...deletion} />
    </>
  );
}

/** The states, framed only when there are some: most places have none. */
function EnvironmentStatesPanel({ environmentId }: { environmentId: number }) {
  return (
    <Paper withBorder p="md">
      <Stack gap="xs">
        <EnvironmentStates environmentId={environmentId} />
        <Text size="xs" c="dimmed">
          States (a lit or an empty room) come from a story project&apos;s environment definitions.
        </Text>
      </Stack>
    </Paper>
  );
}
