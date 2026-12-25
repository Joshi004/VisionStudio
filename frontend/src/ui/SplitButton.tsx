import type { ReactNode } from "react";
import { Button, Menu, Stack, Text } from "@mantine/core";
import type { ButtonProps, FloatingPosition } from "@mantine/core";

import { ICON_SIZE, Icons } from "./icons";
import type { AppIcon } from "./icons";
import classes from "./kit.module.css";

export type SplitButtonItem = {
  label: ReactNode;
  onClick: () => void;
  icon?: AppIcon;
  /** A second line under the label: what this choice starts. */
  description?: ReactNode;
  disabled?: boolean;
  color?: string;
};

export type SplitButtonProps = {
  /** The main action's label. */
  children: ReactNode;
  onClick: () => void;
  /** The other ways to do it, in the menu behind the chevron. */
  items: SplitButtonItem[];
  /** For a screen reader and the tooltip of the chevron: "More ways to run". */
  menuLabel?: string;
  leftSection?: ReactNode;
  variant?: "filled" | "default" | "light";
  color?: ButtonProps["color"];
  size?: ButtonProps["size"];
  loading?: boolean;
  disabled?: boolean;
  menuPosition?: FloatingPosition;
};

/**
 * A button with a menu of variants behind a chevron on its right half: **Run** runs everything,
 * and the menu offers "Run only what is out of date" and the rest (§4.7). Both halves share the
 * variant; a loading or disabled button disables the menu too.
 */
export function SplitButton({
  children,
  onClick,
  items,
  menuLabel = "More options",
  leftSection,
  variant = "filled",
  color,
  size = "sm",
  loading = false,
  disabled = false,
  menuPosition = "bottom-end",
}: SplitButtonProps) {
  return (
    <Button.Group>
      <Button
        className={classes.splitMain}
        variant={variant}
        color={color}
        size={size}
        loading={loading}
        disabled={disabled}
        leftSection={leftSection}
        onClick={onClick}
      >
        {children}
      </Button>
      <Menu position={menuPosition} withinPortal>
        <Menu.Target>
          <Button
            className={classes.splitToggle}
            variant={variant}
            color={color}
            size={size}
            disabled={disabled || loading}
            aria-label={menuLabel}
            title={menuLabel}
            data-variant={variant}
          >
            <Icons.menu size={ICON_SIZE.button} />
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          {items.map((item, index) => (
            <Menu.Item
              key={index}
              onClick={item.onClick}
              disabled={item.disabled}
              color={item.color}
              leftSection={item.icon ? <item.icon size={ICON_SIZE.button} /> : undefined}
            >
              {item.description ? (
                <Stack gap={0}>
                  <Text size="sm">{item.label}</Text>
                  <Text size="xs" c="dimmed">
                    {item.description}
                  </Text>
                </Stack>
              ) : (
                item.label
              )}
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>
    </Button.Group>
  );
}
