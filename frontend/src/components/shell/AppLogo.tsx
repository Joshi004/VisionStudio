import classes from "./shell.module.css";

/** The app's mark: two frames and a play sign on the brand colour (the favicon draws the same). */
export function AppLogo({ size = 24 }: { size?: number }) {
  return (
    <svg
      className={classes.logo}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden
      focusable="false"
    >
      <rect width="32" height="32" rx="8" fill="currentColor" />
      <rect x="5" y="5" width="16" height="14" rx="2.2" fill="var(--mantine-color-iris-2)" />
      <rect x="11" y="13" width="16" height="14" rx="2.2" fill="var(--mantine-color-white)" />
      <path d="M16.7 17.1v5.8l5.2-2.9z" fill="currentColor" />
    </svg>
  );
}
