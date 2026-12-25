import { useEffect, useMemo } from "react";

import { useCharacterVersions, useLibraryCharacters } from "../../api/characterLab";
import {
  useCharacterLinks,
  useCreateLink,
  useLinkAll,
  useMapLink,
  useSetCharacterVersion,
  useUnlink,
} from "../../api/characterLinks";
import { useEnvironmentVersions, useLibraryEnvironments } from "../../api/environmentLab";
import {
  useCreateEnvironmentLink,
  useEnvironmentLinks,
  useLinkAllEnvironments,
  useMapEnvironmentLink,
  useSetEnvironmentVersion,
  useUnlinkEnvironment,
} from "../../api/environmentLinks";
import { useProjectCast, type CastMode } from "../../api/projectCast";

/** The two kinds of thing a project links to a library. */
export type LinkKind = "characters" | "environments";

/** A link, the same for both kinds: the library item, the version the project pins, what is newer. */
export type LinkInfo = {
  libraryId: number;
  name: string;
  archived: boolean;
  how: "created" | "mapped";
  pinnedVersion: number;
  newestVersion: number | null;
  newerAvailable: boolean;
};

/** One found character or place, with its link (or none). */
export type LinkRow = {
  id: string;
  name: string;
  description: string;
  link: LinkInfo | null;
  /** The library item it was linked to was deleted. */
  missing: { name: string } | null;
};

/** A link kept from an earlier list, whose id is not in the newest one. */
export type OrphanRow = { id: string; link: LinkInfo };

export type VersionOption = { value: string; label: string; disabled?: boolean };

type Words = {
  /** "character", "environment". */
  noun: string;
  /** "the Character Lab", "the Environment library". */
  library: string;
  /** The library page of an item. */
  libraryPath: (libraryId: number) => string;
};

export const LINK_WORDS: Record<LinkKind, Words> = {
  characters: {
    noun: "character",
    library: "the Character Lab",
    libraryPath: (id) => `/lab/characters?character=${id}`,
  },
  environments: {
    noun: "environment",
    library: "the Environment library",
    libraryPath: (id) => `/lab/environments?environment=${id}`,
  },
};

function linkInfo(link: {
  name: string;
  archived: boolean;
  how: "created" | "mapped";
  pinned_version: number;
  newest_version: number | null;
  newer_version_available: boolean;
}, libraryId: number): LinkInfo {
  return {
    libraryId,
    name: link.name,
    archived: link.archived,
    how: link.how,
    pinnedVersion: link.pinned_version,
    newestVersion: link.newest_version,
    newerAvailable: link.newer_version_available,
  };
}

/** Loads every page of a library list, one after the other (the pickers list the whole library). */
function useAllPages(list: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => Promise<unknown> }) {
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
}

type LibraryItem = { id: number; name: string; version: number | null; picture: string | null };

/** What the links of one kind need, the same for both kinds. */
export type LinkModel = {
  kind: LinkKind;
  query: {
    isLoading: boolean;
    isError: boolean;
    error: unknown;
    refetch: () => unknown;
    isRefetching: boolean;
    dataUpdatedAt: number;
  };
  discoveryVersion: number | null | undefined;
  rows: LinkRow[];
  orphans: OrphanRow[];
  /** The whole library, for "Use an existing …". */
  library: LibraryItem[];
  castModes: Map<number, CastMode>;
  linkAll: { run: () => void; pending: boolean };
  create: { run: (id: string) => Promise<unknown>; runQuiet: (id: string) => Promise<unknown>; pendingFor: string | null };
  map: { run: (id: string, libraryId: number) => void; pending: boolean };
  unlink: { run: (id: string) => Promise<unknown>; runQuiet: (id: string) => Promise<unknown>; pending: boolean };
  setVersion: { run: (id: string, version: number) => void; pending: boolean };
  /** True while any change is on its way: one change at a time. */
  busy: boolean;
};

export function useCharacterLinkModel(projectId: number): LinkModel {
  const query = useCharacterLinks(projectId);
  const list = useLibraryCharacters(false);
  useAllPages(list);
  const cast = useProjectCast(projectId);
  const linkAll = useLinkAll(projectId);
  const create = useCreateLink(projectId);
  const createQuiet = useCreateLink(projectId, { errorShownInline: true });
  const map = useMapLink(projectId);
  const unlink = useUnlink(projectId);
  const unlinkQuiet = useUnlink(projectId, { errorShownInline: true });
  const setVersion = useSetCharacterVersion(projectId);

  const rows = useMemo<LinkRow[]>(
    () =>
      (query.data?.entries ?? []).map((entry) => ({
        id: entry.id,
        name: entry.name,
        description: entry.description,
        link: entry.link ? linkInfo(entry.link, entry.link.character_id) : null,
        missing: entry.missing ? { name: entry.missing.name } : null,
      })),
    [query.data],
  );
  const orphans = useMemo<OrphanRow[]>(
    () => (query.data?.orphaned ?? []).map((link) => ({ id: link.discovery_id, link: linkInfo(link, link.character_id) })),
    [query.data],
  );
  const library = useMemo<LibraryItem[]>(
    () =>
      (list.data?.pages ?? []).flatMap((page) =>
        page.characters.map((item) => {
          const front = item.current_look?.references.find((reference) => reference.angle === "front");
          return { id: item.id, name: item.name, version: item.version, picture: front ? (front.cutout_url ?? front.url) : null };
        }),
      ),
    [list.data],
  );
  const castModes = useMemo(
    () => new Map<number, CastMode>((cast.data?.characters ?? []).map((member) => [member.library_id, member.mode])),
    [cast.data],
  );

  return {
    kind: "characters",
    query,
    discoveryVersion: query.data?.discovery_version,
    rows,
    orphans,
    library,
    castModes,
    linkAll: { run: () => linkAll.mutate(), pending: linkAll.isPending },
    create: {
      run: (id) => create.mutateAsync(id),
      runQuiet: (id) => createQuiet.mutateAsync(id),
      pendingFor: create.isPending ? (create.variables ?? null) : null,
    },
    map: { run: (id, libraryId) => map.mutate({ discoveryId: id, characterId: libraryId }), pending: map.isPending },
    unlink: { run: (id) => unlink.mutateAsync(id), runQuiet: (id) => unlinkQuiet.mutateAsync(id), pending: unlink.isPending },
    setVersion: { run: (id, version) => setVersion.mutate({ discoveryId: id, version }), pending: setVersion.isPending },
    busy: linkAll.isPending || create.isPending || map.isPending || unlink.isPending || setVersion.isPending,
  };
}

