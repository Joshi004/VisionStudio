import { urlParam } from "../../ui/useUrlState";
import type { ReviewFilter } from "./reviewMarks";

/**
 * The review filter of the Graphics and the Graphic briefs steps, in the address (`?filter=to_review`),
 * so a link reopens the same view.
 */
export const REVIEW_FILTER_PARAM = urlParam.oneOf<ReviewFilter>(["all", "to_review"], "all");
