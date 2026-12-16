import { useEffect } from "react";

export const APP_TITLE = "Vision AI STD";

/** The browser tab's title from the most specific part to the least: "Clips · Qwen4 — Vision AI STD". */
export function pageTitle(...parts: (string | null | undefined | false)[]): string {
  const named = parts.filter((part): part is string => typeof part === "string" && part !== "");
  return named.length > 0 ? `${named.join(" · ")} — ${APP_TITLE}` : APP_TITLE;
}

/**
 * Sets the browser tab's title while the page is shown. Parts that are not known yet (a project
 * still loading) are left out. Leaving the page puts back the app's name.
 */
export function usePageTitle(...parts: (string | null | undefined | false)[]): void {
  const title = pageTitle(...parts);
  useEffect(() => {
    document.title = title;
  }, [title]);
  useEffect(() => {
    return () => {
      document.title = APP_TITLE;
    };
  }, []);
}
