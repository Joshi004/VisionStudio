import { useRef } from "react";
import type { ReactNode } from "react";
import { Button, Stack, Text } from "@mantine/core";

import { panelHelp } from "../../help";
import { confirmAction } from "../../ui/confirmAction";
import { EntityList, EntityRow, type EntityPicture } from "../../ui/EntityRow";
import { ErrorState } from "../../ui/ErrorState";
import { Icons } from "../../ui/icons";
import { BulkActionBar, countOf, runBulk, SelectAllHeader } from "../../ui/selection";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader, StepToolbar } from "../../ui/step";
import { CharacterCard } from "../entities/CharacterCard";
import { EnvironmentCard } from "../entities/EnvironmentCard";
import { useEntityOpener } from "../entities/entityOpener";
import { LinkBadges, LinkControls, MissingNote } from "../entities/LinkControls";
import {
  LINK_WORDS,
  useCharacterLinkModel,
  useEnvironmentLinkModel,
  type LinkKind,
  type LinkModel,
  type LinkRow,
} from "../entities/linkModel";
import { useCharacterPicture, usePinnedEnvironmentVersion } from "../entities/pictures";
import { byId, useEntityList } from "../entities/useEntityList";

type LinksPanelProps<K extends LinkKind> = {
  kind: K;
  projectId: number;
};

const TEXTS: Record<LinkKind, { title: string; plural: string; blocked: string; help: "character_links" | "environment_links" }> = {
  characters: {
    title: "Character links",
    plural: "characters",
    blocked: "Find the characters first, then link them to the Character Lab.",
    help: "character_links",
  },
  environments: {
    title: "Environment links",
    plural: "environments",
    blocked: "Find the environments first, then link them to the Environment library.",
    help: "environment_links",
  },
};

/** The picture of a linked character: the front of the version the project uses. */
function CharacterLinkPicture({ row, children }: { row: LinkRow; children: (picture: EntityPicture | null) => ReactNode }) {
  const picture = useCharacterPicture(row.link?.libraryId ?? null, row.link?.pinnedVersion ?? null, row.link?.name ?? row.name);
  return <>{children(picture)}</>;
}

/** The picture of a linked place: the reference picture of the version the project uses. */
function EnvironmentLinkPicture({ row, children }: { row: LinkRow; children: (picture: EntityPicture | null) => ReactNode }) {
  const pinned = usePinnedEnvironmentVersion(row.link?.libraryId ?? null, row.link?.pinnedVersion ?? null);
  const image = pinned.version?.image ?? null;
  const name = row.link?.name ?? row.name;
  return <>{children(image ? { src: image.url, alt: `${name}, reference picture` } : null)}</>;
}

type RowViewProps = {
  model: LinkModel;
  row: LinkRow;
  projectId: number;
  list?: ReturnType<typeof useEntityList<LinkRow>>;
  opener: ReturnType<typeof useEntityOpener>;
  /** False for a link kept from an earlier list: it has no card. */
  openable?: boolean;
};

function LinkRowView({ model, row, projectId, list, opener, openable = true }: RowViewProps) {
  const Picture = model.kind === "characters" ? CharacterLinkPicture : EnvironmentLinkPicture;
  const link = row.link;
  return (
    <Picture row={row}>
      {(picture) => (
        <EntityRow
          title={row.name}
          subtitle={row.id}
          shape={model.kind === "characters" ? "portrait" : "landscape"}
          picture={picture}
          placeholderIcon={model.kind === "characters" ? Icons.characters : Icons.environments}
          status={link ? "done" : row.missing ? "problem" : "waiting"}
          statusLabel={link ? "Linked" : row.missing ? "Deleted from the library" : "Not linked"}
          version={link?.pinnedVersion ?? null}
          badges={link && <LinkBadges model={model} link={link} />}
          description={row.description}
          selection={list ? { selection: list.selection, itemKey: row.id, label: row.name } : undefined}
          onOpen={openable ? () => opener.open(row.id, "overview") : undefined}
          active={opener.isActive(row.id)}
          focused={list?.keyboard.focusedKey === row.id}
        >
          <Stack gap={6}>
            <MissingNote model={model} row={row} />
            <LinkControls model={model} row={row} withName />
            {opener.inline === row.id &&
              (model.kind === "characters" ? (
                <CharacterCard projectId={projectId} id={row.id} tab="overview" />
              ) : (
                <EnvironmentCard projectId={projectId} id={row.id} tab="overview" />
              ))}
          </Stack>
        </EntityRow>
      )}
    </Picture>
  );
}

/**
 * The links of one kind (UX-025: one panel for characters and environments instead of two
 * copies). Each character or place found in the story is backed by a library item and pinned to
 * one of its versions. An entry is **created** in the library from the story (name and one-line
 * description) or **mapped** to an item that exists, so it can be reused across projects. A pin
 * never moves because of a library edit: a newer version is only shown, and the version picker
 * moves it after asking, because what was made from it goes out of date. **Unlink** asks too.
 */
