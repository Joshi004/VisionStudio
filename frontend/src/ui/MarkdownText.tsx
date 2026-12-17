import { Typography } from "@mantine/core";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import classes from "./kit.module.css";

/** Links open in a new tab and never hand the page to the site they point to. */
const COMPONENTS: Components = {
  a: ({ href, title, children }) => (
    <a href={href} title={title} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
};

type MarkdownTextProps = {
  children: string;
  /** `compact` is for popovers and hints: 13 px text and tight paragraphs. */
  variant?: "full" | "compact";
};

/**
 * Text written in Markdown, shown formatted: headings, lists, tables, code, links and the rest
 * of GitHub-style markdown. Raw HTML is not rendered (react-markdown shows it as text), and
 * unsafe link addresses such as `javascript:` are removed by react-markdown itself. Used for a
 * model's answers in the Text lab and for help texts behind the info mark (`InfoHint`).
 */
export function MarkdownText({ children, variant = "full" }: MarkdownTextProps) {
  const body = (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>
      {children}
    </ReactMarkdown>
  );
  return variant === "compact" ? (
    <div className={classes.markdownCompact}>{body}</div>
  ) : (
    <Typography>{body}</Typography>
  );
}
