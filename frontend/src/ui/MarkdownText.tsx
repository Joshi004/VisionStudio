import { lazy, Suspense } from "react";
import { Typography } from "@mantine/core";

import classes from "./kit.module.css";

const loadBody = () => import("./MarkdownBody");
const MarkdownBody = lazy(loadBody);

// The renderer is fetched once the browser is idle after the first page, so a help text opened
// later is formatted at once instead of showing its plain text for a moment.
if (typeof window !== "undefined") {
  const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 1500));
  idle(() => void loadBody());
}

type MarkdownTextProps = {
  children: string;
  /** `compact` is for popovers and hints: 13 px text and tight paragraphs. */
  variant?: "full" | "compact";
};

/**
 * Text written in Markdown, shown formatted: headings, lists, tables, code, links and the rest
 * of GitHub-style markdown. Raw HTML is not rendered (react-markdown shows it as text), and
 * unsafe link addresses such as `javascript:` are removed by react-markdown itself. Used for a
 * model's answers in the Text lab and for help texts behind the info mark (`InfoHint`). Until the
 * renderer has loaded (`MarkdownBody`, fetched when the browser is first idle), the text shows as
 * it is written.
 */
export function MarkdownText({ children, variant = "full" }: MarkdownTextProps) {
  const body = (
    <Suspense fallback={<div className={classes.markdownPlain}>{children}</div>}>
      <MarkdownBody>{children}</MarkdownBody>
    </Suspense>
  );
  return variant === "compact" ? (
    <div className={classes.markdownCompact}>{body}</div>
  ) : (
    <Typography>{body}</Typography>
  );
}
