import { Badge, Group, Stack, Text, Title } from "@mantine/core";

type ComingSoonPageProps = {
  title: string;
  /** The phase that builds this page, from Demo_lab_mvp_implementation_phases.md. */
  phase: string;
  /** What the page will show, in one sentence. */
  what: string;
};

/** A page of the lab's shell that a later phase fills in. */
export function ComingSoonPage({ title, phase, what }: ComingSoonPageProps) {
  return (
    <Stack gap="sm" maw={640}>
      <Group gap="sm">
        <Title order={2}>{title}</Title>
        <Badge variant="light" color="gray">
          Coming soon · {phase}
        </Badge>
      </Group>
      <Text c="dimmed">{what}</Text>
    </Stack>
  );
}
