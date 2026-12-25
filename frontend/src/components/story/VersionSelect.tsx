import { Select } from "@mantine/core";

type VersionSelectProps = {
  /** The versions, newest first. */
  versions: readonly { version: number }[];
  /** The version shown, or null when none is. */
  value: number | null;
  onChange: (version: number) => void;
};

/** The small picker of a versioned result ("Version 3 (newest)"), above the result. */
export function VersionSelect({ versions, value, onChange }: VersionSelectProps) {
  return (
    <Select
      aria-label="Version"
      size="xs"
      w={190}
      allowDeselect={false}
      data={versions.map((version, index) => ({
        value: String(version.version),
        label: `Version ${version.version}${index === 0 ? " (newest)" : ""}`,
      }))}
      value={value === null ? null : String(value)}
      onChange={(next) => next !== null && onChange(Number(next))}
    />
  );
}
