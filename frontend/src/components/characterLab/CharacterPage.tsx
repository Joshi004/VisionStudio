import { useState } from "react";
import { Alert, Badge, Button, Grid, Group, Paper, SimpleGrid, Stack, Text } from "@mantine/core";

import {
  lookIsBusy,
  useCharacterLooks,
  useEditCharacter,
  useLibraryCharacter,
  type CharacterTake,
  type LibraryCharacter,
} from "../../api/characterLab";
import type { CharacterDefinition } from "../../api/characterDefinitions";
import { Disclosure } from "../../ui/Disclosure";
import { EmptyState } from "../../ui/EmptyState";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { KeyValueList } from "../../ui/KeyValueList";
import { ImageThumb, type LightboxItem } from "../../ui/media";
import { notify } from "../../ui/notify";
import { DeleteDialog } from "../../ui/selection";
import { urlParam, useUrlParam } from "../../ui/useUrlState";
import { LibraryItemPage, type LibraryItemTab } from "../lab/library";
import { useLibraryItemsDeletion } from "../library/useLibraryItemsDeletion";
import { AudioVideoPanel } from "./AudioVideoPanel";
import { CharacterBadges } from "./CharacterLibrary";
import { CharacterDefinitionView } from "./CharacterDefinitionView";
import { CreatePanel } from "./CreatePanel";
import { PROFILE_STEP, VOICE_STEP, type DrawerStep } from "./CharacterDrawer";
import {
  ANGLE_LABELS,
  ANGLES,
  characterSubtitle,
  CREATE_PANEL_ID,
  DEFAULT_TAKE_FORM,
  eraText,
  frontPicture,
  referencePicture,
  takeToForm,
  type TakeFormState,
} from "./characterLabView";
import { DEFAULT_AV_FORM, type AvFormState } from "./avLabView";
import { LookPicker } from "./LookPicker";
import { Outfits } from "./Outfits";
import { TakeGallery } from "./TakeGallery";
import { UsedByProjects } from "./UsedByProjects";
import { VersionHistory } from "./VersionHistory";
import { VoicePreviewButton } from "./VoicePreviewButton";
import { SectionHeader } from "../../ui/PageHeader";

type CharacterPageProps = {
  characterId: number;
  onBack: () => void;
  /** Opens the drawer at this step. */
  onEdit: (step: DrawerStep) => void;
};

/** The tabs of a character (§4.16), in the address as `?tab=`. */
const TABS = ["overview", "looks", "takes", "audio-video", "usage"] as const;
type CharacterTab = (typeof TABS)[number];
const TAB_CODEC = urlParam.oneOf(TABS, "overview");

/** The five pictures of the look in use, each opening the Lightbox that steps through them. */
function References({ character, onMakeLook }: { character: LibraryCharacter; onMakeLook: () => void }) {
  const look = character.current_look;
  if (look === null) {
    return (
      <EmptyState
        size="sm"
        framed
        title="No look yet."
        description="A look is the five pictures every picture and clip of this character starts from."
        action={
          <Button size="xs" variant="default" onClick={onMakeLook}>
            Open Looks and outfits
          </Button>
        }
      />
    );
  }
  const byAngle = new Map(look.references.map((reference) => [reference.angle, reference]));
  const gallery: LightboxItem[] = ANGLES.flatMap((angle) => {
    const reference = byAngle.get(angle);
    const picture = reference ? referencePicture(reference) : null;
    return picture !== null ? [{ src: picture, alt: `${ANGLE_LABELS[angle]} view`, title: ANGLE_LABELS[angle] }] : [];
  });
  return (
    <SimpleGrid cols={{ base: 3, sm: 5 }} spacing="xs">
      {ANGLES.map((angle) => {
        const reference = byAngle.get(angle);
        const picture = reference ? referencePicture(reference) : null;
        return (
          <Stack key={angle} gap={4}>
            {picture !== null ? (
              <ImageThumb
                src={picture}
                alt={`${ANGLE_LABELS[angle]} view`}
                ratio="2:3"
                gallery={gallery}
                galleryIndex={gallery.findIndex((item) => item.src === picture)}
              />
            ) : (
              <EmptyState size="sm" title="Being made" />
            )}
            <Text size="xs" c="dimmed" ta="center">
              {ANGLE_LABELS[angle]}
            </Text>
          </Stack>
        );
      })}
    </SimpleGrid>
  );
}

