import { List, Stack, Text } from "@mantine/core";

import { Disclosure } from "../../ui/Disclosure";
import { countText, listText } from "./markup/markModel";
import classes from "./markup/markup.module.css";
import type { StoryEffects } from "./storyEffects";

function quote(text: string): string {
  return `“${text.length > 90 ? `${text.slice(0, 87)}…` : text}”`;
}

/** The body of "Save the story?": what goes out of date, what is dropped, what loses its words. */
export function StorySaveEffects({ effects }: { effects: StoryEffects }) {
  const { steps, graphicsDropped } = effects;
  const lost = [
    effects.claimsLost.length > 0 ? countText(effects.claimsLost.length, "claim") : null,
    effects.footageLost.length > 0 ? countText(effects.footageLost.length, "footage") : null,
    effects.proposalsLost.length > 0 ? countText(effects.proposalsLost.length, "proposal") : null,
  ].filter((part): part is string => part !== null);
  const lostCount = effects.claimsLost.length + effects.footageLost.length + effects.proposalsLost.length;

  return (
    <Stack gap="sm">
      {steps.length > 0 ? (
        <Stack gap={4}>
          <Text size="sm">
            <b>
              {steps.length === 1
                ? `${steps[0].label} goes out of date.`
                : `${steps[0].label} and ${steps.length - 1} ${steps.length === 2 ? "step" : "steps"} made from it go out of date.`}
            </b>{" "}
            Nothing runs now: <b>Run only what is out of date</b> makes them again when you choose.
          </Text>
          {steps.length > 1 && (
            <Disclosure label="The steps" count={steps.length}>
              <List size="xs" spacing={2} className={classes.effects}>
                {steps.map((step) => (
                  <List.Item key={step.key}>{step.label}</List.Item>
                ))}
              </List>
            </Disclosure>
          )}
        </Stack>
      ) : effects.stepsUnknown ? (
        <Text size="sm">Every step made from the story goes out of date. Nothing runs now.</Text>
      ) : null}

      {graphicsDropped.length > 0 && (
        <Stack gap={4}>
          <Text size="sm">
            <b>
              {graphicsDropped.length === 1
                ? "1 graphic is removed:"
                : `${graphicsDropped.length} graphics are removed:`}
            </b>{" "}
            {graphicsDropped.length === 1 ? "its words are" : "their words are"} no longer in the story.
          </Text>
          <List size="xs" spacing={2} className={classes.effects}>
            {graphicsDropped.map((graphic) => (
              <List.Item key={`${graphic.start}-${graphic.end}`}>
                {quote(graphic.text)}
                {graphic.note ? <Text span size="xs" c="dimmed">{` · ${graphic.note.length > 60 ? `${graphic.note.slice(0, 57)}…` : graphic.note}`}</Text> : null}
              </List.Item>
            ))}
          </List>
        </Stack>
      )}

      {lostCount > 0 && (
        <Text size="sm">
          <b>
            {listText(lost)} {lostCount === 1 ? "loses its words." : "lose their words."}
          </b> {lostCount === 1 ? "It stays" : "They stay"} in the mark-up as
          “Words changed”, for you to remove or dismiss.
        </Text>
      )}

      {effects.previewError && (
        <Text size="sm" c="dimmed">
          Could not work out which marks lose their words: {effects.previewError}
        </Text>
      )}
    </Stack>
  );
}
