import type { Cost } from "../cost";

/*
 * Loading the next item ahead (§4.14), and adding up costs for the bulk bar.
 */

const warmed = new Set<string>();
const IMAGE = /\/api\/media\/poster\/|\.(jpe?g|png|webp|gif)(\?|$)/i;

/**
 * Starts loading these URLs into the browser's cache, once each per tab: pictures (posters) as
 * images, videos and sounds with a low-priority fetch, so the next item's media is there when the
 * owner moves on. Failures are ignored: the item loads normally then.
 */
export function prefetchMedia(urls: readonly string[]): void {
  for (const url of urls) {
    if (!url || warmed.has(url)) continue;
    warmed.add(url);
    if (IMAGE.test(url)) {
      const image = new Image();
      image.decoding = "async";
      image.src = url;
    } else {
      void fetch(url, { priority: "low" } as RequestInit).then(
        (response) => response.blob(),
        () => warmed.delete(url),
      );
    }
  }
}

/** The costs of several items as one (counts added up; "up to" when any is). */
export function addCosts(costs: readonly (Cost | undefined)[]): Cost {
  const total: Cost = {};
  for (const cost of costs) {
    if (cost === undefined) continue;
    total.paidCalls = (total.paidCalls ?? 0) + (cost.paidCalls ?? 0);
    total.paidJobs = (total.paidJobs ?? 0) + (cost.paidJobs ?? 0);
    total.remoteJobs = (total.remoteJobs ?? 0) + (cost.remoteJobs ?? 0);
    if (cost.dollars !== undefined) total.dollars = (total.dollars ?? 0) + cost.dollars;
    if (cost.remoteUnit !== undefined) total.remoteUnit = cost.remoteUnit;
    if (cost.remoteUnitPlural !== undefined) total.remoteUnitPlural = cost.remoteUnitPlural;
    if (cost.upTo) total.upTo = true;
  }
  return total;
}
