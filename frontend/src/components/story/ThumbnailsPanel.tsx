import {
  Accordion,
  Badge,
  Group,
  Paper,
  Stack,
  Text,
  Title,
} from "@mantine/core";

import { useThumbnails, type ThumbnailHooks } from "../../api/thumbnails";
import { ThumbnailStudio } from "./ThumbnailStudio";

type ThumbnailsPanelProps = {
  projectId: number;
};

/** What the model found clickable in the video: the viewer, the promise and the hooks. */
function HooksSection({ hooks }: { hooks: ThumbnailHooks }) {
  return (
    <Accordion variant="contained">
      <Accordion.Item value="hooks">
        <Accordion.Control>What the model found clickable</Accordion.Control>
        <Accordion.Panel>
          <Stack gap="xs">
            <Text size="sm">
              <b>Viewer:</b> {hooks.viewer}
            </Text>
            <Text size="sm">
              <b>Promise:</b> {hooks.promise}
            </Text>
            {hooks.hooks.map((hook) => (
              <Stack key={hook.id} gap={2}>
                <Group gap="xs">
                  <Badge variant="light" color="grape">
                    {hook.strategy.replace(/_/g, " ")}
                  </Badge>
                  <Text size="xs" c="dimmed">
                    {hook.id}, {hook.emotion}
                  </Text>
                </Group>
                <Text size="sm">{hook.hook}</Text>
                <Text size="xs" c="dimmed">
                  Picture: {hook.visual} Paid off by: {hook.delivered_by}
                </Text>
              </Stack>
            ))}
          </Stack>
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  );
}

/**
 * The optional thumbnail step. The model first finds what would make people click, then writes
 * ideas; each idea gets an image prompt from the image-prompt model and is drawn from it; the app
 * draws the headline on the picture. One picture can be in use. Nothing is deleted when the story
 * changes: old ideas and pictures stay and are marked out of date.
 */
export function ThumbnailsPanel({ projectId }: ThumbnailsPanelProps) {
  const { data } = useThumbnails(projectId);
  const hooks = data?.hooks ?? null;

  return (
    <Stack gap="sm">
      <Paper withBorder p="md">
        <Stack gap="sm">
          <Stack gap={2}>
            <Title order={4}>Thumbnail</Title>
            <Text size="sm" c="dimmed">
              An optional picture to represent the video. Ask for an idea, with
              a hint if you like and with or without the presenter. Its image
              prompt is written next, and the picture is drawn from the prompt
              when you press Generate picture (or straight away with Generate idea and picture).
              The headline is drawn on top by the app, so the letters are always
              correct.
            </Text>
          </Stack>
          {hooks && <HooksSection hooks={hooks} />}
          <ThumbnailStudio projectId={projectId} />
        </Stack>
      </Paper>
    </Stack>
  );
}
