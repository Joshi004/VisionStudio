import { alpha, type CSSVariablesResolver, type MantineTheme } from "@mantine/core";

import { ON_STAGE, STAGE, STAGE_NEUTRAL, surfaces } from "./colors";

type Scheme = keyof typeof surfaces;

function surfaceVariables(scheme: Scheme): Record<string, string> {
  const s = surfaces[scheme];
  return {
    "--app-canvas": s.canvas,
    "--app-surface": s.surface,
    "--app-raised": s.raised,
    "--app-hover": s.hover,
    "--app-border": s.border,
    "--app-border-strong": s.borderStrong,
    "--app-text": s.text,
    "--app-muted": s.muted,
    "--app-faint": s.faint,
  };
}

/** Text colours of the meaning palettes on a light surface: dark enough to read (4.5:1 or close). */
const LIGHT_TEXT_SHADES: Record<string, string> = {
  red: "var(--mantine-color-red-8)",
  orange: "var(--mantine-color-orange-9)",
  // Mantine's yellow is too light to read as text on white at any shade; this is its amber.
  yellow: "#946200",
  green: "var(--mantine-color-green-9)",
  teal: "var(--mantine-color-teal-9)",
  blue: "var(--mantine-color-blue-8)",
  cyan: "var(--mantine-color-cyan-9)",
  violet: "var(--mantine-color-violet-7)",
  grape: "var(--mantine-color-grape-8)",
  pink: "var(--mantine-color-pink-8)",
  indigo: "var(--mantine-color-indigo-7)",
  lime: "var(--mantine-color-lime-9)",
  iris: "var(--mantine-color-iris-7)",
  gray: "var(--mantine-color-gray-7)",
};

/**
 * The "light" and "subtle" variants (badges, light buttons, alerts). On light surfaces the text
 * is the readable shade above; on dark ones the fill is a translucent tint and the text shade 3,
 * so a red badge still reads red (Mantine's own dark default is a near-white text).
 */
function variantVariables(theme: MantineTheme, scheme: Scheme): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [color, shades] of Object.entries(theme.colors)) {
    if (color === "dark") {
      continue;
    }
    if (scheme === "light") {
      const text = LIGHT_TEXT_SHADES[color] ?? `var(--mantine-color-${color}-8)`;
      // A pale fill keeps badges and alerts calm; gray's palest shade is the canvas, so it
      // starts one shade darker.
      const fill = color === "gray" ? 1 : 0;
      result[`--mantine-color-${color}-text`] = text;
      result[`--mantine-color-${color}-light-color`] = text;
      result[`--mantine-color-${color}-light`] = `var(--mantine-color-${color}-${fill})`;
      result[`--mantine-color-${color}-light-hover`] = `var(--mantine-color-${color}-${fill + 1})`;
    } else {
      result[`--mantine-color-${color}-light`] = alpha(shades[6], 0.14);
      result[`--mantine-color-${color}-light-hover`] = alpha(shades[6], 0.22);
      result[`--mantine-color-${color}-light-color`] = `var(--mantine-color-${color}-3)`;
      result[`--mantine-color-${color}-text`] = `var(--mantine-color-${color}-4)`;
      // Outlines in shade 4 (gray 5), not Mantine's near-white shade 2.
      const outline = color === "gray" ? 5 : 4;
      result[`--mantine-color-${color}-outline`] = `var(--mantine-color-${color}-${outline})`;
      result[`--mantine-color-${color}-outline-hover`] = alpha(shades[outline], 0.08);
    }
  }
  return result;
}

/**
 * The --app-* tokens of §4.1 in both schemes, and the Mantine variables they replace, so that
 * every Mantine component draws with the same surfaces, borders and text.
 */
export const cssVariablesResolver: CSSVariablesResolver = (theme) => ({
  variables: {
    "--app-stage": STAGE,
    "--app-on-stage": ON_STAGE,
    "--app-stage-neutral": STAGE_NEUTRAL,
    "--app-motion-fast": "120ms",
    "--app-motion-expand": "180ms",
    "--app-motion-drawer": "220ms",
    "--app-ease-out": "cubic-bezier(0.2, 0, 0, 1)",
  },
  light: {
    "--app-focus-ring": "var(--mantine-color-iris-6)",
    ...surfaceVariables("light"),
    "--mantine-color-body": surfaces.light.surface,
    "--mantine-color-text": surfaces.light.text,
    "--mantine-color-default-hover": surfaces.light.hover,
    "--mantine-color-default-border": surfaces.light.borderStrong,
    "--mantine-color-dimmed": surfaces.light.muted,
    "--mantine-color-placeholder": surfaces.light.faint,
    ...variantVariables(theme, "light"),
  },
  dark: {
    "--app-focus-ring": "var(--mantine-color-iris-4)",
    ...surfaceVariables("dark"),
    "--mantine-color-body": surfaces.dark.surface,
    "--mantine-color-text": surfaces.dark.text,
    "--mantine-color-default": surfaces.dark.raised,
    "--mantine-color-default-hover": surfaces.dark.hover,
    "--mantine-color-default-border": surfaces.dark.borderStrong,
    "--mantine-color-dimmed": surfaces.dark.muted,
    "--mantine-color-placeholder": surfaces.dark.faint,
    "--mantine-color-anchor": "var(--mantine-color-iris-4)",
    "--mantine-color-error": "var(--mantine-color-red-5)",
    ...variantVariables(theme, "dark"),
  },
});
