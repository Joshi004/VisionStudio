import {
  useCharacterVersions,
  useLibraryCharacter,
  type CharacterLook,
  type CharacterReference,
  type CharacterVersion,
} from "../../api/characterLab";
import { useEnvironmentVersions, useLibraryEnvironment, type EnvironmentVersion } from "../../api/environmentLab";
import type { Cost } from "../../ui/cost";
import type { EntityPicture } from "../../ui/EntityRow";
import type { EnvironmentView } from "../../api/environmentViews";
import type { LightboxItem } from "../../ui/media";
import { ANGLE_LABELS, ANGLES, referencePicture } from "../characterLab/characterLabView";

/** Making one angle again is one picture on the remote server. */
export const ANGLE_COST: Cost = { remoteJobs: 1, remoteUnit: "picture" };

/** The version of a library character that a project pins, or null while it loads. */
export function usePinnedCharacterVersion(
  characterId: number | null,
  version: number | null,
): { version: CharacterVersion | null; isLoading: boolean } {
  const versions = useCharacterVersions(characterId);
  const found = version === null ? null : (versions.data?.find((item) => item.version === version) ?? null);
  return { version: found, isLoading: versions.isLoading };
}

/** The version of a library environment that a project pins, or null while it loads. */
export function usePinnedEnvironmentVersion(
  environmentId: number | null,
  version: number | null,
): { version: EnvironmentVersion | null; isLoading: boolean } {
  const versions = useEnvironmentVersions(environmentId);
  const found = version === null ? null : (versions.data?.find((item) => item.version === version) ?? null);
  return { version: found, isLoading: versions.isLoading };
}

/** The angles in their order, each with the picture to show (the cut-out when there is one). */
export function angleGallery(references: readonly CharacterReference[], name: string): LightboxItem[] {
  const byAngle = new Map(references.map((reference) => [reference.angle, reference]));
  return ANGLES.flatMap((angle) => {
    const reference = byAngle.get(angle);
    const src = reference ? referencePicture(reference) : null;
    return src ? [{ src, alt: `${name}, ${ANGLE_LABELS[angle].toLowerCase()}`, title: `${name} · ${ANGLE_LABELS[angle]}` }] : [];
  });
}

/**
 * The pictures of a character to show: a look being made shows its own pictures as they come in;
 * otherwise the pinned version's angles.
 */
export function shownReferences(
  look: CharacterLook | null | undefined,
  version: CharacterVersion | null,
): CharacterReference[] {
  if (look && look.status !== "ready" && look.references.length > 0) {
    return look.references;
  }
  if (version && version.references.length > 0) {
    return version.references;
  }
  return look?.references ?? [];
}

/** The front picture of a character for a row, with every angle in its Lightbox. */
export function frontOf(references: readonly CharacterReference[], name: string): EntityPicture | null {
  const gallery = angleGallery(references, name);
  if (gallery.length === 0) {
    return null;
  }
  return { src: gallery[0].src, alt: gallery[0].alt ?? name, gallery, galleryIndex: 0 };
}

/** The picture of a character for a row: the pinned version's front, with its angles. */
export function useCharacterPicture(
  characterId: number | null,
  pinnedVersion: number | null,
  name: string,
  look?: CharacterLook | null,
): EntityPicture | null {
  const pinned = usePinnedCharacterVersion(characterId, pinnedVersion);
  return frontOf(shownReferences(look, pinned.version), name);
}

/** The picture of a library character (a cast member): its current look, else its newest version's. */
export function useLibraryCharacterPicture(characterId: number | null): EntityPicture | null {
  const character = useLibraryCharacter(characterId);
  const latest = usePinnedCharacterVersion(characterId, character.data?.version ?? null);
  const name = character.data?.name ?? "";
  const look = character.data?.current_look ?? null;
  const references = look && look.references.length > 0 ? look.references : (latest.version?.references ?? []);
  return frontOf(references, name);
}

/** The reference picture of a library environment (a cast member). */
export function useLibraryEnvironmentPicture(environmentId: number | null): EntityPicture | null {
  const environment = useLibraryEnvironment(environmentId);
  const image = environment.data?.image ?? null;
  if (image === null || !environment.data) {
    return null;
  }
  return { src: image.url, alt: `${environment.data.name}, reference picture` };
}

/** The picture of a story character or place by its link: the pinned version's front or reference picture. */
export function useLinkedPicture(
  kind: "characters" | "environments",
  libraryId: number | null,
  pinnedVersion: number | null,
  name: string,
): EntityPicture | null {
  const character = useCharacterPicture(kind === "characters" ? libraryId : null, pinnedVersion, name);
  const environment = usePinnedEnvironmentVersion(kind === "environments" ? libraryId : null, pinnedVersion);
  if (kind === "characters") {
    return character;
  }
  const image = environment.version?.image ?? null;
  return image ? { src: image.url, alt: `${name}, reference picture` } : null;
}

/** The Lightbox's pictures: every drawn view of a place, and the reference picture first. */
export function viewGallery(placeName: string, views: readonly EnvironmentView[], master?: { url: string } | null): LightboxItem[] {
  const items: LightboxItem[] = [];
  if (master) {
    items.push({ src: master.url, alt: `${placeName}, reference picture`, title: `${placeName} · reference picture` });
  }
  for (const view of views) {
    if (view.image) {
      items.push({
        src: view.image.url,
        alt: `${placeName}, ${view.name}`,
        title: `${placeName} · ${view.name}`,
        caption: view.description,
      });
    }
  }
  return items;
}
