import { useMemo } from "react";

import { useCharacterDefinitions, type DefinitionEntry } from "../../api/characterDefinitions";
import { useCharacterImages, type ImageEntry } from "../../api/characterImages";
import { useCharacterRelations, type Relation } from "../../api/characterRelations";
import {
  useEnvironmentDefinitions,
  type EnvironmentDefinitionEntry,
} from "../../api/environmentDefinitions";
import { useEnvironmentViews, type EnvironmentViewsEntry } from "../../api/environmentViews";
import { isJobActive } from "../../api/polling";
import { useLookStateImages, type LookStateImageItem } from "../../api/lookStateImages";
import { useCharacterVoices, type VoiceEntry } from "../../api/storyVoices";
import type { components } from "../../api/schema";
import type { StatusKey } from "../../ui/status";
import type { LinkModel, LinkRow } from "./linkModel";

type DiscoveryJob = components["schemas"]["DiscoveryJobOut"];

/** One part of a character or place (its link, definition, pictures…) and where it stands. */
export type Aspect = { label: string; status: StatusKey; detail: string };

/** How one character relates to another, read from its own side. */
export type CharacterRelation = { kind: Relation["kind"]; other: string; otherName: string; mine: boolean };

export type CharacterCardData = {
  id: string;
  name: string;
  description: string;
  link: LinkRow | null;
  definition: DefinitionEntry | null;
  images: ImageEntry | null;
  voice: VoiceEntry | null;
  /** The new looks the resolution made for this character. */
  looks: LookStateImageItem[];
  relations: CharacterRelation[];
  characterId: number | null;
  pinnedVersion: number | null;
  aspects: Aspect[];
  status: StatusKey;
  statusDetail: string;
};

export type EnvironmentCardData = {
  id: string;
  name: string;
  description: string;
  link: LinkRow | null;
  definition: EnvironmentDefinitionEntry | null;
  views: EnvironmentViewsEntry | null;
  /** The new states (and views in a state) the resolution made for this place. */
  states: LookStateImageItem[];
  environmentId: number | null;
  pinnedVersion: number | null;
  aspects: Aspect[];
  status: StatusKey;
  statusDetail: string;
};

/** The worst of a few statuses, for one summary per character or place. */
const ORDER: StatusKey[] = ["failed", "problem", "running", "queued", "needs_you", "out_of_date", "waiting", "not_started", "ready", "done"];

function worst(aspects: readonly Aspect[]): Aspect | null {
  let found: Aspect | null = null;
  for (const aspect of aspects) {
    if (found === null || ORDER.indexOf(aspect.status) < ORDER.indexOf(found.status)) {
      found = aspect;
    }
  }
  return found;
}

function summary(aspects: readonly Aspect[]): { status: StatusKey; statusDetail: string } {
  const bad = worst(aspects);
  if (bad === null || bad.status === "done") {
    return { status: "done", statusDetail: aspects.map((aspect) => aspect.label).join(", ") + ": done" };
  }
  return { status: bad.status, statusDetail: `${bad.label}: ${bad.detail}` };
}

function linkAspect(row: LinkRow | null): Aspect {
  if (row?.missing) {
    return { label: "Link", status: "problem", detail: `${row.missing.name} was deleted from the library` };
  }
  if (!row?.link) {
    return { label: "Link", status: "waiting", detail: "not linked to the library yet" };
  }
  return { label: "Link", status: "done", detail: `${row.link.name}, v${row.link.pinnedVersion}` };
}

/** Where a definition stands, as an aspect of the card. */
export function definitionAspect(entry: { status: string; job: DiscoveryJob | null } | null): Aspect {
  if (entry === null) {
    return { label: "Definition", status: "waiting", detail: "not found yet" };
  }
  if (isJobActive(entry.job)) {
    return { label: "Definition", status: "running", detail: "being written" };
  }
  if (entry.job?.status === "failed") {
    return { label: "Definition", status: "failed", detail: "the last try failed" };
  }
  switch (entry.status) {
    case "defined":
      return { label: "Definition", status: "done", detail: "written" };
    case "out_of_date":
      return { label: "Definition", status: "out_of_date", detail: "out of date" };
    case "unlinked":
      return { label: "Definition", status: "waiting", detail: "link it first" };
    default:
      return { label: "Definition", status: "not_started", detail: "not written yet" };
  }
}

/** Where a set of pictures, a voice or a look stands, as an aspect of the card. */
export function madeAspect(label: string, status: string | undefined, nouns: { none: string; running: string }): Aspect | null {
  switch (status) {
    case undefined:
    case "unavailable":
      return { label, status: "waiting", detail: "waits for the definition" };
    case "none":
      return { label, status: "not_started", detail: nouns.none };
    case "in_progress":
      return { label, status: "running", detail: nouns.running };
    case "failed":
      return { label, status: "failed", detail: "the last try failed" };
    case "out_of_date":
      return { label, status: "out_of_date", detail: "out of date" };
    case "ready":
      return { label, status: "done", detail: "ready" };
    default:
      return null;
  }
}

type Loading = {
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
  isRefetching: boolean;
  dataUpdatedAt: number;
};

