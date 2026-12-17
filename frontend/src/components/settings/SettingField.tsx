import { Badge, Button, NumberInput, Select, Text, TextInput, Tooltip } from "@mantine/core";

import type { SettingItem } from "../../api/settings";
import { InfoHint } from "../../ui/InfoHint";
import { differsFromDefault, firstSentence, settingRowId, valueText } from "./settingsLayout";
import { sameValue } from "./settingsDraft";
import classes from "./settings.module.css";

function settingInputId(key: string): string {
  return `setting-input-${key}`;
}

/** Text shown as Markdown in the info popover, with Markdown's own characters escaped. */
function plain(text: string): string {
  return text.replace(/([\\`*_[\]#<>|])/g, "\\$1");
}

/** The info popover: the whole description, the default, the .env name and the address called. */
function infoText(setting: SettingItem): string {
  const lines = [plain(setting.help), `Default: ${plain(valueText(setting, setting.default))}.`];
  if (setting.env_var) {
    lines.push(`Can also be set in .env as ${plain(setting.env_var)} (a value saved here wins).`);
  }
  if (setting.will_call) {
    lines.push(
      `Will call: ${plain(setting.will_call)}` +
        (setting.value === "" ? " (blank, so the remote server address is used)." : "."),
    );
  }
  return lines.join("\n\n");
}

/** Strings that are addresses or model ids are drawn in the monospace font (D-3). */
function isCodeLike(setting: SettingItem): boolean {
  return setting.value_type === "string" && !setting.choices;
}

export type SettingFieldProps = {
  setting: SettingItem;
  /** The value in the form. */
  value: string | number;
  onChange: (value: string | number) => void;
  /** A problem the browser found, or the server's answer to the last save. */
  error?: string;
  /** Tinted for a moment: the search led here. */
  flash?: boolean;
};

/**
 * One setting of a Settings group (§4.17): its name with the full description behind ⓘ, one line
 * of description, the field, and — when the value differs from the built-in default — "Changed"
 * with the default and **Reset**, which puts the default in the field (saved with the group).
 */
export function SettingField({ setting, value, onChange, error, flash = false }: SettingFieldProps) {
  const inputId = settingInputId(setting.key);
  const dirty = !sameValue(value, setting.value);
  const changed = differsFromDefault(setting, value);
  const negative = setting.min_value === null || setting.min_value < 0;
  const cut = setting.label.lastIndexOf(" ") + 1;
  const labelHead = setting.label.slice(0, cut);
  const labelTail = setting.label.slice(cut);

  let control;
  if (setting.value_type === "integer") {
    control = (
      <NumberInput
        id={inputId}
        value={value}
        onChange={(next) => onChange(typeof next === "number" ? next : next.trim() === "" ? "" : next)}
        min={setting.min_value ?? undefined}
        max={setting.max_value ?? undefined}
        allowDecimal={false}
        allowNegative={negative}
        clampBehavior="none"
        error={error}
      />
    );
  } else if (setting.choices) {
    control = (
      <Select
        id={inputId}
        data={setting.choices.map((choice) => ({ value: choice.value, label: choice.label }))}
        value={String(value)}
        onChange={(next) => next !== null && onChange(next)}
        allowDeselect={false}
        error={error}
      />
    );
  } else {
    control = (
      <TextInput
        id={inputId}
        className={isCodeLike(setting) ? classes.mono : undefined}
        value={String(value)}
        onChange={(event) => onChange(event.currentTarget.value)}
        placeholder={setting.allow_blank ? "(blank)" : undefined}
        spellCheck={false}
        error={error}
      />
    );
  }

  return (
    <div className={classes.row} id={settingRowId(setting.key)} data-flash={flash || undefined}>
      <div>
        <div className={classes.labelRow}>
          {dirty && (
            <Tooltip label="Changed here, not saved yet">
              <span className={classes.dirtyDot} role="img" aria-label="Not saved yet" />
            </Tooltip>
          )}
          <label className={classes.label} htmlFor={inputId}>
            {labelHead}
          </label>
          {/* The last word and the info mark never part (a second label for the same field). */}
          <span className={classes.labelTail}>
            <label className={classes.label} htmlFor={inputId}>
              {labelTail}
            </label>
            <span className={classes.inlineMark}>
              <InfoHint label={`About ${setting.label}`} width={380}>
                {infoText(setting)}
              </InfoHint>
            </span>
          </span>
          {changed && (
            <Tooltip label={`Differs from the default: ${valueText(setting, setting.default)}`} multiline maw={320}>
              <Badge size="sm" variant="light" color="gray" className={classes.changedBadge}>
                Changed
              </Badge>
            </Tooltip>
          )}
        </div>
        <div className={classes.line}>{firstSentence(setting.help)}</div>
        {setting.note && (
          <Text size="xs" c="orange" mt={4}>
            {setting.note}
          </Text>
        )}
      </div>
      <div className={classes.control}>
        {control}
        {changed ? (
          <div className={classes.defaultLine}>
            <span className={classes.defaultValue} title={valueText(setting, setting.default)}>
              Default: {valueText(setting, setting.default)}
            </span>
            <Button
              variant="subtle"
              size="compact-xs"
              onClick={() => onChange(setting.default)}
              aria-label={`Reset ${setting.label} to the default`}
            >
              Reset
            </Button>
          </div>
        ) : (
          setting.source === "environment" &&
          !dirty && <div className={classes.defaultLine}>From .env ({setting.env_var})</div>
        )}
      </div>
    </div>
  );
}