export function LinksPanel<K extends LinkKind>({ kind, projectId }: LinksPanelProps<K>) {
  const useModel = kind === "characters" ? useCharacterLinkModel : useEnvironmentLinkModel;
  const model = useModel(projectId);
  const texts = TEXTS[kind];
  const words = LINK_WORDS[kind];
  const opener = useEntityOpener(kind === "characters" ? "character" : "environment");
  // Two lists share the links step, so the list keys stay off here.
  const listRef = useRef<HTMLDivElement>(null);
  const list = useEntityList(listRef, model.rows, byId, (key) => opener.open(key, "overview"), false);
  const { query } = model;

  const linked = model.rows.filter((row) => row.link !== null).length;
  const linkable = model.rows.filter((row) => row.link === null && !row.missing).length;
  const toCreate = list.selected.filter((row) => row.link === null);
  const toUnlink = list.selected.filter((row) => row.link !== null);

  async function createMany() {
    const rows = toCreate;
    const ok = await confirmAction({
      title: `Create ${countOf(rows.length, [words.noun, `${words.noun}s`])} in the library?`,
      body: `Each becomes a new ${words.noun} of ${words.library}, made from its name and one-line description, and the project uses its first version. Nothing is generated.`,
      confirmLabel: `Create ${rows.length}`,
    });
    if (!ok) {
      return;
    }
    await runBulk({
      verb: { label: "Create", doing: "Creating", done: "created" },
      noun: [words.noun, `${words.noun}s`],
      items: rows,
      keyOf: byId,
      labelOf: (row) => row.name,
      run: (row) => model.create.runQuiet(row.id),
      concurrency: 1,
    });
  }

  async function unlinkMany() {
    const rows = toUnlink;
    const ok = await confirmAction({
      title: `Unlink ${countOf(rows.length, [words.noun, `${words.noun}s`])}?`,
      body: `The project stops using them; they stay in ${words.library}. Everything made from them will be out of date until they are linked again.`,
      confirmLabel: `Unlink ${rows.length}`,
      destructive: true,
    });
    if (!ok) {
      return;
    }
    await runBulk({
      verb: { label: "Unlink", doing: "Unlinking", done: "unlinked" },
      noun: [words.noun, `${words.noun}s`],
      items: rows,
      keyOf: byId,
      labelOf: (row) => row.name,
      run: (row) => model.unlink.runQuiet(row.id),
      concurrency: 1,
    });
  }

  return (
    <Stack gap="sm">
      <PanelHeader
        title={texts.title}
        help={panelHelp(texts.help)}
        updatedAt={query.dataUpdatedAt}
        blocked={model.discoveryVersion === null ? texts.blocked : null}
        primary={
          <Button
            leftSection={<Icons.link size={16} />}
            onClick={model.linkAll.run}
            loading={model.linkAll.pending}
            disabled={query.isLoading || query.isError || model.busy || linkable === 0}
          >
            Link all{linkable > 0 ? ` (${linkable})` : ""}
          </Button>
        }
      />
      {query.isLoading && <SkeletonRows count={3} withLeading />}
      {query.isError && (
        <ErrorState size="sm" title="Could not load the links" error={query.error} onRetry={() => void query.refetch()} retrying={query.isRefetching} />
      )}
      {model.rows.length > 0 && (
        <StepToolbar select={model.rows.length > 1 ? <SelectAllHeader selection={list.selection} noun={texts.plural} /> : undefined}>
          <Text size="sm" c="dimmed">
            {linked} of {model.rows.length} linked, from version {model.discoveryVersion} of the list
          </Text>
        </StepToolbar>
      )}
      {model.rows.length > 0 && (
        <EntityList ref={listRef} aria-label={texts.title}>
          {model.rows.map((row) => (
            <LinkRowView key={row.id} model={model} row={row} projectId={projectId} list={list} opener={opener} />
          ))}
        </EntityList>
      )}
      {model.orphans.length > 0 && (
        <Stack gap={6}>
          <Text size="sm" fw={600}>
            Linked earlier, not in the newest list
          </Text>
          <Text size="sm" c="dimmed">
            The {texts.plural} were found again with different ids. These links are kept, and apply again if a later run brings the id back.
          </Text>
          <EntityList aria-label="Linked earlier">
            {model.orphans.map((orphan) => (
              <LinkRowView
                key={orphan.id}
                model={model}
                row={{ id: orphan.id, name: orphan.link.name, description: "", link: orphan.link, missing: null }}
                projectId={projectId}
                opener={opener}
                openable={false}
              />
            ))}
          </EntityList>
        </Stack>
      )}
      <BulkActionBar
        selection={list.selection}
        actions={[
          {
            id: "create",
            label: "Create in the library",
            icon: Icons.add,
            applies: toCreate.length,
            skipReason: "are linked already",
            noneReason: `All the selected ${texts.plural} are linked already.`,
            onRun: () => void createMany(),
          },
          {
            id: "unlink",
            label: "Unlink…",
            icon: Icons.unlink,
            applies: toUnlink.length,
            skipReason: "are not linked",
            noneReason: `None of the selected ${texts.plural} is linked.`,
            destructive: true,
            inMenu: true,
            onRun: () => void unlinkMany(),
          },
        ]}
      />
    </Stack>
  );
}