/**
 * The structured definition (looks, default clothes, voice, behaviour), read only. It is written
 * by a project's Character definitions stage, never edited here; the profile is what a person
 * edits.
 */
function DefinitionSection({ definition }: { definition: CharacterDefinition | null }) {
  if (definition === null) {
    return (
      <Text size="xs" c="dimmed">
        No definition yet. A project&apos;s Character definitions step writes one.
      </Text>
    );
  }
  return (
    <Disclosure label="Definition, written by a project">
      <CharacterDefinitionView definition={definition} />
    </Disclosure>
  );
}

function Overview({
  character,
  onEdit,
  onMakeLook,
}: {
  character: LibraryCharacter;
  onEdit: (step: DrawerStep) => void;
  onMakeLook: () => void;
}) {
  return (
    <Grid gap="lg">
      <Grid.Col span={{ base: 12, lg: 7 }}>
        <Paper withBorder p="md">
          <Stack gap="sm">
            <SectionHeader
              title={`Look${character.current_look ? ` ${character.current_look.version}` : ""}`}
              actions={
                <Button size="compact-sm" variant="subtle" onClick={onMakeLook}>
                  All looks and outfits
                </Button>
              }
            />
            <References character={character} onMakeLook={onMakeLook} />
          </Stack>
        </Paper>
      </Grid.Col>
      <Grid.Col span={{ base: 12, lg: 5 }}>
        <Stack gap="md">
          <Paper withBorder p="md">
            <Stack gap="sm">
              <SectionHeader
                title="Profile"
                actions={
                  <Button size="compact-sm" variant="subtle" onClick={() => onEdit(PROFILE_STEP)}>
                    Edit
                  </Button>
                }
              />
              <KeyValueList
                labelWidth={120}
                items={[
                  { label: "Era", value: eraText(character) },
                  { label: "Appearance", value: character.appearance },
                  { label: "Outfit", value: character.outfit },
                  { label: "Personality", value: character.personality },
                  { label: "Notes", value: character.notes },
                  { label: "Mouth", value: character.has_visible_mouth ? "Visible" : "Not visible (no lip sync)" },
                ]}
              />
              <DefinitionSection definition={character.definition} />
            </Stack>
          </Paper>
          <Paper withBorder p="md">
            <Stack gap="sm">
              <SectionHeader
                title="Voice"
                actions={
                  <Button size="compact-sm" variant="subtle" onClick={() => onEdit(VOICE_STEP)}>
                    Change
                  </Button>
                }
              />
              {character.voice !== null ? (
                <Group gap="xs">
                  <Text size="sm" fw={500}>
                    {character.voice.name}
                  </Text>
                  <VoicePreviewButton voiceId={character.voice.id} />
                </Group>
              ) : (
                <Text size="sm" c="dimmed">
                  Mute: pictures and silent clips only.
                </Text>
              )}
              {character.voice_description && (
                <Text size="xs" c="dimmed">
                  {character.voice_description}
                </Text>
              )}
            </Stack>
          </Paper>
        </Stack>
      </Grid.Col>
    </Grid>
  );
}

/**
 * One character (§4.16, UX-030), on the library item template: the header with Edit, Voice and
 * the ⋯ menu (Archive, Delete…), then the tabs Overview, Looks and outfits, Takes, Audio–video
 * tests, and Usage and versions, kept in the address. The profile and the voice are changed in
 * the drawer; a look is made in its tab.
 */
