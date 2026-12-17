import type { SettingChange, SettingItem } from "../../api/settings";

/** A group's values by setting key: numbers for whole-number settings ("" while a field is empty). */
export type SettingValues = Record<string, string | number>;

export function savedValues(settings: readonly SettingItem[]): SettingValues {
  const values: SettingValues = {};
  for (const setting of settings) {
    values[setting.key] = setting.value;
  }
  return values;
}

export function sameValue(a: string | number | undefined, b: string | number | undefined): boolean {
  return String(a) === String(b);
}

/** The four shot lengths, from the smallest to the largest (the backend's `DURATION_ORDER`). */
const DURATION_ORDER = [
  "h3_min_shot_seconds",
  "shot_target_min_seconds",
  "shot_target_max_seconds",
  "h3_max_shot_seconds",
] as const;

const DURATION_NAMES: Record<(typeof DURATION_ORDER)[number], string> = {
  h3_min_shot_seconds: "the H3 minimum",
  shot_target_min_seconds: "the planning target minimum",
  shot_target_max_seconds: "the planning target maximum",
  h3_max_shot_seconds: "the H3 maximum",
};

export type SettingsCheck = {
  /** Why Save cannot be pressed, for the save bar ("Poll interval (seconds): enter a number from 10 to 300."). */
  problems: string[];
  /** The same, at the fields. */
  fieldErrors: Record<string, string>;
};

/**
 * The checks the browser can make before saving, with the server's words: a whole number in its
 * range, a text that may not be blank, and the four shot lengths in order. The server checks
 * everything again (addresses, model names) and its answer goes to the field.
 */
export function checkSettings(settings: readonly SettingItem[], draft: SettingValues): SettingsCheck {
  const problems: string[] = [];
  const fieldErrors: Record<string, string> = {};
  const add = (setting: SettingItem, message: string) => {
    fieldErrors[setting.key] = message;
    problems.push(`${setting.label}: ${message.charAt(0).toLowerCase()}${message.slice(1)}`);
  };

  for (const setting of settings) {
    const value = draft[setting.key];
    if (setting.value_type === "integer") {
      if (typeof value !== "number" || !Number.isInteger(value)) {
        add(setting, "Enter a whole number.");
        continue;
      }
      const low = setting.min_value;
      const high = setting.max_value;
      if (low !== null && high !== null && (value < low || value > high)) {
        add(setting, `Enter a number from ${low} to ${high}.`);
      }
    } else if (String(value ?? "").trim() === "" && !setting.allow_blank) {
      add(setting, setting.key.endsWith("_url") ? "Enter an address." : "Enter a value.");
    }
  }

  // The four shot lengths must stay in order, as the server checks on every save.
  const byKey = new Map(settings.map((setting) => [setting.key, setting]));
  if (DURATION_ORDER.every((key) => byKey.has(key))) {
    for (let index = 0; index + 1 < DURATION_ORDER.length; index += 1) {
      const lower = DURATION_ORDER[index];
      const upper = DURATION_ORDER[index + 1];
      const low = draft[lower];
      const high = draft[upper];
      if (typeof low !== "number" || typeof high !== "number" || fieldErrors[lower] || fieldErrors[upper]) {
        continue;
      }
      if (low > high) {
        const name = DURATION_NAMES[lower];
        const message =
          `${name.charAt(0).toUpperCase()}${name.slice(1)} (${low} s) is above ${DURATION_NAMES[upper]} ` +
          `(${high} s). Keep the H3 minimum, the target range and the H3 maximum in that order.`;
        fieldErrors[lower] = message;
        fieldErrors[upper] = message;
        problems.push(message);
        break;
      }
    }
  }
  return { problems, fieldErrors };
}

/**
 * What a save sends: every setting the draft changed, as a value or back to the default.
 *
 * The server checks each shot length against the other three as they are at that moment, so the
 * lengths that grow are sent first, from the largest down, then the ones that shrink, from the
 * smallest up: every step on the way is then in order when the end result is.
 */
export function changesFor(
  settings: readonly SettingItem[],
  base: SettingValues,
  draft: SettingValues,
): SettingChange[] {
  const changes: SettingChange[] = [];
  for (const setting of settings) {
    const value = draft[setting.key];
    if (value === undefined || sameValue(value, base[setting.key])) {
      continue;
    }
    const sent = setting.value_type === "string" ? String(value).trim() : value;
    changes.push({ key: setting.key, value: sent, reset: sameValue(sent, setting.default) });
  }
  const order = (change: SettingChange): number => {
    const index = (DURATION_ORDER as readonly string[]).indexOf(change.key);
    if (index < 0) {
      return 0;
    }
    const grows = Number(change.value) > Number(base[change.key]);
    return grows ? 1 + (DURATION_ORDER.length - index) : 1 + DURATION_ORDER.length + index + 1;
  };
  // A stable sort: settings that are not shot lengths keep their place, first.
  return changes
    .map((change, index) => ({ change, index }))
    .sort((a, b) => order(a.change) - order(b.change) || a.index - b.index)
    .map(({ change }) => change);
}
