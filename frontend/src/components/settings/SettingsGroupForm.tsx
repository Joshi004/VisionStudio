import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { describeError } from "../../api/errors";
import { useSaveSettings, type SettingItem } from "../../api/settings";
import { Disclosure } from "../../ui/Disclosure";
import { FormSection, FormShell, useFormDraft } from "../../ui/forms";
import { notify } from "../../ui/notify";
import { SettingField } from "./SettingField";
import { settingRowId, type SettingsGroup } from "./settingsLayout";
import { changesFor, checkSettings, sameValue, savedValues, type SettingValues } from "./settingsDraft";
import classes from "./settings.module.css";

/** A setting the search led to: scrolled to, tinted and focused once (`nonce` repeats it). */
export type SettingTarget = { key: string; nonce: number };

export type SettingsGroupFormProps = {
  group: SettingsGroup;
  target: SettingTarget | null;
};

/**
 * One group of the Settings page on `FormShell` (UX-028): its sections, the technical settings
 * under **Advanced**, and the sticky save bar, so several changes are saved together. Leaving the
 * group or the page with changes asks first (the leave guard).
 */
export function SettingsGroupForm({ group, target }: SettingsGroupFormProps) {
  const settings = group.all;
  const form = useFormDraft<SettingValues>(savedValues(settings));
  const { draft, base } = form;
  const save = useSaveSettings();
  // The server's answer to the last save, per setting; cleared at the field once it changes.
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [flashKey, setFlashKey] = useState<string | null>(null);

  const check = useMemo(() => checkSettings(settings, draft), [settings, draft]);
  const errorAt = (key: string) => check.fieldErrors[key] ?? serverErrors[key];

  const advancedKeys = useMemo(() => new Set(group.advanced.map((setting) => setting.key)), [group]);
  // Advanced opens by itself when something inside it changed, is wrong, or was searched for.
  const advancedNeeded = group.advanced.some(
    (setting) =>
      !sameValue(draft[setting.key], base[setting.key]) ||
      errorAt(setting.key) !== undefined ||
      flashKey === setting.key,
  );

  // The search led to a setting: open Advanced if needed (while rendering, so the row is there
  // at once), then scroll to it, tint it and focus it.
  const [handledNonce, setHandledNonce] = useState<number | null>(null);
  const targetHere =
    target !== null && settings.some((setting) => setting.key === target.key) ? target : null;
  if (targetHere !== null && targetHere.nonce !== handledNonce) {
    setHandledNonce(targetHere.nonce);
    setFlashKey(targetHere.key);
    if (advancedKeys.has(targetHere.key)) {
      setAdvancedOpen(true);
    }
  }

  useEffect(() => {
    if (flashKey === null) {
      return;
    }
    // After Advanced has opened (its Collapse animates), so the row is where it will stay.
    const scroll = window.setTimeout(() => {
      const row = document.getElementById(settingRowId(flashKey));
      row?.scrollIntoView({ block: "center", behavior: "smooth" });
      row?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
    }, 220);
    const clear = window.setTimeout(() => setFlashKey(null), 2200);
    return () => {
      window.clearTimeout(scroll);
      window.clearTimeout(clear);
    };
  }, [flashKey, handledNonce]);

  function change(key: string, value: string | number) {
    form.set(key, value);
    setSaveError(null);
    if (serverErrors[key] !== undefined) {
      setServerErrors((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
  }

  function submit() {
    const changes = changesFor(settings, base, draft);
    if (changes.length === 0) {
      return;
    }
    setSaveError(null);
    setServerErrors({});
    save.mutate(changes, {
      onSuccess: ({ saved, failed }) => {
        // What went through becomes the new start; what did not stays in the form, with the reason.
        const savedNow: SettingValues = { ...base };
        for (const item of saved) {
          savedNow[item.key] = item.value;
        }
        form.acceptSaved(savedNow);
        if (failed.length > 0) {
          const kept: SettingValues = {};
          const errors: Record<string, string> = {};
          for (const failure of failed) {
            kept[failure.key] = draft[failure.key];
            errors[failure.key] = describeError(failure.error);
          }
          form.update((current) => ({ ...current, ...kept }));
          setServerErrors(errors);
          // One reason for all (the backend did not answer) is said once; otherwise each field says its own.
          const reasons = new Set(Object.values(errors));
          setSaveError(
            reasons.size === 1
              ? [...reasons][0]
              : `${failed.length} settings were not saved. Each one says why.`,
          );
          if (saved.length > 0) {
            notify.success(`${saved.length} of ${changes.length} changes saved.`);
          }
          return;
        }
        notify.success(saved.length === 1 ? "Setting saved." : `${saved.length} settings saved.`);
      },
      onError: (error) => setSaveError(describeError(error)),
    });
  }

  const field = (setting: SettingItem): ReactNode => (
    <SettingField
      key={setting.key}
      setting={setting}
      value={draft[setting.key] ?? setting.value}
      onChange={(value) => change(setting.key, value)}
      error={errorAt(setting.key)}
      flash={flashKey === setting.key}
    />
  );

  return (
    <FormShell
      dirty={form.dirty}
      onSave={submit}
      onDiscard={() => {
        form.discard();
        setServerErrors({});
        setSaveError(null);
      }}
      saving={save.isPending}
      problems={check.problems}
      error={saveError}
      onLoadNewer={form.hasNewer ? form.loadNewer : null}
    >
      {group.sections.map((section) => (
        <FormSection key={section.title} title={section.title} description={section.description}>
          <div className={classes.fields}>{section.settings.map(field)}</div>
        </FormSection>
      ))}
      {group.advanced.length > 0 && (
        <Disclosure
          label="Advanced"
          count={group.advanced.length}
          opened={advancedOpen || advancedNeeded}
          onChange={setAdvancedOpen}
          title="Technical settings that rarely need changing"
        >
          <div className={classes.advancedCard}>
            <div className={classes.fields}>{group.advanced.map(field)}</div>
          </div>
        </Disclosure>
      )}
    </FormShell>
  );
}
