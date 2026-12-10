import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentType } from "react";
import { continueRender, delayRender, useCurrentFrame } from "remotion";

import { useFontsReady } from "../fonts";
import type { GraphicInput } from "../types";
import { TEXT_MARKER, TRACE_MARKER } from "./marker";
import { allowedRequire } from "./modules";
import { graphicProps } from "./props";
import type { GraphicProps } from "./props";
import { Stage } from "./Stage";
import { traceFrame } from "./trace";

const TEXT_MAX_CHARS = 4000;
// The version of the stage this composition draws (GRX-002). An input without it, or with another
// version, is drawn on the flat background as before.
const STAGE_VERSION = 1;

// The stage version of the attempt's input (`{code, checks, warnings, stage}`), or null.
function stageOf(input: GraphicInput): number | null {
  const saved = input.input;
  if (typeof saved !== "object" || saved === null) return null;
  const stage = (saved as { stage?: unknown }).stage;
  return typeof stage === "number" ? stage : null;
}

// Evaluates the transpiled component (CommonJS, from `server/transpile.ts`) and returns its default
// export. The code can reach only what `allowedRequire` hands it. The container is the security
// boundary (G-8); this only keeps an honest component honest.
export function loadComponent(compiled: string): ComponentType<GraphicProps> {
  const module: { exports: Record<string, unknown> } = { exports: {} };
  // eslint-disable-next-line no-new-func
  const run = new Function("require", "module", "exports", compiled) as (
    require: (name: string) => unknown,
    module: { exports: Record<string, unknown> },
    exports: Record<string, unknown>,
  ) => void;
  run(allowedRequire, module, module.exports);
  const component = module.exports["default"];
  if (typeof component !== "function" && (typeof component !== "object" || component === null)) {
    throw new Error("The component has no default export that React can draw.");
  }
  return component as ComponentType<GraphicProps>;
}

// What is on the screen as text: the visible text of the page and the text of SVG labels.
export function visibleText(root: HTMLElement): string {
  const svgTexts = Array.from(root.querySelectorAll("text"), (node) => node.textContent ?? "");
  return [root.innerText, ...svgTexts].join("\n").slice(0, TEXT_MAX_CHARS);
}

// The `Generated` composition (GFX-010): draws the model's component from `input.compiled` with the
// props of §4.5.3. In check mode (`report_text`) it also writes the text on screen to the console,
// for the backend's number rule. In trace mode (`trace`, SND-002) it writes every element of the
// component at each frame to the console instead, for the motion events. An error in the component
// fails the render with its message.
export function Generated(input: GraphicInput) {
  const frame = useCurrentFrame();
  const ready = useFontsReady();
  const root = useRef<HTMLDivElement>(null);
  const [wait] = useState(() =>
    input.report_text === true
      ? delayRender("Reading the text on screen", { timeoutInMilliseconds: 30_000 })
      : null,
  );
  // Trace mode: `traced` is the component's own root, which never holds the stage. The first frame is
  // held until its trace is written; later frames are traced as React commits them, before Remotion's
  // next animation frame lets the frame go.
  const tracing = input.trace === true;
  const traced = useRef<HTMLDivElement>(null);
  const [traceWait] = useState(() =>
    tracing ? delayRender("Tracing the first frame", { timeoutInMilliseconds: 30_000 }) : null,
  );
  const traceHeld = useRef(traceWait !== null);
  const props = useMemo(() => graphicProps(input), [input]);
  const Component = useMemo(() => {
    if (!ready) return null;
    if (typeof input.compiled !== "string") {
      throw new Error("The render has no compiled component.");
    }
    return loadComponent(input.compiled);
  }, [ready, input.compiled]);

  useEffect(() => {
    if (wait === null || Component === null || root.current === null) return;
    console.log(TEXT_MARKER + JSON.stringify({ frame, text: visibleText(root.current) }));
    continueRender(wait);
  }, [wait, Component, frame]);

  useLayoutEffect(() => {
    if (!tracing || Component === null || traced.current === null || root.current === null) return;
    const els = traceFrame(traced.current, root.current);
    console.log(TRACE_MARKER + JSON.stringify({ frame, els }));
    if (traceHeld.current && traceWait !== null) {
      traceHeld.current = false;
      continueRender(traceWait);
    }
  }, [tracing, traceWait, Component, frame]);

  const staged = stageOf(input) === STAGE_VERSION;

  // Under the component, so one that paints nothing is still on the lab's background.
  return (
    <div
      ref={root}
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        background: props.theme.background,
      }}
    >
      {staged && (
        <Stage
          theme={input.resolved.theme}
          width={input.width}
          height={input.height}
          fps={input.fps}
          frames={input.frames}
        />
      )}
      {Component !== null &&
        (staged ? (
          // Positioned, so it paints over the stage's positioned layers even when the component's
          // own root is not (a bare <svg> or <div> would be hidden under them).
          <div ref={traced} style={{ position: "absolute", inset: 0 }}>
            <Component {...props} />
          </div>
        ) : tracing ? (
          // Trace mode only: a wrapper with no box of its own, so the layout is the same as in a
          // render, that gives the tracer the component's root.
          <div ref={traced} style={{ display: "contents" }}>
            <Component {...props} />
          </div>
        ) : (
          <Component {...props} />
        ))}
    </div>
  );
}
