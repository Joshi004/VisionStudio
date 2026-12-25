import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

/** Every remembered lab value starts with this, then the lab's name: `visionaistd.lab.form.image`. */
const PREFIX = "visionaistd.lab";

/** How long a burst of typing is held before it is written to the browser's storage. */
const WRITE_DELAY_MS = 400;

function readJson(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? undefined : (JSON.parse(raw) as unknown);
  } catch {
    return undefined;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or switched off: the form still works, it is only not remembered.
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * A stored form laid over the defaults: a field the stored copy lacks (added since) takes the
 * default, and a field whose type changed since is dropped, so an old copy never breaks a form.
 */
export function mergeStored<T extends object>(defaults: T, stored: unknown): T {
  if (!isRecord(stored)) {
    return defaults;
  }
  const merged: Record<string, unknown> = { ...(defaults as Record<string, unknown>) };
  for (const [name, fallback] of Object.entries(defaults as Record<string, unknown>)) {
    const value = stored[name];
    if (value === undefined) {
      continue;
    }
    const sameShape =
      fallback === null ||
      value === null ||
      (Array.isArray(fallback) ? Array.isArray(value) : typeof value === typeof fallback);
    if (sameShape) {
      merged[name] = value;
    }
  }
  return merged as T;
}

/**
 * A lab form's values, remembered in this browser (§4.16): they survive a tab switch, a reload
 * and the next visit. `reset()` goes back to the defaults. The values are written a moment after
 * the last change, so typing stays smooth.
 */
export function useRememberedForm<T extends object>(
  lab: string,
  defaults: T,
): readonly [T, Dispatch<SetStateAction<T>>, () => void] {
  const key = `${PREFIX}.form.${lab}`;
  const [value, setValue] = useState<T>(() => mergeStored(defaults, readJson(key)));
  const latest = useRef(value);

  useEffect(() => {
    latest.current = value;
    const timer = window.setTimeout(() => writeJson(key, value), WRITE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [key, value]);

  // A change made just before leaving the page is still written.
  useEffect(() => {
    const flush = () => writeJson(key, latest.current);
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [key]);

  const reset = useCallback(() => setValue(defaults), [defaults]);
  return [value, setValue, reset] as const;
}

/** A named copy of a form's values, kept in this browser. */
export type Preset<T> = { name: string; values: T; savedAt: string };

export type Presets<T> = {
  list: Preset<T>[];
  /** Saves the values under this name, replacing a preset of the same name. */
  save: (name: string, values: T) => void;
  remove: (name: string) => void;
};

/**
 * A lab's presets: named sets of form values, kept in this browser, newest first. Loading one
 * lays it over the defaults like a remembered form, so an old preset never breaks the form.
 */
export function usePresets<T extends object>(lab: string): Presets<T> {
  const key = `${PREFIX}.presets.${lab}`;
  const [list, setList] = useState<Preset<T>[]>(() => {
    const stored = readJson(key);
    return Array.isArray(stored)
      ? stored.filter(
          (entry): entry is Preset<T> =>
            isRecord(entry) && typeof entry.name === "string" && isRecord(entry.values),
        )
      : [];
  });

  const update = useCallback(
    (change: (current: Preset<T>[]) => Preset<T>[]) => {
      setList((current) => {
        const next = change(current);
        writeJson(key, next);
        return next;
      });
    },
    [key],
  );

  const save = useCallback(
    (name: string, values: T) =>
      update((current) => [
        { name, values, savedAt: new Date().toISOString() },
        ...current.filter((entry) => entry.name !== name),
      ]),
    [update],
  );
  const remove = useCallback(
    (name: string) => update((current) => current.filter((entry) => entry.name !== name)),
    [update],
  );
  return { list, save, remove };
}

/** A small remembered choice of a lab (an open section, a view): `visionaistd.lab.<name>`. */
export function useRememberedFlag(name: string, defaultValue: boolean) {
  const key = `${PREFIX}.${name}`;
  const [value, setValue] = useState<boolean>(() => {
    const stored = readJson(key);
    return typeof stored === "boolean" ? stored : defaultValue;
  });
  const set = useCallback(
    (next: boolean) => {
      setValue(next);
      writeJson(key, next);
    },
    [key],
  );
  return [value, set] as const;
}
