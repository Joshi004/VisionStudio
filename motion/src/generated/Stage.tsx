import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { CSSProperties } from "react";

import { withAlpha } from "../templates/layout";
import type { Theme } from "../types";

// The stage (GRX-002 of Graphics_richness_implementation_phases.md): the moving background that
// the renderer draws under a generated component whose input has `stage: 1`. Every frame depends
// only on the frame number (GX-4): the drift is a function of the frame and the grain's seed is
// taken from it.

// The scale of the background at the last frame; the component itself is never scaled.
const PUSH_IN = 0.03;
// One drift cycle is at least this long, and always longer than the graphic.
const MIN_CYCLE_S = 20;
const CYCLE_PER_GRAPHIC = 1.5;
// The grain: its opacity, and how many frames one pattern is held.
const GRAIN_OPACITY = 0.05;
const GRAIN_HOLD_FRAMES = 2;
// How dark the corners get, on a dark and on a light background.
const VIGNETTE_DARK = 0.35;
const VIGNETTE_LIGHT = 0.12;

// A soft area of light. `x` and `y` are its centre as a share of the frame, `dx` and `dy` how far
// it drifts, `size` its radius as a share of the longer side, and `phase` where its cycle starts.
type Area = {
  colour: "accent" | "surface";
  alpha: number;
  size: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  phase: number;
};

const AREAS: Area[] = [
  { colour: "accent", alpha: 0.14, size: 0.55, x: 0.28, y: 0.3, dx: 0.08, dy: 0.06, phase: 0 },
  { colour: "surface", alpha: 0.6, size: 0.6, x: 0.75, y: 0.7, dx: 0.07, dy: 0.08, phase: 2.1 },
  { colour: "accent", alpha: 0.08, size: 0.45, x: 0.7, y: 0.22, dx: 0.06, dy: 0.05, phase: 4.2 },
];

// The `glow` style's stronger area of accent in the centre.
const GLOW_AREA: Area = {
  colour: "accent",
  alpha: 0.16,
  size: 0.6,
  x: 0.5,
  y: 0.5,
  dx: 0.02,
  dy: 0.02,
  phase: 1.3,
};

function isLight(hex: string): boolean {
  const red = parseInt(hex.slice(1, 3), 16);
  const green = parseInt(hex.slice(3, 5), 16);
  const blue = parseInt(hex.slice(5, 7), 16);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue > 128;
}

// The base of the background for the theme's style. The grid moves by `drift` pixels.
function baseStyle(theme: Theme, height: number, drift: number): CSSProperties {
  if (theme.background_style === "gradient") {
    return { background: `linear-gradient(to bottom, ${theme.background}, ${theme.surface})` };
  }
  if (theme.background_style === "grid") {
    const step = Math.round(0.08 * height);
    const line = Math.max(1, Math.round(height / 540));
    const rule = (direction: string) =>
      `linear-gradient(${direction}, ${theme.surface} ${line}px, transparent ${line}px)`;
    return {
      backgroundColor: theme.background,
      backgroundImage: `${rule("to bottom")}, ${rule("to right")}`,
      backgroundSize: `${step}px ${step}px`,
      backgroundPosition: `${drift}px ${drift}px`,
    };
  }
  return { background: theme.background };
}

function areaStyle(area: Area, theme: Theme, width: number, height: number, turn: number): CSSProperties {
  const radius = Math.round(area.size * Math.max(width, height));
  const angle = 2 * Math.PI * turn + area.phase;
  const x = Math.round((area.x + area.dx * Math.sin(angle)) * width);
  const y = Math.round((area.y + area.dy * Math.cos(angle)) * height);
  const colour = theme[area.colour];
  return {
    backgroundImage: `radial-gradient(circle ${radius}px at ${x}px ${y}px, ${withAlpha(colour, area.alpha)}, ${withAlpha(colour, 0)})`,
  };
}

export function Stage({
  theme,
  width,
  height,
  fps,
  frames,
}: {
  theme: Theme;
  width: number;
  height: number;
  fps: number;
  frames: number;
}) {
  const frame = useCurrentFrame();
  const cycle = Math.max(CYCLE_PER_GRAPHIC * frames, MIN_CYCLE_S * fps);
  const turn = frame / cycle;
  const scale = 1 + (PUSH_IN * frame) / Math.max(1, frames - 1);
  const drift = Math.round(turn * 0.08 * height);
  const areas = theme.background_style === "glow" ? [GLOW_AREA, ...AREAS] : AREAS;
  const vignette = isLight(theme.background) ? VIGNETTE_LIGHT : VIGNETTE_DARK;

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${scale})`, transformOrigin: "50% 50%" }}>
        <AbsoluteFill style={baseStyle(theme, height, drift)} />
        {areas.map((area, index) => (
          <AbsoluteFill key={index} style={areaStyle(area, theme, width, height, turn)} />
        ))}
      </AbsoluteFill>
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, opacity: GRAIN_OPACITY }}>
        <filter id="stage-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves={2}
            seed={Math.floor(frame / GRAIN_HOLD_FRAMES)}
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#stage-grain)" />
      </svg>
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(ellipse at 50% 50%, rgba(0, 0, 0, 0) 55%, rgba(0, 0, 0, ${vignette}) 100%)`,
        }}
      />
    </AbsoluteFill>
  );
}
