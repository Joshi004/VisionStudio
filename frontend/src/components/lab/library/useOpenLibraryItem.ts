import { useCallback, useMemo } from "react";

import { urlParam, useUrlState } from "../../../ui/useUrlState";

/**
 * The open item of a library, in the address (`/lab/characters?character=12`), so an item page can
 * be linked to and a reload keeps it. Opening one adds a history entry, so Back returns to the
 * grid; `open(null)` goes back to it. Opening or closing an item also clears the item page's own
 * parameters (its tab, `?tab=`), so the next item opens on its first tab.
 */
export function useOpenLibraryItem(param: string, itemParams: readonly string[] = ["tab"]) {
  const itemKey = itemParams.join(",");
  const schema = useMemo(() => {
    const entries: Record<string, ReturnType<typeof urlParam.string> | ReturnType<typeof urlParam.id>> = {
      [param]: urlParam.id(),
    };
    for (const name of itemKey === "" ? [] : itemKey.split(",")) {
      entries[name] = urlParam.string("");
    }
    return entries;
  }, [param, itemKey]);
  const [url, setUrl] = useUrlState(schema, { history: "push" });
  const openId = url[param] as number | null;

  const open = useCallback(
    (id: number | null) => {
      const patch: Record<string, unknown> = { [param]: id };
      for (const name of itemKey === "" ? [] : itemKey.split(",")) {
        patch[name] = "";
      }
      setUrl(patch as never);
    },
    [param, itemKey, setUrl],
  );

  return [openId, open] as const;
}
