/** A button in a toast: a place to go, or something to do. */
export type ToastAction = { label: string; to?: string; onClick?: () => void };

type Navigate = (to: string) => void;

const reload: Navigate = (to) => window.location.assign(to);
let navigate: Navigate = reload;

/**
 * Lets toast links move inside the app without a reload. `AppLayout` registers the router's
 * `navigate`; toasts are drawn outside the router.
 */
export function setToastNavigator(next: Navigate | null): void {
  navigate = next ?? reload;
}

export function navigateFromToast(to: string): void {
  navigate(to);
}
