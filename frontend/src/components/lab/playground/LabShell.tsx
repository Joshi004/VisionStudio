import { useEffect, useRef, type ReactNode } from "react";
import { Group, SegmentedControl, Stack, Text } from "@mantine/core";

import { InfoHint } from "../../../ui/InfoHint";
import classes from "./playground.module.css";

export type LabView<T extends string> = { value: T; label: string };

export type LabShellProps<T extends string = string> = {
  /** One line: what the playground is for ("Try an image model by hand."). */
  description: ReactNode;
  /** The longer help, in Markdown, behind the info mark. */
  info?: string;
  /** At the right of the header: the price or a licence ("Seedream ≈ $0.035 a picture"). */
  aside?: ReactNode;
  /** The playground's sub-tabs (Generate, Edit, Trials), kept in the address by the caller. */
  views?: readonly LabView<T>[];
  view?: T;
  onView?: (view: T) => void;
  /**
   * The form column (a `RunForm`), 400 px and sticky beside the results. Without it the results
   * take the whole width (a sub-tab that has no form).
   */
  form?: ReactNode;
  /** A wider form column (460 px), for forms with side-by-side pickers. */
  wideForm?: boolean;
  /** The results: a `RunGallery`, a run's page. */
  children: ReactNode;
};

/**
 * Keeps the whole form column inside the window, wherever it starts: before the page scrolls the
 * column starts below the header and tabs, so its height is the room left under it, and the run
 * button at its foot stays in view. Once it sticks, the CSS limit applies.
 */
function useFormColumnHeight(hasForm: boolean) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (element === null) {
      return;
    }
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const top = Math.max(element.getBoundingClientRect().top, 0);
        element.style.setProperty("--form-room", `${Math.max(window.innerHeight - top - 16, 320)}px`);
      });
    };
    fit();
    window.addEventListener("scroll", fit, { passive: true });
    window.addEventListener("resize", fit);
    // Something above it changed height (a banner, a notice): the column moved.
    const observer = new ResizeObserver(fit);
    observer.observe(document.body);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
    };
  }, [hasForm]);
  return ref;
}

/**
 * The skeleton of a playground (§4.16): a header line (the sub-tabs, one line of description
 * with the help behind ⓘ, the price at the right), then the form in a sticky 400 px column beside
 * the newest results, so both are in view at 1440 × 900. Below 1200 px the form comes first.
 */
export function LabShell<T extends string = string>({
  description,
  info,
  aside,
  views,
  view,
  onView,
  form,
  wideForm = false,
  children,
}: LabShellProps<T>) {
  const formRef = useFormColumnHeight(Boolean(form));
  return (
    <Stack gap="md">
      <Group justify="space-between" align="center" gap="md" wrap="nowrap">
        <Group gap="md" align="center" wrap="nowrap" miw={0}>
          {views && view !== undefined && onView && (
            <SegmentedControl
              size="sm"
              value={view}
              onChange={(value) => onView(value as T)}
              data={views.map((entry) => ({ value: entry.value, label: entry.label }))}
            />
          )}
          <Group gap={6} wrap="nowrap" miw={0}>
            <Text size="sm" c="dimmed" truncate>
              {description}
            </Text>
            {info && (
              <InfoHint size="xs" title="About this lab" width={380}>
                {info}
              </InfoHint>
            )}
          </Group>
        </Group>
        {aside && <div style={{ flexShrink: 0 }}>{aside}</div>}
      </Group>

      {form ? (
        <div className={wideForm ? `${classes.shell} ${classes.shellWide}` : classes.shell}>
          <aside ref={formRef} className={classes.formColumn} aria-label="Settings">
            {form}
          </aside>
          <div className={classes.resultsColumn}>{children}</div>
        </div>
      ) : (
        children
      )}
    </Stack>
  );
}
