import { Alert, Badge, Button, Group, Stack, Text } from "@mantine/core";

import type { EnvironmentView } from "../../api/environmentViews";
import { tokens } from "../../ui/theme";
import { CostIcon } from "../../ui/CostLine";
import { StatusBadge, toStatus } from "../../ui/status";

type EnvironmentViewCardProps = {
  view: EnvironmentView;
  /** Generates or regenerates the picture. Left out where the view cannot be remade. */
  onRemake?: () => void;
  remaking?: boolean;
};

/** What a view being made is doing, in words: the detail of its status. */
const STAGE_WORDS: Record<NonNullable<EnvironmentView["stage"]>, string> = {
  writing_prompt: "Writing the prompt",
  drawing: "Drawing",
  waiting: "Waiting for the left and right views",
};

/** One view of an environment: what it shows, where its picture stands and the picture. */
export function EnvironmentViewCard({ view, onRemake, remaking }: EnvironmentViewCardProps) {
  const busy = view.status === "in_progress";
  return (
    <Stack gap={4}>
      <Group gap="xs">
        <Text size="sm" fw={500}>
          {view.name}
        </Text>
        <Badge variant="outline" color="gray" size="sm" style={{ textTransform: "none" }}>
          {view.slug}
        </Badge>
        <Badge variant="light" size="sm">
          {view.side}, {view.framing}
        </Badge>
        <StatusBadge
          status={toStatus(view.status)}
          detail={view.stage !== null ? STAGE_WORDS[view.stage] : undefined}
        />
        {view.reused && (
          <Badge variant="light" color="grape" size="sm">
            reused
          </Badge>
        )}
        {onRemake !== undefined && (
          <Button
            size="compact-xs"
            variant="default"
            loading={remaking}
            disabled={busy}
            onClick={onRemake}
            rightSection={<CostIcon cost={{ remoteJobs: 1 }} size={12} />}
          >
            {view.status === "ready" ? "Regenerate" : "Generate"}
          </Button>
        )}
      </Group>
      <Text size="xs" c="dimmed">
        {view.description}
      </Text>
      {view.scenes.length > 0 && (
        <Text size="xs" c="dimmed">
          Used by: {view.scenes.join(", ")}
        </Text>
      )}
      {view.reasons.map((reason) => (
        <Text key={reason} size="xs" c="yellow">
          {reason}
        </Text>
      ))}
      {view.error !== null && (
        <Alert color="red" p="xs">
          {view.error}
        </Alert>
      )}
      {view.states.length > 0 && (
        <Text size="xs" c="dimmed">
          Also drawn in the states: {view.states.map((state) => state.name).join(", ")}
        </Text>
      )}
      {view.image !== null && (
        <img
          src={view.image.url}
          alt={`${view.name}, view picture`}
          loading="lazy"
          style={{
            width: "100%",
            maxWidth: 420,
            aspectRatio: "16 / 9",
            objectFit: "cover",
            borderRadius: 4,
            display: "block",
            background: tokens.stage,
          }}
        />
      )}
    </Stack>
  );
}
