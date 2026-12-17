import { useParams } from "react-router";

/** The project of the page the inspector is on. */
export function useProjectIdParam(): number {
  const { projectId } = useParams();
  return Number(projectId);
}

/** The tabs of a character's card (UX-025). */
export const CHARACTER_TABS = [
  { value: "overview", label: "Overview" },
  { value: "definition", label: "Definition" },
  { value: "looks", label: "Looks" },
  { value: "details", label: "Details" },
];

/** The tabs of a place's card (UX-025). */
export const ENVIRONMENT_TABS = [
  { value: "overview", label: "Overview" },
  { value: "views", label: "Views" },
  { value: "states", label: "States" },
  { value: "definition", label: "Definition" },
  { value: "details", label: "Details" },
];
