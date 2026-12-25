import { useCallback } from "react";
import { useSearchParams } from "react-router";

const PARAM = "role";

/** The role named in `?role=`, or null when the address has none or has something else. */
export function roleFrom(value: string | null): string | null {
  return value !== null && /^[a-z_]{1,32}$/.test(value) ? value : null;
}

/**
 * The open role is kept in the address (`/lab/sounds?role=pop`), so a role can be linked to.
 * Opening one adds a history entry, so the browser's back button returns to the roles.
 * `open(null)` goes back to them.
 */
export function useOpenKitRole(): readonly [string | null, (name: string | null) => void] {
  const [params, setParams] = useSearchParams();
  const openName = roleFrom(params.get(PARAM));

  const open = useCallback(
    (name: string | null) => {
      setParams((current) => {
        const next = new URLSearchParams(current);
        if (name === null) {
          next.delete(PARAM);
        } else {
          next.set(PARAM, name);
        }
        return next;
      });
    },
    [setParams],
  );

  return [openName, open] as const;
}
