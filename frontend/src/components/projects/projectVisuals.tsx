import { Group } from "@mantine/core";

import { ShapeFrame } from "../../ui/forms";
import { ICON_SIZE, Icons } from "../../ui/icons";
import type { Orientation } from "./orientations";
import type { ProjectKind } from "./projectKinds";
import { ORIENTATION_DETAILS } from "./projectWords";
import type { SpeechMode } from "./speechModes";

/** The pictures on a project's choice cards (UX-012, §4.6). */

/** A frame in the video's shape. */
export function OrientationShape({ orientation, size = 40 }: { orientation: Orientation; size?: number }) {
  return <ShapeFrame ratio={ORIENTATION_DETAILS[orientation].ratio} size={size} />;
}

/** The icon of a kind: a story, an explainer. */
export function KindIcon({ kind, size = ICON_SIZE.header }: { kind: ProjectKind; size?: number }) {
  const Icon = kind === "story" ? Icons.storyKind : Icons.explainerKind;
  return <Icon size={size} />;
}

/** Who speaks, as two icons: the narrator and the characters; the one that is silent is faint. */
export function SpeechVisual({ mode }: { mode: SpeechMode }) {
  const narrator = mode !== "no_narration";
  const characters = mode !== "no_dialogue";
  return (
    <Group gap={4} wrap="nowrap">
      <Icons.speech size={20} style={{ opacity: narrator ? 1 : 0.25 }} />
      <Icons.characters size={20} style={{ opacity: characters ? 1 : 0.25 }} />
    </Group>
  );
}
