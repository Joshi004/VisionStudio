import { H3_MAX_REFERENCES } from "../videoLab/videoLabView";

/** The fields of a reference picture (chosen or in the catalog) that its label is made from. */
export type PictureLike = {
  kind: string;
  view: string;
  variant: string;
  subject_name: string;
};

export function humanize(value: string): string {
  return value.replace(/_/g, " ");
}

/** What a picture is, in a few words: whose, which angle, which look or state. */
export function pictureLabel(picture: PictureLike): string {
  // The master picture of a place has the view `environment`; its other views have a name of
  // their own (PHASE-054).
  const view =
    picture.kind !== "environment"
      ? humanize(picture.view)
      : picture.view === "environment"
        ? "place"
        : `place, ${humanize(picture.view)} view`;
  const variant =
    picture.variant === "default" ? "" : `, ${humanize(picture.variant)}`;
  return `${picture.subject_name}: ${view}${variant}`;
}

/** Why a choice of a shot's pictures cannot be saved, one sentence each (none when it can). */
export function referenceProblems(count: number): string[] {
  if (count < 1) return ["Choose at least one picture: a shot needs one."];
  if (count > H3_MAX_REFERENCES) return [`Choose at most ${H3_MAX_REFERENCES} pictures: the video model takes no more.`];
  return [];
}
