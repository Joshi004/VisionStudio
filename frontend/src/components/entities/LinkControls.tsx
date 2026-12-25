import { useState } from "react";
import { Anchor, Badge, Button, Group, Select, Text, Tooltip } from "@mantine/core";
import { Link } from "react-router";

import { CAST_MODE_LABELS } from "../../api/projectCast";
import { confirmAction, confirmThen } from "../../ui/confirmAction";
import { Icons, ICON_SIZE } from "../../ui/icons";
import { StatusBadge } from "../../ui/StatusBadge";
import {
  LINK_WORDS,
  useCharacterVersionOptions,
  useEnvironmentVersionOptions,
  type LinkInfo,
  type LinkKind,
  type LinkModel,
  type LinkRow,
} from "./linkModel";

/** What later work depends on a linked item, for the questions that make it out of date. */
const DEPENDS: Record<LinkKind, string> = {
  characters: "its definition, pictures, voice and the scenes and shots made from them",
  environments: "its definition, picture, views and states and the shots made from them",
};

/** Asks before the project moves to another version of a library item, then moves it. */
function confirmVersionChange(model: LinkModel, row: { id: string }, link: LinkInfo, version: number) {
  const words = LINK_WORDS[model.kind];
  confirmThen(
    {
      title: `Use version ${version} of ${link.name}?`,
      body: `The project moves from v${link.pinnedVersion} to v${version} of this ${words.noun}. Everything made from it (${DEPENDS[model.kind]}) will be out of date. Nothing is made again by itself.`,
      confirmLabel: `Use v${version}`,
    },
    () => model.setVersion.run(row.id, version),
  );
}

/** Asks before a link is removed, then removes it. */
async function confirmUnlink(model: LinkModel, row: { id: string }, link: LinkInfo): Promise<boolean> {
  const words = LINK_WORDS[model.kind];
  const ok = await confirmAction({
    title: `Unlink ${link.name}?`,
    body: `The project stops using this ${words.noun}; it stays in ${words.library}. Everything made from it (${DEPENDS[model.kind]}) will be out of date until it is linked again.`,
    confirmLabel: "Unlink",
    destructive: true,
  });
  if (ok) {
    await model.unlink.run(row.id).catch(() => undefined);
  }
  return ok;
}

type VersionPickerProps = {
  kind: LinkKind;
  libraryId: number;
  pinned: number;
  disabled: boolean;
  onChange: (version: number) => void;
};

/** The version the project pins; the list loads when it is opened, and a change asks first. */
function VersionPicker({ kind, libraryId, pinned, disabled, onChange }: VersionPickerProps) {
  const [opened, setOpened] = useState(false);
  return kind === "characters" ? (
    <CharacterVersions libraryId={opened ? libraryId : null} pinned={pinned} disabled={disabled} onOpen={() => setOpened(true)} onChange={onChange} />
  ) : (
    <EnvironmentVersions libraryId={opened ? libraryId : null} pinned={pinned} disabled={disabled} onOpen={() => setOpened(true)} onChange={onChange} />
  );
}

type VersionSelectProps = {
  libraryId: number | null;
  pinned: number;
  disabled: boolean;
  onOpen: () => void;
  onChange: (version: number) => void;
};

function CharacterVersions(props: VersionSelectProps) {
  const { options } = useCharacterVersionOptions(props.libraryId);
  return <VersionSelectBox {...props} options={options} />;
}

function EnvironmentVersions(props: VersionSelectProps) {
  const { options } = useEnvironmentVersionOptions(props.libraryId, props.pinned);
  return <VersionSelectBox {...props} options={options} />;
}

function VersionSelectBox({
  pinned,
  disabled,
  onOpen,
  onChange,
  options,
}: VersionSelectProps & { options: { value: string; label: string; disabled?: boolean }[] }) {
  return (
    <Select
      aria-label="The version this project uses"
      size="xs"
      w={220}
      allowDeselect={false}
      comboboxProps={{ withinPortal: true }}
      data={options.length > 0 ? options : [{ value: String(pinned), label: `v${pinned}` }]}
      value={String(pinned)}
      disabled={disabled}
      onDropdownOpen={onOpen}
      onChange={(value) => {
        if (value !== null && Number(value) !== pinned) {
          onChange(Number(value));
        }
      }}
    />
  );
}

