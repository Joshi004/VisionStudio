import { Checkbox } from "@mantine/core";

import { SERVER_CLEANUP_CHOICE } from "./serverCleanup";

type ServerCleanupCheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
};

/**
 * The choice, in the dialogs that delete one item, to also clean up the remote server. It is never
 * ticked for the user: the dialog keeps the value in its own state and starts it unticked each
 * time it opens. The bulk `DeleteDialog` offers the same choice (`SERVER_CLEANUP_CHOICE`).
 */
export function ServerCleanupCheckbox({ checked, onChange, disabled }: ServerCleanupCheckboxProps) {
  return (
    <Checkbox
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.currentTarget.checked)}
      label={SERVER_CLEANUP_CHOICE.label}
      description={SERVER_CLEANUP_CHOICE.description}
    />
  );
}
