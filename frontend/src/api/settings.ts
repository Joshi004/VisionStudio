import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./client";
import { ApiError, detailMessage } from "./errors";
import { GPU_KEY } from "./gpu";
import type { components } from "./schema";

export type SettingItem = components["schemas"]["SettingItem"];

const SETTINGS_KEY = ["settings"] as const;

async function fetchSettings() {
  const { data, response } = await api.GET("/api/settings");
  if (!data) {
    throw new ApiError(`Could not load the settings (HTTP ${response.status}).`, response.status);
  }
  return data;
}

export function useSettings() {
  return useQuery({ queryKey: SETTINGS_KEY, queryFn: fetchSettings });
}

/** A changed URL also changes which stored remote server results (connection, API, banner) still apply. */
function useRefreshAfterChange() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: SETTINGS_KEY }),
      queryClient.invalidateQueries({ queryKey: GPU_KEY }),
    ]);
}

/** One setting to change: a new value, or back to its built-in default. */
export type SettingChange = {
  key: string;
  value: string | number;
  /** Back to the default: the saved value is removed (and the default saved when .env sets another). */
  reset: boolean;
};

export type SettingsSaveResult = {
  /** The settings as they apply now, for every change that was saved. */
  saved: SettingItem[];
  /** The changes that were not saved, with the reason. */
  failed: { key: string; error: unknown }[];
};

async function putSetting(key: string, value: string | number): Promise<SettingItem> {
  const { data, error, response } = await api.PUT("/api/settings/{key}", {
    params: { path: { key } },
    body: { value },
  });
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not save the setting (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}

async function deleteSetting(key: string): Promise<SettingItem> {
  const { data, error, response } = await api.DELETE("/api/settings/{key}", {
    params: { path: { key } },
  });
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not reset the setting (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}

async function applyChange(change: SettingChange): Promise<SettingItem> {
  if (!change.reset) {
    return putSetting(change.key, change.value);
  }
  // Removing the saved value brings back the .env value when there is one; the default is
  // what was asked for, so it is then saved as the value.
  const after = await deleteSetting(change.key);
  return String(after.value) === String(change.value) ? after : putSetting(change.key, change.value);
}

/**
 * Saves several settings at once (one group of the Settings page, UX-028). There is no batch
 * endpoint (D-8): each change is sent on its own, one after the other. A change the server
 * refuses is tried again after the others, because some settings are checked against each other
 * (the four shot lengths must stay in order) and the order of the saves can matter. Every change
 * that went through is kept; the others come back in `failed`.
 */
export function useSaveSettings() {
  const refresh = useRefreshAfterChange();
  return useMutation({
    meta: { errorTitle: "Could not save the settings", errorShownInline: true },
    mutationFn: async (changes: SettingChange[]): Promise<SettingsSaveResult> => {
      const saved: SettingItem[] = [];
      const failed: { key: string; error: unknown }[] = [];
      let pending = changes;
      while (pending.length > 0) {
        const refused: { change: SettingChange; error: unknown }[] = [];
        let progress = false;
        for (const change of pending) {
          try {
            saved.push(await applyChange(change));
            progress = true;
          } catch (error) {
            if (error instanceof ApiError && error.status === 422) {
              refused.push({ change, error });
            } else {
              failed.push({ key: change.key, error });
            }
          }
        }
        // Try the refused ones again only while something else went through in this round.
        if (!progress || refused.length === 0) {
          failed.push(...refused.map(({ change, error }) => ({ key: change.key, error })));
          break;
        }
        pending = refused.map(({ change }) => change);
      }
      return { saved, failed };
    },
    onSettled: (result) => (result && result.saved.length > 0 ? refresh() : undefined),
  });
}