export function useEnvironmentLinkModel(projectId: number): LinkModel {
  const query = useEnvironmentLinks(projectId);
  const list = useLibraryEnvironments(false);
  useAllPages(list);
  const cast = useProjectCast(projectId);
  const linkAll = useLinkAllEnvironments(projectId);
  const create = useCreateEnvironmentLink(projectId);
  const createQuiet = useCreateEnvironmentLink(projectId, { errorShownInline: true });
  const map = useMapEnvironmentLink(projectId);
  const unlink = useUnlinkEnvironment(projectId);
  const unlinkQuiet = useUnlinkEnvironment(projectId, { errorShownInline: true });
  const setVersion = useSetEnvironmentVersion(projectId);

  const rows = useMemo<LinkRow[]>(
    () =>
      (query.data?.entries ?? []).map((entry) => ({
        id: entry.id,
        name: entry.name,
        description: entry.description,
        link: entry.link ? linkInfo(entry.link, entry.link.environment_id) : null,
        missing: entry.missing ? { name: entry.missing.name } : null,
      })),
    [query.data],
  );
  const orphans = useMemo<OrphanRow[]>(
    () => (query.data?.orphaned ?? []).map((link) => ({ id: link.discovery_id, link: linkInfo(link, link.environment_id) })),
    [query.data],
  );
  const library = useMemo<LibraryItem[]>(
    () =>
      (list.data?.pages ?? []).flatMap((page) =>
        page.environments.map((item) => ({ id: item.id, name: item.name, version: item.version, picture: item.image?.url ?? null })),
      ),
    [list.data],
  );
  const castModes = useMemo(
    () => new Map<number, CastMode>((cast.data?.environments ?? []).map((member) => [member.library_id, member.mode])),
    [cast.data],
  );

  return {
    kind: "environments",
    query,
    discoveryVersion: query.data?.discovery_version,
    rows,
    orphans,
    library,
    castModes,
    linkAll: { run: () => linkAll.mutate(), pending: linkAll.isPending },
    create: {
      run: (id) => create.mutateAsync(id),
      runQuiet: (id) => createQuiet.mutateAsync(id),
      pendingFor: create.isPending ? (create.variables ?? null) : null,
    },
    map: { run: (id, libraryId) => map.mutate({ discoveryId: id, environmentId: libraryId }), pending: map.isPending },
    unlink: { run: (id) => unlink.mutateAsync(id), runQuiet: (id) => unlinkQuiet.mutateAsync(id), pending: unlink.isPending },
    setVersion: { run: (id, version) => setVersion.mutate({ discoveryId: id, version }), pending: setVersion.isPending },
    busy: linkAll.isPending || create.isPending || map.isPending || unlink.isPending || setVersion.isPending,
  };
}

/** The versions of a character, for the version picker; loaded only once it is opened. */
export function useCharacterVersionOptions(libraryId: number | null): { options: VersionOption[]; loading: boolean } {
  const versions = useCharacterVersions(libraryId);
  return {
    loading: versions.isLoading,
    options: (versions.data ?? []).map((version) => {
      const changes = version.changes.filter((change) => change !== "created").join(", ");
      const who = version.source === "ai" ? "pipeline" : "edited in the lab";
      return { value: String(version.version), label: `v${version.version}: ${who}${changes ? ` (${changes})` : ""}` };
    }),
  };
}

/** The versions of a place, for the version picker. A version with no picture cannot be chosen. */
export function useEnvironmentVersionOptions(libraryId: number | null, pinned: number): { options: VersionOption[]; loading: boolean } {
  const versions = useEnvironmentVersions(libraryId);
  return {
    loading: versions.isLoading,
    options: (versions.data ?? []).map((version) => {
      const changes = version.changes.filter((change) => change !== "created").join(", ");
      const who = version.source === "ai" ? "pipeline" : "edited in the library";
      return {
        value: String(version.version),
        label: `v${version.version}: ${who}${changes ? ` (${changes})` : ""}${version.image === null ? ", no picture" : ""}`,
        disabled: version.image === null && version.version !== pinned,
      };
    }),
  };
}