/** The characters of a project, each with everything the project made for it, in the list's order. */
export function useCharacterCards(projectId: number, links: LinkModel, withVoices: boolean): Loading & { cards: CharacterCardData[] } {
  const definitions = useCharacterDefinitions(projectId);
  const images = useCharacterImages(projectId);
  const voices = useCharacterVoices(projectId);
  const relations = useCharacterRelations(projectId);
  const lookStates = useLookStateImages(projectId);

  const cards = useMemo<CharacterCardData[]>(() => {
    const ids: string[] = [];
    const seen = new Set<string>();
    const add = (id: string) => {
      if (!seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
    };
    links.rows.forEach((row) => add(row.id));
    (definitions.data?.entries ?? []).forEach((entry) => add(entry.id));
    (images.data?.entries ?? []).forEach((entry) => add(entry.id));

    const names = new Map<string, string>();
    for (const item of relations.data?.characters ?? []) {
      names.set(item.id, item.name);
    }

    return ids.map((id) => {
      const link = links.rows.find((row) => row.id === id) ?? null;
      const definition = definitions.data?.entries.find((entry) => entry.id === id) ?? null;
      const image = images.data?.entries.find((entry) => entry.id === id) ?? null;
      const voice = voices.data?.entries.find((entry) => entry.id === id) ?? null;
      const name = link?.name ?? definition?.name ?? image?.name ?? id;
      const looks = (lookStates.data?.items ?? []).filter((item) => item.kind === "look" && item.subject_id === id);
      const mine: CharacterRelation[] = (relations.data?.relations ?? []).flatMap((relation): CharacterRelation[] => {
        if (relation.character === id) {
          return [{ kind: relation.kind, other: relation.of, otherName: names.get(relation.of) ?? relation.of, mine: true }];
        }
        if (relation.of === id) {
          return [{ kind: relation.kind, other: relation.character, otherName: names.get(relation.character) ?? relation.character, mine: false }];
        }
        return [];
      });
      const aspects: Aspect[] = [linkAspect(link), definitionAspect(definition)];
      const pictures = madeAspect("Pictures", image?.status, { none: "not drawn yet", running: "being drawn" });
      if (pictures) aspects.push(pictures);
      if (withVoices) {
        const spoken = madeAspect("Voice", voice?.status, { none: "not made yet", running: "being made" });
        if (spoken) aspects.push(spoken);
      }
      return {
        id,
        name,
        description: link?.description ?? definition?.description ?? image?.description ?? "",
        link,
        definition,
        images: image,
        voice,
        looks,
        relations: mine,
        characterId: link?.link?.libraryId ?? definition?.character_id ?? image?.character_id ?? null,
        pinnedVersion: link?.link?.pinnedVersion ?? image?.pinned_version ?? definition?.pinned_version ?? null,
        aspects,
        ...summary(aspects),
      };
    });
  }, [links.rows, definitions.data, images.data, voices.data, relations.data, lookStates.data, withVoices]);

  const queries = [links.query, definitions, images];
  return {
    cards,
    isLoading: queries.some((query) => query.isLoading),
    isError: queries.some((query) => query.isError),
    error: queries.find((query) => query.isError)?.error ?? null,
    refetch: () => queries.forEach((query) => void query.refetch()),
    isRefetching: queries.some((query) => query.isRefetching),
    dataUpdatedAt: Math.max(...queries.map((query) => query.dataUpdatedAt)),
  };
}

/** The places of a project, each with everything the project made for it, in the list's order. */
export function useEnvironmentCards(projectId: number, links: LinkModel): Loading & { cards: EnvironmentCardData[] } {
  const definitions = useEnvironmentDefinitions(projectId);
  const views = useEnvironmentViews(projectId);
  const lookStates = useLookStateImages(projectId);

  const cards = useMemo<EnvironmentCardData[]>(() => {
    const ids: string[] = [];
    const seen = new Set<string>();
    const add = (id: string) => {
      if (!seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
    };
    links.rows.forEach((row) => add(row.id));
    (definitions.data?.entries ?? []).forEach((entry) => add(entry.id));

    return ids.map((id) => {
      const link = links.rows.find((row) => row.id === id) ?? null;
      const definition = definitions.data?.entries.find((entry) => entry.id === id) ?? null;
      const plan = views.data?.entries.find((entry) => entry.id === id) ?? null;
      const states = (lookStates.data?.items ?? []).filter((item) => item.kind !== "look" && item.subject_id === id);
      const aspects: Aspect[] = [linkAspect(link), definitionAspect(definition)];
      const picture = madeAspect("Picture", definition?.picture.status, { none: "not drawn yet", running: "being drawn" });
      if (picture) aspects.push(picture);
      if (plan) {
        const viewsStatus: Aspect =
          plan.status === "not_planned"
            ? { label: "Views", status: "not_started", detail: "not planned yet" }
            : plan.status === "out_of_date"
              ? { label: "Views", status: "out_of_date", detail: "the plan is out of date" }
              : (madeAspect("Views", plan.pictures_status, { none: "not drawn yet", running: "being drawn" }) ?? {
                  label: "Views",
                  status: "done",
                  detail: "ready",
                });
        aspects.push(viewsStatus);
      }
      return {
        id,
        name: link?.name ?? definition?.name ?? plan?.name ?? id,
        description: link?.description ?? definition?.description ?? "",
        link,
        definition,
        views: plan,
        states,
        environmentId: link?.link?.libraryId ?? definition?.environment_id ?? null,
        pinnedVersion: link?.link?.pinnedVersion ?? definition?.pinned_version ?? null,
        aspects,
        ...summary(aspects),
      };
    });
  }, [links.rows, definitions.data, views.data, lookStates.data]);

  const queries = [links.query, definitions];
  return {
    cards,
    isLoading: queries.some((query) => query.isLoading),
    isError: queries.some((query) => query.isError),
    error: queries.find((query) => query.isError)?.error ?? null,
    refetch: () => queries.forEach((query) => void query.refetch()),
    isRefetching: queries.some((query) => query.isRefetching),
    dataUpdatedAt: Math.max(...queries.map((query) => query.dataUpdatedAt)),
  };
}
