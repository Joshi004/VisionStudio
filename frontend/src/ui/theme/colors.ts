import type { MantineColorsTuple } from "@mantine/core";

/*
 * The colour ramps of the theme (UI/UX revamp §4.1). This folder is the only place in the app
 * where colour values are written; everything else uses theme colours or the tokens of tokens.ts.
 */

/** The brand colour. Shade 6 is the light theme's primary, shade 5 the dark theme's. */
export const iris: MantineColorsTuple = [
  "#EEF0FF",
  "#E0E3FF",
  "#C5C9FD",
  "#A7ACF7",
  "#8C90EE",
  "#7477E4",
  "#5B5BD6",
  "#4C4ABF",
  "#3F3D9E",
  "#33317D",
];

/**
 * Cool neutrals for the light theme. The shades sit where Mantine reads them:
 * 0 canvas, 1 hover, 3 card borders, 4 input borders, 5 faint text, 6 muted text, 9 text.
 */
export const gray: MantineColorsTuple = [
  "#F6F7F9",
  "#F1F3F5",
  "#E9ECF0",
  "#E3E6EB",
  "#CDD2D9",
  "#8A919C",
  "#5E6571",
  "#464C56",
  "#2E323A",
  "#15171C",
];

/**
 * The dark theme's neutrals, in the places Mantine reads them:
 * 0 text, 2 muted (dimmed), 3 faint (placeholder), 4 borders, 5 hover, 6 raised (cards, inputs,
 * popovers), 7 surface (the body colour), 8 an inset, 9 canvas.
 */
export const dark: MantineColorsTuple = [
  "#E7E9ED",
  "#C5C9D0",
  "#A0A6B0",
  "#6F7682",
  "#2B2F36",
  "#24272D",
  "#1E2025",
  "#17191D",
  "#131518",
  "#101114",
];

/** Surfaces and text, per scheme. They become the --app-* CSS variables (cssVariables.ts). */
export const surfaces = {
  light: {
    canvas: "#F6F7F9",
    surface: "#FFFFFF",
    raised: "#FFFFFF",
    hover: "#F1F3F5",
    border: "#E3E6EB",
    borderStrong: "#CDD2D9",
    text: "#15171C",
    muted: "#5E6571",
    faint: "#8A919C",
  },
  dark: {
    canvas: "#101114",
    surface: "#17191D",
    raised: "#1E2025",
    hover: "#24272D",
    border: "#2B2F36",
    borderStrong: "#3A3F48",
    text: "#E7E9ED",
    muted: "#A0A6B0",
    faint: "#6F7682",
  },
} as const;

/** Behind every picture and video, in both themes (D-4). */
export const STAGE = "#0B0C0E";
/** A mid-gray stage for graphics with transparency (callouts), the same in both themes. */
export const STAGE_NEUTRAL = "#808080";
/** Text and lines drawn on the stage. */
export const ON_STAGE = "#E7E9ED";
