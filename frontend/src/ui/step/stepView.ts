import { urlParam } from "../useUrlState";

/** How a step's items are drawn: cards in a grid, or rows in a list. */
export type StepView = "grid" | "list";

/** The address parameter of a step's view (`?view=list`), so a link reopens the same view. */
export const STEP_VIEW_PARAM = urlParam.oneOf(["grid", "list"] as const, "grid");
