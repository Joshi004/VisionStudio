import { Fragment } from "react";
import type { ReactNode } from "react";
import { Kbd } from "@mantine/core";

import classes from "./kit.module.css";
import { shortcutKeys, shortcutText } from "./shortcuts";

export type ShortcutHintProps = {
  /** "mod+k", "shift+?", "g p", "esc": see `ui/shortcuts.ts`. */
  shortcut: string;
  /** What the keys do, before them: "Search". */
  label?: ReactNode;
};

/**
 * A keyboard shortcut drawn as keys (Kbd), with what it does: in menus, tooltips, empty states
 * and the keyboard map. The keys follow the platform (⌘ on a Mac, Ctrl elsewhere).
 */
export function ShortcutHint({ shortcut, label }: ShortcutHintProps) {
  const steps = shortcutKeys(shortcut);
  return (
    <span className={classes.shortcut} aria-label={label ? undefined : shortcutText(shortcut)}>
      {label && <span>{label}</span>}
      {steps.map((keys, stepIndex) => (
        <Fragment key={stepIndex}>
          {stepIndex > 0 && <span>then</span>}
          {keys.map((key, keyIndex) => (
            <Kbd key={keyIndex} size="xs" className={classes.kbd}>
              {key}
            </Kbd>
          ))}
        </Fragment>
      ))}
    </span>
  );
}
