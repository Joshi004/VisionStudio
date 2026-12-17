import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";

/**
 * How one search parameter is read from and written to the address. `parse` gets every value
 * the parameter has (most have one) and must accept anything a person could type: a value it
 * does not know gives the default. A value equal to the default is left out of the address.
 */
export type UrlCodec<T> = {
  parse: (values: string[]) => T;
  serialize: (value: T) => string[];
  defaultValue: T;
};

const POSITIVE_INTEGER = /^[1-9][0-9]{0,15}$/;

function positiveInteger(value: string | undefined): number | null {
  if (value === undefined || !POSITIVE_INTEGER.test(value)) {
    return null;
  }
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : null;
}

/** The codecs for the parameters the app keeps in the address. */
export const urlParam = {
  /** Free text, such as a search. */
  string(defaultValue = ""): UrlCodec<string> {
    return {
      parse: (values) => values[0] ?? defaultValue,
      serialize: (value) => [value],
      defaultValue,
    };
  },

  /** One of a fixed list: a filter, a tab, a view. */
  oneOf<const T extends string>(values: readonly T[], defaultValue: T): UrlCodec<T> {
    return {
      parse: (found) => values.find((value) => value === found[0]) ?? defaultValue,
      serialize: (value) => [value],
      defaultValue,
    };
  },

  /** Any number of a fixed list, as a repeated parameter (`?status=failed&status=queued`). */
  listOf<const T extends string>(values: readonly T[]): UrlCodec<T[]> {
    return {
      parse: (found) => values.filter((value) => found.includes(value)),
      serialize: (value) => value,
      defaultValue: [],
    };
  },

  /** An id: a positive whole number, or null. A stray value never reaches the server as an id. */
  id(): UrlCodec<number | null> {
    return {
      parse: (found) => positiveInteger(found[0]),
      serialize: (value) => (value === null ? [] : [String(value)]),
      defaultValue: null,
    };
  },

  /** A page or a count: a positive whole number, with a default. */
  page(defaultValue = 1): UrlCodec<number> {
    return {
      parse: (found) => positiveInteger(found[0]) ?? defaultValue,
      serialize: (value) => [String(value)],
      defaultValue,
    };
  },

  /** On or off: `?compare=1`. */
  flag(): UrlCodec<boolean> {
    return {
      parse: (found) => found[0] === "1",
      serialize: (value) => (value ? ["1"] : []),
      defaultValue: false,
    };
  },
};

// `any`: each parameter has its own type; UrlValues gives each one back.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Schema = Record<string, UrlCodec<any>>;

export type UrlValues<S extends Schema> = {
  [K in keyof S]: S[K] extends UrlCodec<infer T> ? T : never;
};

export type UrlUpdate<S extends Schema> =
  | Partial<UrlValues<S>>
  | ((current: UrlValues<S>) => Partial<UrlValues<S>>);

export type UrlStateOptions = {
  /**
   * `replace` (the default) changes the address without a history entry, for filters and tabs;
   * `push` adds one, so Back returns, for opening an item.
   */
  history?: "replace" | "push";
};

function sameValues(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function read<S extends Schema>(schema: S, params: URLSearchParams): UrlValues<S> {
  const values: Record<string, unknown> = {};
  for (const [name, codec] of Object.entries(schema)) {
    values[name] = codec.parse(params.getAll(name));
  }
  return values as UrlValues<S>;
}

/**
 * Typed search parameters: filters, the open item and tabs live in the address, so a reload, a
 * link or Back reopens the same view (§4.9). Parameters the schema does not name are kept.
 *
 * Define the schema once, outside the component:
 *
 * ```ts
 * const REVIEW_URL = { filter: urlParam.oneOf(["all", "to_review", "failed"], "all"), item: urlParam.id() };
 * const [url, setUrl] = useUrlState(REVIEW_URL);
 * setUrl({ filter: "failed" });                  // replaces the entry
 * setUrl({ item: 12 }, { history: "push" });     // Back closes the item again
 * ```
 */
export function useUrlState<S extends Schema>(
  schema: S,
  options: UrlStateOptions = {},
): readonly [UrlValues<S>, (update: UrlUpdate<S>, options?: UrlStateOptions) => void] {
  const [params, setParams] = useSearchParams();
  const key = params.toString();
  // Parsed again only when the address or the schema changes, so the object is stable.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const values = useMemo(() => read(schema, params), [schema, key]);
  const defaultHistory = options.history ?? "replace";

  const update = useCallback(
    (change: UrlUpdate<S>, callOptions?: UrlStateOptions) => {
      setParams(
        (current) => {
          const patch = typeof change === "function" ? change(read(schema, current)) : change;
          const next = new URLSearchParams(current);
          for (const [name, value] of Object.entries(patch)) {
            const codec = schema[name];
            if (codec === undefined) {
              continue;
            }
            next.delete(name);
            const written = codec.serialize(value);
            if (!sameValues(written, codec.serialize(codec.defaultValue))) {
              written.forEach((item) => next.append(name, item));
            }
          }
          return next;
        },
        { replace: (callOptions?.history ?? defaultHistory) === "replace" },
      );
    },
    [schema, setParams, defaultHistory],
  );

  return [values, update] as const;
}

/** One typed search parameter: `const [tab, setTab] = useUrlParam("tab", TAB_CODEC)`. */
export function useUrlParam<T>(
  name: string,
  codec: UrlCodec<T>,
  options: UrlStateOptions = {},
): readonly [T, (value: T, options?: UrlStateOptions) => void] {
  const schema = useMemo(() => ({ [name]: codec }) as Record<string, UrlCodec<T>>, [name, codec]);
  const [values, update] = useUrlState(schema, options);
  const set = useCallback(
    (value: T, callOptions?: UrlStateOptions) => update({ [name]: value }, callOptions),
    [name, update],
  );
  return [values[name] as T, set] as const;
}
