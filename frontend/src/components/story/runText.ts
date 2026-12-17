import type { PipelineScope } from "../../api/storyPipeline";

/** What a run of the story pipeline is asked to do, for the words that describe it. */
export type RunChoice = {
  scope: PipelineScope;
  /** How many scenes the run is limited to; 0 for the whole story. */
  sceneCount: number;
  /** How many out-of-date items the run would regenerate (scope `out_of_date`). */
  outOfDateCount: number;
  /** The step made again in the chosen scenes, by its label, or null. */
  remakeStep: string | null;
};

export function scenesText(count: number): string {
  return `${count} ${count === 1 ? "scene" : "scenes"}`;
}

/** The question before a run starts: "Run the whole pipeline?". */
export function runQuestion({ scope, sceneCount }: RunChoice): string {
  if (scope === "out_of_date") {
    return sceneCount > 0
      ? `Regenerate what is out of date in ${scenesText(sceneCount)}?`
      : "Regenerate what is out of date?";
  }
  return sceneCount > 0 ? `Run the pipeline for ${scenesText(sceneCount)}?` : "Run the whole pipeline?";
}

/** What the run does, in a sentence or two (§4.12: say what it starts). */
export function runDescription({ scope, sceneCount, outOfDateCount, remakeStep }: RunChoice): string {
  const scenes = scenesText(sceneCount);
  const sceneRun = sceneCount > 0;
  const what =
    scope === "out_of_date"
      ? outOfDateCount === 0
        ? sceneRun
          ? `It looks at ${scenes}.`
          : "It looks for what is out of date."
        : `It regenerates the ${outOfDateCount} out-of-date ${outOfDateCount === 1 ? "item" : "items"}${sceneRun ? ` of ${scenes}` : ""}, with what that makes necessary, and renders.`
      : sceneRun
        ? `It makes the missing work of ${scenes} (and the story-wide work that is missing), then renders each scene.`
        : "It runs every stage in order and makes whatever is missing, up to the rendered video.";
  const remake =
    remakeStep !== null
      ? ` It regenerates ${remakeStep.toLowerCase()} for every target of these scenes, and everything after it that this makes out of date.`
      : "";
  return `${what}${remake}`;
}

/** What any run starts: the count is not known before it runs, so it is said in words. */
export function runCostText(maxTries: number): string {
  return `Starts paid model calls and clips, speech and pictures on the remote server. How many depends on what is missing; a failed step is tried up to ${maxTries} times. You can stop the run at any time.`;
}
