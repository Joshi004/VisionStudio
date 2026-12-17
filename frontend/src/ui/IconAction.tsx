import type { MouseEvent, ReactNode, Ref } from "react";
import { ActionIcon, Tooltip } from "@mantine/core";
import type { ActionIconProps, ElementProps, FloatingPosition } from "@mantine/core";

import type { AppIcon } from "./icons";

const ICON_SIZE_FOR: Record<string, number> = { xs: 12, sm: 14, md: 16, lg: 18, xl: 20 };

export type IconActionProps = Omit<ActionIconProps, "children"> &
  Omit<ElementProps<"button">, "aria-label" | "children"> & {
    /** The concept's icon, from `Icons`. */
    icon: AppIcon;
    /** What the action does, in words: the `aria-label`, and the tooltip unless `tooltip` is given. */
    label: string;
    /** A longer tooltip than the label, such as the cost or a shortcut. */
    tooltip?: ReactNode;
    /** Why the action cannot be used now; shown as the tooltip while `disabled`. */
    disabledReason?: string;
    tooltipPosition?: FloatingPosition;
    /** The icon's size in pixels; follows the button's size by default. */
    iconSize?: number;
    ref?: Ref<HTMLButtonElement>;
  };

/**
 * An icon-only button with its tooltip and `aria-label` in one part (§4.2): the label is never
 * forgotten. A disabled action keeps its tooltip (it is only marked disabled, so the pointer
 * still reaches it) and can say why it cannot be used. Works as a `Menu.Target` or
 * `Popover.Target`. Gray unless a colour is given: the icon, not the colour, says what it does.
 */
export function IconAction({
  icon: Icon,
  label,
  tooltip,
  disabledReason,
  tooltipPosition,
  iconSize,
  disabled,
  onClick,
  size = "md",
  color = "gray",
  ref,
  ...rest
}: IconActionProps) {
  const pixels = iconSize ?? ICON_SIZE_FOR[String(size)] ?? 16;
  const tip = disabled && disabledReason ? disabledReason : (tooltip ?? label);
  return (
    <Tooltip label={tip} position={tooltipPosition}>
      <ActionIcon
        ref={ref}
        size={size}
        color={color}
        aria-label={label}
        aria-disabled={disabled || undefined}
        data-disabled={disabled || undefined}
        onClick={(event: MouseEvent<HTMLButtonElement>) => {
          if (disabled) {
            event.preventDefault();
            return;
          }
          onClick?.(event);
        }}
        {...rest}
      >
        <Icon size={pixels} />
      </ActionIcon>
    </Tooltip>
  );
}
