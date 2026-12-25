import { Fragment } from "react";
import { Text } from "@mantine/core";

import type { ShotTake } from "../../../api/shotTakes";
import { Icons } from "../../../ui/icons";
import { heardDiff, type DiffWord } from "./takeRules";
import classes from "./takes.module.css";

/**
 * Words, with each run that has no partner on the other side marked by an icon and an underline
 * (never by colour alone, §4.14).
 */
function MarkedWords({ words, missing }: { words: DiffWord[]; missing: boolean }) {
  const runs: { differs: boolean; text: string }[] = [];
  for (const word of words) {
    const last = runs.at(-1);
    if (last && last.differs === word.differs) last.text += ` ${word.text}`;
    else runs.push({ differs: word.differs, text: word.text });
  }
  return (
    <>
      {runs.map((run, index) => (
        <Fragment key={index}>
          {index > 0 && " "}
          {run.differs ? (
            <span className={classes.differs} title={missing ? "Not heard in the clip" : "Not in the line"}>
              {missing ? (
                <Icons.muted size={11} aria-hidden className={classes.differsIcon} />
              ) : (
                <Icons.warning size={11} aria-hidden className={classes.differsIcon} />
              )}
              {run.text}
            </span>
          ) : (
            run.text
          )}
        </Fragment>
      ))}
    </>
  );
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * The words heard in a take set against the shot's line (§4.14 clips): the line with the words
 * that were not heard marked, what was heard with the words that are not in the line marked, and
 * the score the check gave. A silent shot shows what was heard, if anything. Nothing for a take
 * whose speech was not checked.
 */
export function HeardWords({ take, compact = false }: { take: ShotTake; compact?: boolean }) {
  const check = take.dialogue_check;
  if (check === null) {
    return null;
  }
  if (check.mode === "silent") {
    const heard = check.heard_text.trim();
    return (
      <div className={classes.heard} data-compact={compact || undefined}>
        <span className={classes.heardLabel}>Heard</span>
        <span className={classes.heardText}>
          {heard === "" ? (
            <Text span c="dimmed" size="inherit">
              Nothing, as wanted: nobody speaks in this shot.
            </Text>
          ) : (
            <>
              <MarkedWords words={heard.split(/\s+/).map((text) => ({ text, differs: true }))} missing={false} />
              <Text span c="dimmed" size="inherit">
                {" "}
                (nobody should speak in this shot)
              </Text>
            </>
          )}
        </span>
      </div>
    );
  }
  const line = take.dialogue.map((one) => one.text).join(" ");
  const diff = heardDiff(line, check.heard_text);
  const missing = diff.line.filter((word) => word.differs).length;
  const extra = diff.heard.filter((word) => word.differs).length;
  const same = missing === 0 && extra === 0;
  return (
    <div className={classes.heard} data-compact={compact || undefined}>
      <span className={classes.heardLabel}>Line</span>
      <span className={classes.heardText}>
        <MarkedWords words={diff.line} missing />
      </span>
      <span className={classes.heardLabel}>Heard</span>
      <span className={classes.heardText}>
        {check.heard_text.trim() === "" ? (
          <Text span c="dimmed" size="inherit">
            Nothing was heard.
          </Text>
        ) : (
          <MarkedWords words={diff.heard} missing={false} />
        )}
        {check.extra_text !== "" && (
          <>
            {" "}
            <Text span c="dimmed" size="inherit">
              Outside the lines:
            </Text>{" "}
            <MarkedWords words={check.extra_text.split(/\s+/).map((text) => ({ text, differs: true }))} missing={false} />
          </>
        )}
      </span>
      <span />
      <Text span size="xs" c="dimmed">
        {same
          ? `The same words (${check.similarity}% match).`
          : [
              missing > 0 ? `${plural(missing, "word", "words")} of the line not heard` : null,
              extra > 0 ? `${plural(extra, "word", "words")} heard that the line does not have` : null,
            ]
              .filter(Boolean)
              .join(" · ") + ` · ${check.similarity}% match, ${check.threshold}% wanted`}
        {check.outcome === "not_verifiable" &&
          " · The line is too short for the check to tell whether it was said, so the take was not failed. Listen to it."}
      </Text>
    </div>
  );
}
