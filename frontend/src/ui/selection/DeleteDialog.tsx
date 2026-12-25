import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { Alert, Button, Checkbox, Group, List, Modal, Progress, Stack, Text } from "@mantine/core";

import { ICON_SIZE, Icons } from "../icons";
import { SkeletonRows } from "../Skeletons";
import { BulkResultList } from "./BulkResultDialog";
import type { BulkNoun, BulkOutcome, BulkOutcomeStatus, BulkVerb, QueueStop } from "./runQueue";
import { STOPPED_MESSAGE, countOf, runQueue } from "./runQueue";
import classes from "./selection.module.css";

/** One item the dialog was asked to delete. */
export type DeleteDialogItem = {
  key: string;
  /** What it is called, in the lists. */
  label: string;
  /** Why it cannot be deleted now: it is kept, and listed with this reason. */
  blockedReason?: string | null;
  /** More under its name in the kept list (where it is still used). */
  detail?: ReactNode;
};

/** A box the owner ticks or not before deleting ("Also delete what is left on the remote server"). */
export type DeleteChoice = {
  id: string;
  label: string;
  description?: string;
  /** Its state each time the dialog opens. */
  defaultChecked: boolean;
  /**
   * Not drawn with the others: nothing it would change, or the dialog's `children` draw its box.
   * Its default still applies.
   */
  hidden?: boolean;
};

export type DeleteChoices = Record<string, boolean>;

/** What a one-request delete answers for each item. */
export type DeleteAllResult = { key: string; status: BulkOutcomeStatus; message: string | null };

export type DeleteDialogProps = {
  opened: boolean;
  onClose: () => void;
  /** "project", "projects". */
  noun: BulkNoun;
  /** Every item asked for, deletable or not. */
  items: DeleteDialogItem[];
  /** The items are still being checked (what uses them, whether they can go). */
  loading?: boolean;
  /** "Delete 3 projects?" when left out. */
  title?: string;
  /** "Delete", "Deleting", "deleted" when left out; a purge says "Purge". */
  verb?: BulkVerb;
  /** What goes and what stays, for this many items. Say "It cannot be undone." */
  description: (count: number) => ReactNode;
  /**
   * More, under the list: who is flagged, what else goes. Gets the boxes as they are ticked, and
   * can draw a hidden choice's box itself (`setChoice`) next to what it is about.
   */
  children?: (choices: DeleteChoices, setChoice: (id: string, checked: boolean) => void) => ReactNode;
  choices?: DeleteChoice[];
  /** Deletes one item. The items go one at a time, each on its own. */
  deleteItem?: (key: string, choices: DeleteChoices) => Promise<unknown>;
  /** Deletes them all in one request and says what happened to each (the remote-server purge). */
  deleteAll?: (keys: string[], choices: DeleteChoices) => Promise<DeleteAllResult[]>;
  /**
   * When the first run starts: the caller stops checking the items (their previews would only
   * find them gone).
   */
  onRunStart?: () => void;
  /** Once after each run: reload the lists. */
  onSettled?: () => void;
  /** When the dialog closes after a run, with the keys that were deleted. */
  onFinished?: (deletedKeys: string[]) => void;
};

const DELETE_VERB: BulkVerb = { label: "Delete", doing: "Deleting", done: "deleted" };

function defaults(choices: DeleteChoice[] | undefined): DeleteChoices {
  return Object.fromEntries((choices ?? []).map((choice) => [choice.id, choice.defaultChecked]));
}

type Phase =
  | { name: "ask" }
  | { name: "running"; ended: number; total: number }
  | { name: "result"; outcomes: BulkOutcome<DeleteDialogItem>[]; kept: BulkOutcome<DeleteDialogItem>[] };

/**
 * The one dialog for bulk deletes (§4.10, UX-007): it names what goes and what is kept (with the
 * reason), asks once in red, deletes one item at a time with a count and **Stop**, then lists
 * every outcome with **Retry failed**. Projects, library items, lab samples and the
 * remote-server purge all use it; only their words, previews and requests differ.
 */
