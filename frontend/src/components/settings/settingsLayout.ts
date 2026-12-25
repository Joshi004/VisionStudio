import type { SettingItem } from "../../api/settings";

/**
 * How the Settings page is laid out (UI/UX revamp §4.17): the groups of the left navigation, the
 * sections inside each group, and which settings fold under **Advanced**.
 *
 * The backend sends each setting with its own `group` ("Shot duration", "Job limits"…). This file
 * places every key it knows; a setting it does not know yet still shows, in the navigation group
 * its backend group maps to (or a group of its own), so a new backend setting is never hidden.
 */

export type SettingsSectionSpec = {
  title: string;
  /** At most one line under the title. */
  description?: string;
  keys: readonly string[];
};

export type SettingsGroupSpec = {
  /** The name in the navigation, the heading and the `?tab=` value. */
  id: string;
  /** One line under the group's heading. */
  description: string;
  /** The heading over this group in the navigation. */
  area: SettingsArea;
  sections: readonly SettingsSectionSpec[];
  /** Technical settings, folded under **Advanced** at the end of the group. */
  advanced?: readonly string[];
  /** The backend groups (old tab names) that lead here, for `/settings?tab=` links made earlier. */
  aliases?: readonly string[];
};

export type SettingsArea = "Making videos" | "Models and services" | "Accounts and data";

export const SECRETS_TAB = "Secrets";
export const BACKUPS_TAB = "Backups";
export const YOUTUBE_TAB = "YouTube";
export const REMOTE_SERVER_TAB = "Remote server";

/** The groups in navigation order. Secrets and Backups have no settings of their own. */
export const SETTINGS_GROUPS: readonly SettingsGroupSpec[] = [
  {
    id: "Story and speech",
    area: "Making videos",
    description: "How long a story runs, how fast the voice speaks, and how recordings are cut.",
    aliases: ["Story", "Speech"],
    sections: [
      {
        title: "Story",
        keys: ["story_max_minutes", "story_words_per_minute", "reference_selection_method"],
      },
      { title: "Callouts", keys: ["callouts_per_minute_max", "callout_min_gap_ms"] },
      {
        title: "Speech",
        keys: ["speech_words_per_minute", "narration_unit_max_seconds", "dialogue_shot_margin_seconds"],
      },
      { title: "Recording", keys: ["recording_max_upload_mb"] },
    ],
    advanced: [
      "word_timing_match_threshold",
      "recording_min_boundary_pause_ms",
      "recording_transcription_piece_s",
      "recording_patch_pause_ms",
    ],
  },
  {
    id: "Shots and clips",
    area: "Making videos",
    description: "How long shots are planned to be, and how often a clip is made again on its own.",
    aliases: ["Shot duration"],
    sections: [
      { title: "Shot length", keys: ["shot_target_min_seconds", "shot_target_max_seconds"] },
      {
        title: "Automatic retries",
        keys: ["shot_take_max_retries", "shot_replan_max_tries", "shot_continuity_max_rounds"],
      },
    ],
    advanced: ["h3_min_shot_seconds", "h3_max_shot_seconds", "dialogue_match_threshold"],
  },
  {
    id: "Music",
    area: "Making videos",
    description: "Themes, cues, sound effects, and how loud the finished video is.",
    sections: [
      { title: "Themes", keys: ["music_max_themes", "music_theme_candidates", "music_theme_duration_s"] },
      { title: "Cues", keys: ["music_crossfade_ms"] },
      {
        title: "Levels under the voice",
        keys: [
          "music_duck_low_db",
          "music_duck_medium_db",
          "explainer_music_duck_db",
          "explainer_music_post_rise_db",
        ],
      },
      { title: "Sound effects", keys: ["sound_effect_takes", "sound_effect_level_db"] },
      { title: "Finished video", keys: ["render_loudness_lufs", "render_true_peak_db"] },
    ],
    advanced: [
      "music_plan_critic_rounds",
      "music_cue_wordings",
      "music_cue_handles_s",
      "music_cue_pushback_rounds",
      "music_take_max_retries",
      "music_place_tight_ms",
      "music_place_loose_ms",
      "music_place_widen_pct",
      "music_bed_shot_duck_db",
    ],
  },
  {
    id: "Graphics",
    area: "Making videos",
    description: "The Graphics lab and the graphics of an explainer.",
    aliases: ["Graphics lab"],
    sections: [{ title: "Graphics", keys: ["graphics_words_per_minute", "graphics_component_repairs"] }],
    advanced: ["graphics_max_parallel_renders", "motion_service_url"],
  },
  {
    id: "Language models",
    area: "Models and services",
    description: "Which language model writes each kind of text.",
    aliases: ["Language model"],
    sections: [
      { title: "Story", keys: ["llm_provider", "llm_model"] },
      { title: "Descriptions", keys: ["description_llm_provider", "description_llm_model"] },
      { title: "Image prompts", keys: ["image_prompt_llm_provider", "image_prompt_llm_model"] },
      { title: "Photo analysis", keys: ["vision_llm_model"] },
    ],
    advanced: ["llm_base_url"],
  },
  {
    id: "Image model",
    area: "Models and services",
    description: "How pictures are made.",
    sections: [{ title: "Pictures", keys: ["image_mode"] }],
  },
  {
    id: REMOTE_SERVER_TAB,
    area: "Models and services",
    description: "Where the remote server answers.",
    sections: [{ title: "Address", keys: ["gpu_api_base_url"] }],
    advanced: ["transcription_url", "gpu_partition"],
  },
  {
    id: "Limits",
    area: "Models and services",
    description: "How much work runs at the same time.",
    aliases: ["Job limits", "Remote server limits per model"],
    sections: [
      { title: "At the same time", keys: ["max_parallel_gpu_jobs", "max_parallel_paid_api_calls"] },
      {
        title: "Per model on the remote server",
        description: "0 means no limit of its own: only the overall limit above applies.",
        keys: [
          "max_parallel_h3_jobs",
          "max_parallel_ltx_jobs",
          "max_parallel_image_jobs",
          "max_parallel_tts_jobs",
          "max_parallel_transcription_jobs",
          "max_parallel_music_jobs",
          "max_parallel_qwen38_calls",
        ],
      },
    ],
    advanced: ["max_parallel_uploads", "max_parallel_downloads", "poll_interval_seconds"],
  },
  {
    id: YOUTUBE_TAB,
    area: "Accounts and data",
    description: "The connected channels, and how an upload starts.",
    sections: [{ title: "Uploads", keys: ["youtube_default_privacy", "youtube_auto_draft"] }],
  },
  {
    id: SECRETS_TAB,
    area: "Accounts and data",
    description: "Keys read from .env. They are never shown.",
    sections: [],
  },
  {
    id: BACKUPS_TAB,
    area: "Accounts and data",
    description: "The database snapshot in the files folder.",
    sections: [],
  },
];

