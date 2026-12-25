import { useCallback } from "react";

import { urlParam, useUrlParam, useUrlState, type UrlCodec } from "../../../ui/useUrlState";

/** The most runs Compare shows at once (§4.16). */
export const MAX_COMPARE = 4;

const POSITIVE_INTEGER = /^[1-9][0-9]{0,15}$/;

/** A list of ids as one parameter (`?compare=12,15,18`), at most `max` of them, no repeats. */
export function idListParam(max = MAX_COMPARE): UrlCodec<number[]> {
  return {
    parse: (values) => {
      const ids: number[] = [];
      for (const part of (values[0] ?? "").split(",")) {
        const number = POSITIVE_INTEGER.test(part) ? Number(part) : NaN;
        if (Number.isSafeInteger(number) && !ids.includes(number) && ids.length < max) {
          ids.push(number);
        }
      }
      return ids;
    },
    serialize: (value) => (value.length === 0 ? [] : [value.join(",")]),
    defaultValue: [],
  };
}

const RUN_PARAM = urlParam.id();

/**
 * The open run of a playground, in the address (`?run=12`): a reload, a link or coming back to
 * the tab reopens it. Opening adds a history entry, so Back closes it again.
 */
export function useOpenRun(name = "run") {
  const [openId, setOpenId] = useUrlParam(name, RUN_PARAM, { history: "push" });
  const open = useCallback((id: number | null) => setOpenId(id), [setOpenId]);
  return [openId, open] as const;
}

const COMPARE_SCHEMA = { compare: idListParam() };

/** The runs side by side (`?compare=12,15`), two to four of them; empty when closed. */
export function useCompareRuns() {
  const [values, update] = useUrlState(COMPARE_SCHEMA, { history: "push" });
  const set = useCallback((ids: number[]) => update({ compare: ids.slice(0, MAX_COMPARE) }), [update]);
  return [values.compare, set] as const;
}

/**
 * The codec of a playground's sub-tabs; the first one is the default. Make it once, outside the
 * component: `const MUSIC_VIEWS = labViews(["generate", "edit", "trials"])`.
 */
export function labViews<const T extends string>(views: readonly T[]): UrlCodec<T> {
  return urlParam.oneOf(views, views[0]);
}

/** A playground's sub-tab in the address (`?view=edit`). */
export function useLabView<T extends string>(codec: UrlCodec<T>) {
  return useUrlParam("view", codec);
}
