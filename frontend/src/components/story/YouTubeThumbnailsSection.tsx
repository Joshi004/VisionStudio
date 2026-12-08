import {
  Alert,
  Badge,
  Button,
  Group,
  List,
  Loader,
  Paper,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { Link } from "react-router";

import { isThumbnailWorkActive, useThumbnails } from "../../api/thumbnails";
import type { YouTubeThumbnail } from "../../api/youtube";
import { stepPath } from "../board/boardSteps";
import { ThumbnailStudio } from "./ThumbnailStudio";

const STATUS: Record<
  YouTubeThumbnail["status"],
  { label: string; color: string }
> = {
  ready: { label: "Ready", color: "green" },
  out_of_date: { label: "Out of date", color: "yellow" },
  making: { label: "Being made", color: "blue" },
  none: { label: "None yet", color: "gray" },
};

type YouTubeThumbnailsSectionProps = {
  projectId: number;
  /** The chosen thumbnail and whether it is current for the render being published. */
  thumbnail: YouTubeThumbnail;
};

/**
 * The thumbnails of the project, inside the Publish panel: where the chosen thumbnail stands,
 * and the ideas with their prompts and pictures (`ThumbnailStudio`). Upload waits until every
 * picture being made is finished (the panel's reasons under Upload say so).
 */
export function YouTubeThumbnailsSection({
  projectId,
  thumbnail,
}: YouTubeThumbnailsSectionProps) {
  const { data } = useThumbnails(projectId);
  const display = STATUS[thumbnail.status];
  const busy = data !== undefined && isThumbnailWorkActive(data);

  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="sm">
        <Group gap="xs">
          <Title order={5}>Thumbnails</Title>
          <Badge variant="light" color={display.color}>
            {display.label}
          </Badge>
          {busy && <Loader size="xs" />}
          <Button
            component={Link}
            to={stepPath(projectId, "thumbnail")}
            variant="subtle"
            size="compact-sm"
            ml="auto"
          >
            Open in Thumbnails
          </Button>
        </Group>
        <Text size="sm" c="dimmed">
          Each thumbnail is an idea, then an image prompt written from it, then
          a picture drawn from the prompt. Draft for YouTube makes four ideas
          and draws them, and the first picture that is ready is chosen for you,
          unless you choose another.
        </Text>

        {thumbnail.status === "out_of_date" && (
          <Alert color="yellow" title="The chosen thumbnail is out of date">
            <List size="sm">
              {thumbnail.reasons.map((reason) => (
                <List.Item key={reason}>{reason}</List.Item>
              ))}
            </List>
          </Alert>
        )}
        {thumbnail.error !== null && (
          <Alert color="red" title="The last thumbnail attempt failed">
            {thumbnail.error}
          </Alert>
        )}

        <ThumbnailStudio projectId={projectId} />
      </Stack>
    </Paper>
  );
}
