import { MutationCache, QueryClient } from "@tanstack/react-query";

import { describeError } from "./api/errors";
import { ACTIVE_JOBS_KEY } from "./api/jobs";
import { notify } from "./ui/notify";

/**
 * What a mutation says about its own failure (§4.12). Set in the mutation's hook:
 *
 * ```ts
 * useMutation({ mutationFn, meta: { errorTitle: "Could not start the takes" } })
 * ```
 */
export type MutationFeedbackMeta = {
  /** The error toast's title: what could not be done. */
  errorTitle?: string;
  /** The caller shows the failure itself (on the item, or in its own dialog): no toast. */
  errorShownInline?: boolean;
  /** False when pressing Retry makes no sense, such as an upload whose file is gone. */
  retryable?: boolean;
};

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: MutationFeedbackMeta;
  }
}

/**
 * The toast's title and message. A hook's own fallback message ("Could not start the takes (HTTP
 * 502).") repeats the title, so only the status is kept from it; it also gives a title to a hook
 * that has none.
 */
function errorToastText(title: string | undefined, message: string): { title: string; message: string } {
  const fallback = /^(.*) \(HTTP (\d+)\)\.?$/.exec(message);
  if (fallback && (title === undefined || title === fallback[1])) {
    return {
      title: title ?? fallback[1],
      message: `The server answered with an error (HTTP ${fallback[2]}).`,
    };
  }
  return { title: title ?? "That did not work", message };
}

/**
 * Every failed mutation shows its message exactly once: as an error toast that stays until it is
 * closed, with **Retry**, unless its hook says the caller shows it. Retry runs the same request
 * again on the same mutation, so the button that started it spins again; a second failure
 * replaces the toast instead of adding one.
 */
const mutationCache = new MutationCache({
  // An action may have started or stopped jobs: the top bar's Jobs count asks again at once.
  onSuccess: () => {
    void queryClient.invalidateQueries({ queryKey: ACTIVE_JOBS_KEY });
  },
  onError: (error, variables, _context, mutation) => {
    const meta = mutation.meta;
    if (meta?.errorShownInline) {
      return;
    }
    const id = `mutation-error-${mutation.mutationId}`;
    const { title, message } = errorToastText(meta?.errorTitle, describeError(error));
    notify.error({
      id,
      title,
      message,
      onRetry:
        meta?.retryable === false
          ? undefined
          : () => {
              // The failure is shown again by this handler if the retry fails too.
              mutation.execute(variables).catch(() => undefined);
            },
    });
  },
});

export const queryClient = new QueryClient({
  mutationCache,
  defaultOptions: {
    queries: {
      retry: 1,
      // Data younger than this is reused when a panel is opened again.
      // Invalidation and polling ignore it, so changes still show at once.
      staleTime: 20_000,
      refetchOnWindowFocus: false,
    },
  },
});
