import { Box, Divider, Group, Stack, Text, Title } from "@mantine/core";
import type { ReactNode } from "react";

/** One section of the /dev/ui gallery, with an anchor so the contents list can link to it. */
export function GallerySection({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Box component="section" id={id} style={{ scrollMarginTop: 80 }}>
      <Stack gap="md">
        <Stack gap={4}>
          <Title order={4}>{title}</Title>
          {description && (
            <Text size="sm" c="dimmed">
              {description}
            </Text>
          )}
        </Stack>
        {children}
      </Stack>
      <Divider mt="xl" />
    </Box>
  );
}

/** A named example inside a section: the label above, the thing below. */
export function Specimen({ label, children, note }: { label: string; children: ReactNode; note?: string }) {
  return (
    <Stack gap={6}>
      <Group gap="xs" align="baseline">
        <Text size="xs" fw={600} c="dimmed">
          {label}
        </Text>
        {note && (
          <Text size="xs" c="dimmed">
            {note}
          </Text>
        )}
      </Group>
      {children}
    </Stack>
  );
}
