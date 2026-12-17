import { Button, Loader, Tooltip } from "@mantine/core";

import { confirmAction } from "../../../ui/confirmAction";
import { CostIcon } from "../../../ui/CostLine";
import { costText, type Cost } from "../../../ui/cost";
import { SplitButton, type SplitButtonItem } from "../../../ui/SplitButton";
import { MARKUP_LAYERS, type MarkupLayer } from "./markModel";
import type { StoryMarks } from "./useStoryMarks";

/** Each "Suggest…" is one paid model call. */
const ONE_CALL: Cost = { paidCalls: 1 };

const WORDS: Record<MarkupLayer, { label: string; running: string; title: string; what: string }> = {
  evidence: {
    label: "Suggest claims…",
    running: "Suggesting claims…",
    title: "Suggest evidence claims?",
    what: "GLM reads the story and suggests claims to back with evidence.",
  },
  graphic: {
    label: "Suggest graphics…",
    running: "Suggesting graphics…",
    title: "Suggest graphics?",
    what: "GLM reads the story and suggests words to draw as a chart, a diagram or a text card.",
  },
  footage: {
    label: "Suggest footage…",
    running: "Suggesting footage…",
    title: "Suggest footage?",
    what: "GLM reads the story and suggests words to show real footage over.",
  },
};

const KEEPS = "It replaces only the suggestions you have not decided on; you keep or dismiss each new one.";

type Props = {
  marks: StoryMarks;
  /** The layer the button suggests for; the others are in its menu. */
  layer: MarkupLayer;
  /** "filled" when it is the step's primary action. */
  variant?: "filled" | "default";
};

/**
 * **Suggest…** (§4.11): a split button. The main half asks the model for one layer's
 * suggestions, the menu for another layer's or for every layer at once; each asks first and
 * states the cost (one paid call per layer). Only shown with AI suggestions on.
 */
export function SuggestButton({ marks, layer, variant = "filled" }: Props) {
  const layers = MARKUP_LAYERS.filter((item) => marks.wanted[item]);
  const main = layers.includes(layer) ? layer : layers[0];
  if (main === undefined) {
    return null;
  }

  async function ask(chosen: MarkupLayer[]) {
    const free = chosen.filter((item) => !marks.locked[item]);
    if (free.length === 0) {
      return;
    }
    const cost: Cost = { paidCalls: free.length };
    const confirmed = await confirmAction({
      title: free.length === 1 ? WORDS[free[0]].title : `Suggest for ${free.length} layers?`,
      body:
        free.length === 1
          ? `${WORDS[free[0]].what} ${KEEPS}`
          : `GLM reads the story once per layer and suggests claims, graphics and footage. ${KEEPS}`,
      cost,
      confirmLabel: free.length === 1 ? "Suggest" : `Suggest for ${free.length}`,
    });
    if (confirmed) {
      for (const item of free) {
        marks.suggest[item]();
      }
    }
  }

  const items: SplitButtonItem[] = layers
    .filter((item) => item !== main)
    .map((item) => ({
      label: WORDS[item].label,
      description: marks.locked[item] ? "Being suggested now" : costText(ONE_CALL),
      disabled: marks.locked[item],
      onClick: () => void ask([item]),
    }));
  if (layers.length > 1) {
    items.push({
      label: "Suggest for every layer…",
      description: costText({ paidCalls: layers.length }),
      disabled: layers.every((item) => marks.locked[item]),
      onClick: () => void ask(layers),
    });
  }

  // A running suggestion locks only its own layer: the menu still offers the others.
  const running = marks.locked[main];
  const button =
    items.length === 0 ? (
      <Button
        variant={variant}
        leftSection={running ? <Loader size={14} color="currentColor" /> : <CostIcon cost={ONE_CALL} />}
        disabled={running}
        onClick={() => void ask([main])}
      >
        {running ? WORDS[main].running : WORDS[main].label}
      </Button>
    ) : (
    <SplitButton
      variant={variant}
      leftSection={running ? <Loader size={14} color="currentColor" /> : <CostIcon cost={ONE_CALL} />}
      onClick={() => {
        if (!running) {
          void ask([main]);
        }
      }}
      items={items}
      menuLabel="Suggest for another layer"
    >
      {running ? WORDS[main].running : WORDS[main].label}
    </SplitButton>
    );
  return (
    <Tooltip
      label={running ? "The suggestions appear here when they are ready." : `${costText(ONE_CALL)}. ${WORDS[main].what}`}
      multiline
      maw={300}
      openDelay={400}
    >
      <span style={{ display: "inline-flex" }}>{button}</span>
    </Tooltip>
  );
}