export function CharacterPage({ characterId, onBack, onEdit }: CharacterPageProps) {
  const character = useLibraryCharacter(characterId);
  // Followed here too, so a look that is made after the drawer is closed still shows up.
  const looks = useCharacterLooks(characterId);
  const edit = useEditCharacter();
  const [deleting, setDeleting] = useState<{ id: number; name: string }[] | null>(null);
  const deletion = useLibraryItemsDeletion({
    kind: "character",
    items: deleting,
    onClose: () => setDeleting(null),
    onFinished: (deleted) => deleted.includes(characterId) && onBack(),
  });
  // The forms of the Takes and Audio–video tabs live here, so switching tabs keeps them, and a
  // take in the gallery can fill the Create panel.
  const [takeForm, setTakeForm] = useState<TakeFormState>(DEFAULT_TAKE_FORM);
  const [avForm, setAvForm] = useState<AvFormState>(DEFAULT_AV_FORM);
  // The banner and the Overview open another tab.
  const [, setTab] = useUrlParam("tab", TAB_CODEC);

  function reuseTake(take: CharacterTake) {
    setTakeForm(takeToForm(take));
    document.getElementById(CREATE_PANEL_ID)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const data = character.data;
  const newest = looks.data?.[0] ?? null;
  const lookInProgress = newest !== null && lookIsBusy(newest);
  const picture = data ? frontPicture(data) : null;

  const tabs: LibraryItemTab<CharacterTab>[] = data
    ? [
        {
          value: "overview",
          label: "Overview",
          content: () => <Overview character={data} onEdit={onEdit} onMakeLook={() => setTab("looks")} />,
        },
        {
          value: "looks",
          label: "Looks and outfits",
          content: () => (
            <Stack gap="lg">
              <Paper withBorder p="md">
                <Stack gap="sm">
                  <SectionHeader title="Looks" />
                  <LookPicker character={data} />
                </Stack>
              </Paper>
              <Paper withBorder p="md">
                <Outfits characterId={data.id} />
              </Paper>
            </Stack>
          ),
        },
        {
          value: "takes",
          label: "Takes",
          content: () => (
            <Stack gap="lg">
              <CreatePanel character={data} form={takeForm} onChange={setTakeForm} />
              <TakeGallery characterId={data.id} onReuse={reuseTake} />
            </Stack>
          ),
        },
        {
          value: "audio-video",
          label: "Audio–video tests",
          content: () => <AudioVideoPanel character={data} form={avForm} onChange={setAvForm} />,
        },
        {
          value: "usage",
          label: "Usage and versions",
          content: () => (
            <Grid gap="lg">
              <Grid.Col span={{ base: 12, lg: 6 }}>
                <Paper withBorder p="md">
                  <UsedByProjects characterId={data.id} name={data.name} />
                </Paper>
              </Grid.Col>
              <Grid.Col span={{ base: 12, lg: 6 }}>
                <Paper withBorder p="md">
                  <VersionHistory characterId={data.id} />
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
        backLabel="All characters"
        onBack={onBack}
        loading={character.isLoading}
        error={character.isError ? character.error : null}
        onRetry={() => void character.refetch()}
        errorTitle="Could not open the character"
        picture={picture !== null ? <img src={picture} alt="" /> : undefined}
        title={data?.name}
        badges={
          data && (
            <>
              {data.version !== null && (
                <Badge variant="light" title="The newest version of this character">
                  v{data.version}
                </Badge>
              )}
              <CharacterBadges character={data} full />
            </>
          )
        }
        subtitle={data ? characterSubtitle(data) : undefined}
        actions={
          data && (
            <>
              <Button
                variant="default"
                leftSection={<Icons.edit size={ICON_SIZE.button} />}
                onClick={() => onEdit(PROFILE_STEP)}
              >
                Edit profile
              </Button>
              <Button variant="default" onClick={() => onEdit(VOICE_STEP)}>
                Voice…
              </Button>
            </>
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
                      { characterId: data.id, body: { archived: !data.archived } },
                      {
                        onSuccess: () =>
                          notify.success(data.archived ? `${data.name} brought back.` : `${data.name} archived.`, {
                            undo: () => edit.mutate({ characterId: data.id, body: { archived: data.archived } }),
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
        banner={
          lookInProgress && (
            <Alert color="blue" p="xs" icon={<Icons.running size={ICON_SIZE.nav} />}>
              <Group gap="xs" justify="space-between">
                <Text size="sm">
                  {newest.status === "choosing"
                    ? "A new look is ready to choose from: use the candidate you like."
                    : "A new look is being made. It becomes the character's look when it is ready."}
                </Text>
                <Button size="compact-xs" variant="light" onClick={() => setTab("looks")}>
                  Open Looks and outfits
                </Button>
              </Group>
            </Alert>
          )
        }
        tabs={tabs}
        tabCodec={TAB_CODEC}
      />
      <DeleteDialog {...deletion} />
    </>
  );
}
