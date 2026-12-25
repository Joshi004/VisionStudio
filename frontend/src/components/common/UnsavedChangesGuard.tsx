import { useEffect } from "react";
import { useBlocker } from "react-router";

import { hasUnsavedChanges, leavePrompt } from "../../ui/forms/useUnsavedChanges";
import { askConfirm } from "./confirm";

/**
 * Asks before the page changes while an editor holds unsaved changes (`useUnsavedChanges`):
 * another step, another page, Back, or closing and reloading the tab. A router has only one
 * blocker, so this is mounted once, in the layout, and every editor registers with it.
 */
export function UnsavedChangesGuard() {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasUnsavedChanges() &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  );

  useEffect(() => {
    if (blocker.state !== "blocked") {
      return;
    }
    let current = true;
    void askConfirm(leavePrompt()).then((leave) => {
      if (!current) {
        return;
      }
      if (leave) {
        blocker.proceed();
      } else {
        blocker.reset();
      }
    });
    return () => {
      current = false;
    };
  }, [blocker]);

  // The browser asks with its own words when the tab is closed or reloaded.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (hasUnsavedChanges()) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  return null;
}
