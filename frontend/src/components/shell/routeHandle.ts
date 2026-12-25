import type { UIMatch } from "react-router";

/**
 * What one breadcrumb of a route shows (UI/UX revamp §4.4). The top bar walks the matched routes
 * (`useMatches`) and draws one crumb per route that has one.
 *
 * - `page`: a fixed name, a link to the route's own address (not on the last crumb).
 * - `project`: the project's name, with a menu of the recent projects.
 * - `step`: the open step of the project (or "Overview"), with a menu of the project's steps.
 * - `labTab`: the Lab tab in the address.
 */
export type Crumb =
  | { kind: "page"; label: string }
  | { kind: "project" }
  | { kind: "step" }
  | { kind: "labTab" };

/**
 * How wide a page's content may be: `full` for the review and lab pages and the lists, `reading`
 * (960 px, centred) for Settings, project settings and forms, and `workspace` for the project's
 * page, which fills the content area edge to edge with its own bar and rail (UX-013).
 */
export type ContentWidth = "full" | "reading" | "workspace";

/** The `handle` of a route in `router.tsx`. */
export type RouteHandle = {
  crumb?: Crumb;
  width?: ContentWidth;
};

export function routeHandle(match: UIMatch): RouteHandle {
  const handle = match.handle;
  return handle !== null && typeof handle === "object" ? (handle as RouteHandle) : {};
}

/** The width the deepest route that names one asks for; full when none does. */
export function contentWidth(matches: UIMatch[]): ContentWidth {
  for (let index = matches.length - 1; index >= 0; index -= 1) {
    const width = routeHandle(matches[index]).width;
    if (width) {
      return width;
    }
  }
  return "full";
}

/** The project id in the address, when a project's page is open. */
export function projectIdOf(matches: UIMatch[]): number | null {
  const raw = matches[matches.length - 1]?.params.projectId;
  if (raw === undefined || !/^[1-9][0-9]{0,15}$/.test(raw)) {
    return null;
  }
  return Number(raw);
}
