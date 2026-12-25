import type { ReactNode } from "react";

import { ErrorState } from "./ErrorState";
import { SkeletonRows } from "./Skeletons";

/** The parts of a TanStack query result `QueryState` reads. */
export type QueryLike<T> = {
  data: T | undefined;
  error: unknown;
  isError: boolean;
  isFetching: boolean;
  refetch: () => unknown;
};

export type QueryStateProps<T> = {
  query: QueryLike<T>;
  /** The title of the error: "Could not load the projects". */
  errorTitle: string;
  /** One more sentence after the error message. */
  errorExtra?: ReactNode;
  /** Shown on the first load: a skeleton shaped like the content. Rows when left out. */
  skeleton?: ReactNode;
  /** Whether the loaded data counts as empty. */
  isEmpty?: (data: T) => boolean;
  /** Shown when `isEmpty` says so: usually an `EmptyState`. */
  empty?: ReactNode;
  /** The content, from the loaded data. */
  children: (data: T) => ReactNode;
};

/**
 * One place for the four states of loaded content (§4.12): a skeleton on the first load, an
 * `ErrorState` with **Retry** when it failed, the empty state, or the content. Once there is
 * data, a reload in the background changes nothing on screen, and a failed reload keeps the
 * content.
 */
export function QueryState<T>({
  query,
  errorTitle,
  errorExtra,
  skeleton,
  isEmpty,
  empty,
  children,
}: QueryStateProps<T>) {
  if (query.data === undefined) {
    if (query.isError) {
      return (
        <ErrorState
          title={errorTitle}
          error={query.error}
          extra={errorExtra}
          onRetry={query.refetch}
          retrying={query.isFetching}
        />
      );
    }
    return <>{skeleton ?? <SkeletonRows />}</>;
  }
  if (isEmpty?.(query.data) && empty !== undefined) {
    return <>{empty}</>;
  }
  return <>{children(query.data)}</>;
}