export const SETTINGS_AREAS: readonly SettingsArea[] = [
  "Making videos",
  "Models and services",
  "Accounts and data",
];

/** A section with the settings it shows, in order. */
export type SettingsSection = {
  title: string;
  description?: string;
  settings: SettingItem[];
};

/** A navigation group with its settings placed. */
export type SettingsGroup = {
  spec: SettingsGroupSpec;
  sections: SettingsSection[];
  advanced: SettingItem[];
  /** Every setting of the group, in the order shown (sections, then Advanced). */
  all: SettingItem[];
};

const GROUP_BY_ALIAS = new Map<string, SettingsGroupSpec>();
for (const group of SETTINGS_GROUPS) {
  GROUP_BY_ALIAS.set(group.id.toLowerCase(), group);
  for (const alias of group.aliases ?? []) {
    GROUP_BY_ALIAS.set(alias.toLowerCase(), group);
  }
}

/**
 * The navigation group a `?tab=` value names: its own name, or an older tab name (a backend
 * group such as "Shot duration" or "Job limits"), in any case. Null when it names none.
 */
export function groupForTab(tab: string): string | null {
  return GROUP_BY_ALIAS.get(tab.trim().toLowerCase())?.id ?? null;
}

/**
 * Places the settings the backend sent into the navigation groups. Keys this file does not list
 * go to the group their backend group maps to, in a section named after that backend group; a
 * backend group that maps to nothing becomes a group of its own, before Secrets.
 */
export function buildSettingsGroups(settings: readonly SettingItem[]): SettingsGroup[] {
  const byKey = new Map(settings.map((setting) => [setting.key, setting]));
  const placed = new Set<string>();
  const take = (keys: readonly string[] | undefined) => {
    const found: SettingItem[] = [];
    for (const key of keys ?? []) {
      const setting = byKey.get(key);
      if (setting && !placed.has(key)) {
        placed.add(key);
        found.push(setting);
      }
    }
    return found;
  };

  const groups: SettingsGroup[] = SETTINGS_GROUPS.map((spec) => ({
    spec,
    sections: spec.sections
      .map((section) => ({
        title: section.title,
        description: section.description,
        settings: take(section.keys),
      }))
      .filter((section) => section.settings.length > 0),
    advanced: take(spec.advanced),
    all: [],
  }));

  // Settings this layout does not know yet.
  const extraGroups: SettingsGroup[] = [];
  for (const setting of settings) {
    if (placed.has(setting.key)) {
      continue;
    }
    placed.add(setting.key);
    const known = GROUP_BY_ALIAS.get(setting.group.toLowerCase());
    let group = known ? groups.find((candidate) => candidate.spec.id === known.id) : undefined;
    if (!group) {
      group = extraGroups.find((candidate) => candidate.spec.id === setting.group);
      if (!group) {
        group = {
          spec: {
            id: setting.group,
            area: "Models and services",
            description: "",
            sections: [],
          },
          sections: [],
          advanced: [],
          all: [],
        };
        extraGroups.push(group);
      }
    }
    let section = group.sections.find((candidate) => candidate.title === setting.group);
    if (!section) {
      section = { title: setting.group, settings: [] };
      group.sections.push(section);
    }
    section.settings.push(setting);
  }

  const secretsAt = groups.findIndex((group) => group.spec.id === SECRETS_TAB);
  groups.splice(secretsAt, 0, ...extraGroups);
  for (const group of groups) {
    group.all = [...group.sections.flatMap((section) => section.settings), ...group.advanced];
  }
  return groups;
}

/** Whether the setting's value differs from its built-in default. */
export function differsFromDefault(setting: SettingItem, value: string | number = setting.value) {
  return String(value) !== String(setting.default);
}

/** The words for a value: the name of a choice, "(blank)" for an empty text. */
export function valueText(setting: SettingItem, value: string | number): string {
  if (value === "") return "(blank)";
  return setting.choices?.find((choice) => choice.value === value)?.label ?? String(value);
}

/** The first sentence of a description: up to a full stop that is followed by a capital letter. */
export function firstSentence(text: string): string {
  return text.split(/(?<=[.!?])\s+(?=[A-Z])/)[0] ?? text;
}

/** The DOM id of a setting's row, for the search to scroll to. */
export function settingRowId(key: string): string {
  return `setting-${key}`;
}
