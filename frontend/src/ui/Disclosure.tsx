import { useId, useState } from "react";
import type { ReactNode } from "react";
import { Collapse, Group, UnstyledButton } from "@mantine/core";

import { Icons } from "./icons";
import classes from "./kit.module.css";

export type DisclosureProps = {
  /** What is folded away: "Notes", "Warnings", "Motion events". */
  label: ReactNode;
  /** How many things are inside. With 0 the control is disabled. */
  count?: number;
  children: ReactNode;
  defaultOpened?: boolean;
  /** Controlled: open or not. Give `onChange` too. */
  opened?: boolean;
  onChange?: (opened: boolean) => void;
  disabled?: boolean;
  /** A tooltip on the control. */
  title?: string;
  /** Next to the control, outside it: a status or a small action. */
  rightSection?: ReactNode;
};

/**
 * One expander for the whole app (it replaces the five styles of today over time): a chevron,
 * a label and a count; the content opens below in 180 ms. Keyboard: Enter or Space.
 */
export function Disclosure({
  label,
  count,
  children,
  defaultOpened = false,
  opened,
  onChange,
  disabled,
  title,
  rightSection,
}: DisclosureProps) {
  const [ownOpened, setOwnOpened] = useState(defaultOpened);
  const isOpen = opened ?? ownOpened;
  const bodyId = useId();
  const off = disabled ?? count === 0;

  const toggle = () => {
    const next = !isOpen;
    if (opened === undefined) {
      setOwnOpened(next);
    }
    onChange?.(next);
  };

  return (
    <div>
      <Group gap="xs" wrap="nowrap">
        <UnstyledButton
          className={classes.disclosureControl}
          onClick={toggle}
          disabled={off}
          aria-expanded={isOpen && !off}
          aria-controls={bodyId}
          title={title}
        >
          <Icons.collapsed size={14} className={classes.disclosureChevron} aria-hidden />
          <span>{label}</span>
          {count !== undefined && <span className={classes.disclosureCount}>{count}</span>}
        </UnstyledButton>
        {rightSection}
      </Group>
      <Collapse expanded={isOpen && !off} id={bodyId}>
        <div className={classes.disclosureBody}>{children}</div>
      </Collapse>
    </div>
  );
}
