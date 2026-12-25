import type { ReactNode } from "react";
import { notifications, notificationsStore } from "@mantine/notifications";
import type { NotificationData } from "@mantine/notifications";

import { ICON_SIZE, Icons } from "./icons";
import { ToastBody } from "./ToastBody";
import type { ToastAction } from "./toastNavigator";

export type { ToastAction } from "./toastNavigator";
export { setToastNavigator } from "./toastNavigator";

/**
 * Toasts (§4.12): what just happened, what failed, and the progress of something long. They
 * appear at the top right, at most three at a time (`<Notifications>` in `main.tsx`).
 *
 * - `notify.success("12 pieces accepted", { undo })`: closes itself after 4 s.
 * - `notify.info("Nothing is used in the video yet")`: a neutral note, closes itself.
 * - `notify.started("12 clips")`: "Started 12 clips", with a link to Activity.
 * - `notify.error({ title, message, onRetry })`: stays until it is closed.
 * - `notify.progress({ title })`: one toast that updates, then ends as a success or an error.
 */

const SUCCESS_MS = 4000;
let counter = 0;

function nextId(prefix: string): string {
  counter += 1;
  return `${prefix}-${counter}`;
}

/** Shows a toast, or replaces the one with the same id while it is still shown or queued. */
function put(data: NotificationData & { id: string }): string {
  const { notifications: shown, queue } = notificationsStore.getState();
  if ([...shown, ...queue].some((item) => item.id === data.id)) {
    notifications.update(data);
  } else {
    notifications.show(data);
  }
  return data.id;
}

export type SuccessOptions = {
  /** A bold first line; most success toasts need only the message. */
  title?: string;
  /** Takes the action back; shown as **Undo**. */
  undo?: () => void;
  /** One more button, such as a link to Activity. */
  action?: ToastAction;
  /** Replaces the toast with the same id instead of adding one. */
  id?: string;
};

export type ErrorOptions = {
  /** What failed: "Could not start the takes". */
  title: string;
  /** The backend's readable message (`describeError`). */
  message?: ReactNode;
  /** Repeats the action; shown as **Retry**. Left out when it cannot be repeated. */
  onRetry?: () => void;
  /** Replaces the toast with the same id instead of adding one. */
  id?: string;
};

export type ProgressOptions = {
  title: string;
  message?: ReactNode;
  id?: string;
  /** Buttons while it runs, such as **Cancel** for a bulk action. A press also closes the toast. */
  actions?: ToastAction[];
};

export type ProgressToast = {
  id: string;
  update: (message: ReactNode) => void;
  success: (message: ReactNode, options?: Omit<SuccessOptions, "id">) => void;
  error: (options: Omit<ErrorOptions, "id">) => void;
};

function success(message: ReactNode | undefined, options: SuccessOptions = {}): string {
  const id = options.id ?? nextId("success");
  const actions: ToastAction[] = [];
  if (options.undo) actions.push({ label: "Undo", onClick: options.undo });
  if (options.action) actions.push(options.action);
  const data = {
    id,
    title: options.title,
    message: <ToastBody message={message} actions={actions} id={id} />,
    color: "teal",
    icon: <Icons.done size={ICON_SIZE.nav} />,
    loading: false,
    autoClose: SUCCESS_MS,
    withCloseButton: true,
  };
  return put(data);
}

/**
 * A neutral note that closes itself: why a key did nothing ("Nothing is used in the video yet").
 * Not a success and not an error.
 */
function info(message: ReactNode, options: { title?: string; id?: string } = {}): string {
  const id = options.id ?? nextId("info");
  return put({
    id,
    title: options.title,
    message: <ToastBody message={message} actions={[]} id={id} />,
    color: "gray",
    icon: <Icons.info size={ICON_SIZE.nav} />,
    loading: false,
    autoClose: SUCCESS_MS,
    withCloseButton: true,
  });
}

function error(options: ErrorOptions): string {
  const id = options.id ?? nextId("error");
  const actions: ToastAction[] = options.onRetry ? [{ label: "Retry", onClick: options.onRetry }] : [];
  const data = {
    id,
    title: options.title,
    message: <ToastBody message={options.message} actions={actions} id={id} />,
    color: "red",
    icon: <Icons.failed size={ICON_SIZE.nav} />,
    loading: false,
    // An error stays until it is closed.
    autoClose: false as const,
    withCloseButton: true,
  };
  return put(data);
}

export type StartedOptions = {
  /** One more line under the title: what happens next. */
  detail?: ReactNode;
  id?: string;
};

/**
 * "Started 12 clips", with a link to Activity, where the jobs can be followed. One toast however
 * many jobs started (§4.12).
 */
function started(what: string, options: StartedOptions = {}): string {
  return success(options.detail, {
    id: options.id,
    title: `Started ${what}`,
    action: { label: "Activity", to: "/activity" },
  });
}

function progress(options: ProgressOptions): ProgressToast {
  const id = options.id ?? nextId("progress");
  const actions = options.actions ?? [];
  put({
    id,
    title: options.title,
    message: <ToastBody message={options.message} actions={actions} id={id} />,
    loading: true,
    autoClose: false,
    withCloseButton: false,
  });
  return {
    id,
    update: (message) =>
      notifications.update({
        id,
        title: options.title,
        message: <ToastBody message={message} actions={actions} id={id} />,
        loading: true,
        autoClose: false,
        withCloseButton: false,
      }),
    success: (message, rest = {}) => void success(message, { title: options.title, ...rest, id }),
    error: (rest) => void error({ ...rest, id }),
  };
}

export const notify = {
  success,
  info,
  started,
  error,
  progress,
  hide: (id: string) => notifications.hide(id),
};
