import type { PanelHelp } from "../ui/step";
import { PANEL_HELP, type PanelHelpKey } from "./panels";
import { STEP_HELP, STEP_KEYS, type StepKey } from "./steps";

export { PANEL_HELP, STEP_HELP, STEP_KEYS };
export type { PanelHelpKey, StepKey };

function isStepKey(key: string): key is StepKey {
  return (STEP_KEYS as readonly string[]).includes(key);
}

/** An entry with no text is treated as missing, so nothing empty is drawn. */
function filled(entry: PanelHelp | undefined): PanelHelp | undefined {
  return entry && (entry.summary.trim() !== "" || (entry.about ?? "").trim() !== "") ? entry : undefined;
}

/** The help of a step or project item, or undefined when it has none. */
export function stepHelp(key: string): PanelHelp | undefined {
  return isStepKey(key) ? filled(STEP_HELP[key]) : undefined;
}

/** The help of a section inside a panel (`panels.ts`), else of the step with that key. */
export function panelHelp(key: PanelHelpKey | StepKey): PanelHelp | undefined {
  const panels: Record<string, PanelHelp> = PANEL_HELP;
  return filled(panels[key]) ?? stepHelp(key);
}

const warned = new Set<string>();

/**
 * The registry's check: in development, a step the board serves without help is named once in
 * the console, so a new step does not go unnoticed. The type check already holds every known key.
 */
export function warnMissingStepHelp(keys: readonly string[]): void {
  if (!import.meta.env.DEV) {
    return;
  }
  const missing = keys.filter((key) => !warned.has(key) && stepHelp(key) === undefined);
  if (missing.length > 0) {
    missing.forEach((key) => warned.add(key));
    console.warn(`Help registry (help/steps.ts): no help for ${missing.join(", ")}.`);
  }
}