/** The badges of a link: how it was made, from the cast, newer version, archived. */
export function LinkBadges({ model, link }: { model: LinkModel; link: LinkInfo }) {
  const words = LINK_WORDS[model.kind];
  const castMode = model.castModes.get(link.libraryId);
  return (
    <>
      <Badge variant="light" color="gray" style={{ textTransform: "none" }}>
        {link.how === "created" ? "Made for this project" : "From the library"}
      </Badge>
      {castMode !== undefined && link.how === "mapped" && (
        <Tooltip label="In the project's cast, so the pipeline reuses it without asking" withArrow>
          <Badge variant="light" color="teal" style={{ textTransform: "none" }}>
            Cast: {CAST_MODE_LABELS[castMode].toLowerCase()}
          </Badge>
        </Tooltip>
      )}
      {link.newerAvailable && (
        <StatusBadge
          status="warning"
          label={`v${link.newestVersion} available`}
          detail={`${words.library.replace(/^the /, "The ")} has a newer version. The project keeps the one it uses until you choose another.`}
        />
      )}
      {link.archived && (
        <Badge variant="light" color="orange" style={{ textTransform: "none" }}>
          Archived
        </Badge>
      )}
    </>
  );
}

type LinkControlsProps = {
  model: LinkModel;
  row: LinkRow;
  /** Show the library item's name as a link (the card); a row already shows it as its badge line. */
  withName?: boolean;
};

/**
 * The controls of one link. Linked: the version the project uses (a change asks first) and
 * **Unlink** (asks first). Not linked: **Create in the library** or **Use an existing …**.
 */
export function LinkControls({ model, row, withName = false }: LinkControlsProps) {
  const words = LINK_WORDS[model.kind];
  const link = row.link;
  if (link) {
    return (
      <Group gap="xs" wrap="wrap">
        {withName && (
          <Anchor component={Link} to={words.libraryPath(link.libraryId)} size="sm" fw={500}>
            {link.name}
          </Anchor>
        )}
        <VersionPicker
          kind={model.kind}
          libraryId={link.libraryId}
          pinned={link.pinnedVersion}
          disabled={model.busy}
          onChange={(version) => confirmVersionChange(model, row, link, version)}
        />
        <Button
          size="compact-sm"
          variant="subtle"
          color="gray"
          leftSection={<Icons.unlink size={ICON_SIZE.button} />}
          disabled={model.busy}
          onClick={() => void confirmUnlink(model, row, link)}
        >
          Unlink
        </Button>
      </Group>
    );
  }
  return <UnlinkedControls model={model} row={row} />;
}

function UnlinkedControls({ model, row }: { model: LinkModel; row: LinkRow }) {
  const words = LINK_WORDS[model.kind];
  const used = new Set<number>([
    ...model.rows.flatMap((entry) => (entry.link ? [entry.link.libraryId] : [])),
    ...model.orphans.map((orphan) => orphan.link.libraryId),
  ]);
  const options = model.library
    .filter((item) => !used.has(item.id))
    .map((item) => ({
      value: String(item.id),
      label: item.version === null ? `${item.name} (#${item.id})` : `${item.name} (#${item.id}, v${item.version})`,
    }));
  return (
    <Group gap="xs" wrap="wrap">
      <Button
        size="compact-sm"
        variant="default"
        leftSection={<Icons.add size={ICON_SIZE.button} />}
        loading={model.create.pendingFor === row.id}
        disabled={model.busy}
        onClick={() => void model.create.run(row.id).catch(() => undefined)}
      >
        {row.missing ? "Create again" : "Create in the library"}
      </Button>
      <Select
        aria-label={`Use an existing ${words.noun} for ${row.name}`}
        size="xs"
        w={230}
        searchable
        comboboxProps={{ withinPortal: true }}
        placeholder={options.length === 0 ? `No other ${words.noun}s in the library` : `Use an existing ${words.noun}`}
        nothingFoundMessage={`No such ${words.noun}`}
        data={options}
        value={null}
        disabled={model.busy || options.length === 0}
        onChange={(value) => {
          if (value !== null) {
            model.map.run(row.id, Number(value));
          }
        }}
      />
    </Group>
  );
}

/** A deleted library item, said once on its row. */
export function MissingNote({ model, row }: { model: LinkModel; row: LinkRow }) {
  if (!row.missing) {
    return null;
  }
  const words = LINK_WORDS[model.kind];
  return (
    <Text size="xs" c="red">
      {row.missing.name} was deleted from {words.library}. Create it again or pick another {words.noun}; the scenes and shots
      that used it will need regenerating.
    </Text>
  );
}
