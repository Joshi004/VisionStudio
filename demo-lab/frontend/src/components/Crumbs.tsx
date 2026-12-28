import { Fragment } from "react";
import { Anchor, Group, Text } from "@mantine/core";
import { Link } from "react-router";

/** Where this page is: links to the pages above it, and its own name last. */
export function Crumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <Group gap="xs">
      {items.map((item, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <Text size="sm" c="dimmed">
              /
            </Text>
          )}
          {item.to ? (
            <Anchor component={Link} to={item.to} size="sm">
              {item.label}
            </Anchor>
          ) : (
            <Text size="sm">{item.label}</Text>
          )}
        </Fragment>
      ))}
    </Group>
  );
}