export function DeleteDialog({
  opened,
  onClose,
  noun,
  items,
  loading = false,
  title,
  verb = DELETE_VERB,
  description,
  children,
  choices,
  deleteItem,
  deleteAll,
  onRunStart,
  onSettled,
  onFinished,
}: DeleteDialogProps) {
  const [phase, setPhase] = useState<Phase>({ name: "ask" });
  const [ticked, setTicked] = useState<DeleteChoices>(() => defaults(choices));
  const [stopping, setStopping] = useState(false);
  const stop = useRef<QueueStop>({ stopped: false });
  // The keys deleted in this opening, over every run (a retry adds to them).
  const deleted = useRef<string[]>([]);

  const ready = items.filter((item) => !item.blockedReason);
  const kept = items.filter((item) => item.blockedReason);
  const running = phase.name === "running";
  const asked = title ?? `${verb.label} ${countOf(items.length, noun)}?`;
  const setChoice = (id: string, checked: boolean) => setTicked((previous) => ({ ...previous, [id]: checked }));
  const current = { ...defaults(choices), ...ticked };

  function close() {
    if (running) {
      return;
    }
    const gone = deleted.current;
    const ran = phase.name === "result";
    setPhase({ name: "ask" });
    setTicked(defaults(choices));
    setStopping(false);
    deleted.current = [];
    onClose();
    if (ran) {
      onFinished?.(gone);
    }
  }

  async function run(
    targets: DeleteDialogItem[],
    keptAtStart: BulkOutcome<DeleteDialogItem>[],
    earlier: BulkOutcome<DeleteDialogItem>[] = [],
  ) {
    if (earlier.length === 0) {
      onRunStart?.();
    }
    stop.current = { stopped: false };
    setStopping(false);
    setPhase({ name: "running", ended: 0, total: targets.length });
    let outcomes: BulkOutcome<DeleteDialogItem>[];
    if (deleteAll) {
      let results: DeleteAllResult[];
      try {
        results = await deleteAll(
          targets.map((item) => item.key),
          current,
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        results = targets.map((item) => ({ key: item.key, status: "failed", message }));
      }
      const byKey = new Map(results.map((result) => [result.key, result]));
      outcomes = targets.map((item) => {
        const result = byKey.get(item.key);
        return {
          item,
          key: item.key,
          label: item.label,
          status: result?.status ?? "failed",
          message: result ? result.message : "No answer for this one.",
        };
      });
    } else {
      outcomes = await runQueue({
        items: targets,
        keyOf: (item) => item.key,
        labelOf: (item) => item.label,
        run: (item) => (deleteItem ? deleteItem(item.key, current) : Promise.resolve()),
        // One at a time, as before: a delete removes files and touches many tables.
        concurrency: 1,
        stop: stop.current,
        onProgress: (ended, total) => setPhase({ name: "running", ended, total }),
      });
    }
    onSettled?.();
    deleted.current = [
      ...deleted.current,
      ...outcomes.filter((outcome) => outcome.status === "done").map((outcome) => outcome.key),
    ];
    // A retry replaces the outcomes of the items it ran again.
    const retried = new Set(outcomes.map((outcome) => outcome.key));
    setPhase({
      name: "result",
      outcomes: [...earlier.filter((outcome) => !retried.has(outcome.key)), ...outcomes],
      kept: keptAtStart,
    });
  }

  const keptOutcomes: BulkOutcome<DeleteDialogItem>[] = kept.map((item) => ({
    item,
    key: item.key,
    label: item.label,
    status: "skipped",
    message: item.blockedReason ?? null,
  }));
  const failed = phase.name === "result" ? phase.outcomes.filter((outcome) => outcome.status === "failed") : [];
  // Stopped before they were tried; the server's own skips (with their reason) are not retried.
  const notDone =
    phase.name === "result"
      ? phase.outcomes.filter((outcome) => outcome.status === "skipped" && outcome.message === STOPPED_MESSAGE)
      : [];
  const again = [...failed, ...notDone];

  return (
    <Modal
      opened={opened}
      onClose={close}
      // Once it ran, the title names what was done, not a question.
      title={phase.name === "ask" ? asked : asked.replace(/\?$/, "")}
      size="lg"
      closeOnClickOutside={!running}
      closeOnEscape={!running}
      withCloseButton={!running}
    >
      <Stack gap="md">
        {phase.name === "ask" && (
          <>
            {loading ? (
              <SkeletonRows count={Math.min(4, Math.max(2, items.length))} framed={false} withTrailing={false} />
            ) : (
              <>
                {ready.length > 0 && (
                  <>
                    <Text size="sm">{description(ready.length)}</Text>
                    <List size="sm" className={classes.deleteList}>
                      {ready.map((item) => (
                        <List.Item key={item.key}>{item.label}</List.Item>
                      ))}
                    </List>
                  </>
                )}
                {kept.length > 0 && (
                  <Alert
                    color="yellow"
                    icon={<Icons.warning size={ICON_SIZE.nav} />}
                    title={
                      ready.length === 0
                        ? `None of them can be ${verb.done} now`
                        : `${countOf(kept.length, noun)} will be kept`
                    }
                  >
                    <Stack gap={6} className={classes.deleteList}>
                      {kept.map((item) => (
                        <div key={item.key}>
                          <Text size="sm">
                            {item.label}: {item.blockedReason}
                          </Text>
                          {item.detail}
                        </div>
                      ))}
                    </Stack>
                  </Alert>
                )}
                {children?.(current, setChoice)}
                {(choices ?? [])
                  .filter((choice) => !choice.hidden)
                  .map((choice) => (
                    <Checkbox
                      key={choice.id}
                      checked={current[choice.id] ?? false}
                      onChange={(event) => setChoice(choice.id, event.currentTarget.checked)}
                      label={choice.label}
                      description={choice.description}
                    />
                  ))}
              </>
            )}
            <Group justify="flex-end" gap="sm">
              <Button variant="default" onClick={close} data-autofocus>
                Cancel
              </Button>
              <Button
                color="red"
                leftSection={<Icons.delete size={ICON_SIZE.button} />}
                disabled={loading || ready.length === 0}
                onClick={() => void run(ready, keptOutcomes)}
              >
                {verb.label} {countOf(ready.length, noun)}
              </Button>
            </Group>
          </>
        )}

        {phase.name === "running" && (
          <>
            <Text size="sm" aria-live="polite">
              {deleteAll
                ? `${verb.doing} ${countOf(phase.total, noun)}…`
                : `${verb.doing} ${Math.min(phase.ended + 1, phase.total)} of ${phase.total}…`}
            </Text>
            <Progress
              value={deleteAll ? 100 : (phase.ended / Math.max(1, phase.total)) * 100}
              animated
              aria-label={`${verb.doing} ${countOf(phase.total, noun)}`}
            />
            {!deleteAll && (
              <Group justify="flex-end">
                <Button
                  variant="default"
                  disabled={stopping}
                  onClick={() => {
                    stop.current.stopped = true;
                    setStopping(true);
                  }}
                >
                  {stopping ? "Stopping after this one…" : "Stop"}
                </Button>
              </Group>
            )}
          </>
        )}

        {phase.name === "result" && (
          <>
            <BulkResultList outcomes={[...phase.outcomes, ...phase.kept]} verb={verb} noun={noun} />
            <Group justify="flex-end" gap="sm">
              {again.length > 0 && (
                <Button
                  variant="default"
                  leftSection={<Icons.retry size={ICON_SIZE.button} />}
                  onClick={() =>
                    void run(
                      again.map((outcome) => outcome.item),
                      phase.kept,
                      phase.outcomes,
                    )
                  }
                >
                  Retry failed ({again.length})
                </Button>
              )}
              <Button onClick={close} data-autofocus>
                Close
              </Button>
            </Group>
          </>
        )}
      </Stack>
    </Modal>
  );
}
