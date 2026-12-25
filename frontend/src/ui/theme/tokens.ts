/**
 * The theme's colour tokens as CSS variables, for the few places that need a colour in a style
 * (computed geometry, canvas drawing). Each one follows the colour scheme, except the stage.
 * Use theme props (c="dimmed", bg=...) first; use these when a prop cannot express it.
 */
export const tokens = {
  /** Page background behind cards. */
  canvas: "var(--app-canvas)",
  /** Cards, panels, the rail. */
  surface: "var(--app-surface)",
  /** Menus, popovers, drawers, modals. */
  raised: "var(--app-raised)",
  /** Row hover, table header, a quiet fill (placeholders, tracks, wells). */
  hover: "var(--app-hover)",
  border: "var(--app-border)",
  borderStrong: "var(--app-border-strong)",
  text: "var(--app-text)",
  muted: "var(--app-muted)",
  faint: "var(--app-faint)",
  /** Behind every picture and video, dark in both themes. */
  stage: "var(--app-stage)",
  /** Text and lines drawn on the stage. */
  onStage: "var(--app-on-stage)",
  /** A mid-gray stage for graphics with transparency, so light and dark marks both show. */
  stageNeutral: "var(--app-stage-neutral)",
  /** The brand colour, for selection marks and focus. */
  brand: "var(--mantine-primary-color-filled)",
} as const;

/** A colour at a given opacity (0 to 100), for tints and overlays: `tint(tokens.onStage, 30)`. */
export function tint(color: string, percent: number): string {
  return `color-mix(in srgb, ${color} ${percent}%, transparent)`;
}

export type TokenName = keyof typeof tokens;
