import { useState, type ReactNode } from "react";
import { Button, Group, Menu, SegmentedControl, Stack, Text, Tooltip } from "@mantine/core";

import { formatSeconds } from "../../../format";
import { Highlighted } from "../../common/SpokenSearch";
import { IconAction } from "../../../ui/IconAction";
import { ICON_SIZE, Icons, type AppIcon } from "../../../ui/icons";
import { CostIcon } from "../../../ui/CostLine";
import { FoldedRow } from "../../../ui/review";
import { SelectionCheckbox, selectableRowProps, type SelectionOf } from "../../../ui/selection";
import { OutOfDateNotice } from "../../../ui/step";
import { JobStatusBadge } from "../../jobs/JobStatusBadge";
import { FlagIcons } from "./ShotCard";
import { shotFlags, shotStatus } from "./shotFlags";
import { PromptEditing, PromptNoteDialog, PromptNotices } from "./ShotPromptTools";
import { useShotPrompt } from "./useShotPrompt";
import type { ShotItem } from "./shotItems";
import { TakeRow } from "./TakeRow";
import {
  failureLines,
  generateRefusal,
  selectedTake,
  shotLabel,
  shotWords,
  shownTake,
  takeWarnings,
  warningTitle,
} from "./takeRules";
import classes from "./takes.module.css";
import { ONE_CLIP, type ShotTakesActions } from "./useShotTakesActions";

type ShotListRowProps = {
  projectId: number;
  item: ShotItem;
  actions: ShotTakesActions;
  selection: SelectionOf<string>;
  words: string[];
  onOpen: (item: ShotItem) => void;
  openHint: string;
  highlighted?: boolean;
  /** The icon of the open item in the menu: the review's by default. */
  openIcon?: AppIcon;
  /** Extra menu items (UX-020: "Open in the review" when the row opens the shot inspector). */
  menuExtra?: ReactNode;
};

/**
 * One shot in the list view (UX-019): folded to one line (poster, number, words, the take in use,
 * flags); unfolded, every take with its clip (which plays without being selected), its checks and
 * the words heard, the voice of the shot, and its prompt.
 */
export function ShotListRow({
  projectId,
  item,
  actions,
  selection,
  words,
  onOpen,
  openHint,
  highlighted,
  openIcon: OpenIcon = Icons.openReview,
  menuExtra,
}: ShotListRowProps) {
  const [open, setOpen] = useState(false);
  const entry = item.entry;
  const name = shotLabel(entry.shot.id);
  const poster = shownTake(entry)?.poster_url ?? null;
  const used = selectedTake(entry);
  const spoken = shotWords(entry);
  const pending = actions.pendingOf(item.key);
  return (
    <>
      <FoldedRow
        id={`shot-${item.key}`}
        status={shotStatus(item)}
        statusDetail={entry.blocked_reason ?? undefined}
        label={name}
        text={<Highlighted text={spoken !== "" ? spoken : entry.shot.description} words={words} />}
        detail={
          <span className={classes.rowDetail}>
            {used ? `Take ${used.take_number}` : entry.takes.length > 0 ? "No take in use" : "Not made yet"}
            {entry.takes.length > 1 ? ` of ${entry.takes.length}` : ""}
            <FlagIcons flags={shotFlags(item)} />
          </span>
        }
        thumb={
          poster ? (
            <img src={poster} alt="" loading="lazy" draggable={false} className={classes.rowThumb} />
          ) : (
            <span className={classes.rowThumb} />
          )
        }
        pending={pending !== null}
        error={actions.errorOf(item.key)}
        onOpen={() => setOpen((value) => !value)}
        openHint={open ? "Fold the takes" : "Show the takes"}
        highlighted={highlighted}
        leading={<SelectionCheckbox selection={selection} itemKey={item.key} label={`${name} of scene ${item.scene.index}`} size="xs" />}
        rowProps={selectableRowProps(selection, item.key)}
        actions={
          <Menu position="bottom-end" withinPortal shadow="md">
            <Menu.Target>
              <IconAction icon={Icons.moreActions} label={`More for ${name.toLowerCase()}`} size="sm" />
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item leftSection={<OpenIcon size={ICON_SIZE.inline} />} onClick={() => onOpen(item)}>
                {openHint}
              </Menu.Item>
              <Menu.Item
                leftSection={<Icons.regenerate size={ICON_SIZE.inline} />}
                rightSection={<CostIcon cost={ONE_CLIP} size={12} />}
                disabled={pending !== null || generateRefusal(entry) !== null}
                onClick={() => void actions.generate(item)}
              >
                {entry.takes.length > 0 ? "Regenerate (new seed)…" : "Generate…"}
              </Menu.Item>
              {menuExtra}
            </Menu.Dropdown>
          </Menu>
        }
      />
      {open && (
        <div className={classes.rowOpen}>
          <ShotOpen projectId={projectId} item={item} actions={actions} />
        </div>
      )}
    </>
  );
}

/** A shot unfolded: what is wrong, its voice, its prompt and every take. */
function ShotOpen({ projectId, item, actions }: { projectId: number; item: ShotItem; actions: ShotTakesActions }) {
  const entry = item.entry;
  const [editing, setEditing] = useState(false);
  const [noting, setNoting] = useState(false);
  const prompt = useShotPrompt(projectId, item);
  const pending = actions.pendingOf(item.key);
  const canGenerate = pending === null && generateRefusal(entry) === null;
  const used = selectedTake(entry);
  return (
    <Stack gap="sm">
      <Text size="sm" c="dimmed" className={classes.wrap}>
        {entry.shot.description} The shot lasts {formatSeconds(entry.shot.duration_seconds)}; its clip is trimmed to that in the video.
      </Text>
      <ShotNotes item={item} />
      {used !== null && takeWarnings(used).length > 0 && (
        <Text size="xs" c="orange" title={warningTitle(takeWarnings(used))}>
          Take {used.take_number} is used with a warning. Regenerate to try again.
        </Text>
      )}
      {entry.voice_source != null && (
        <VoiceSource item={item} disabled={pending !== null} onChange={(source) => actions.setVoiceSource(item, source)} />
      )}
      <PromptNotices
        item={item}
        state={prompt}
        canGenerate={canGenerate}
        onGenerate={() => void actions.generate(item)}
        onFeedback={() => setNoting(true)}
        onEdit={() => setEditing(true)}
      />
      {editing && prompt.entry ? (
        <PromptEditing
          projectId={projectId}
          item={item}
          entry={prompt.entry}
          canGenerate={canGenerate}
          onGenerate={() => void actions.generate(item)}
          onDone={() => setEditing(false)}
        />
      ) : (
        <Group gap="xs">
          <Tooltip label={prompt.editRefusal ?? "Change the prompt's pieces by hand, then generate"} multiline maw={300}>
            <Button size="compact-xs" variant="default" disabled={prompt.editRefusal !== null} onClick={() => setEditing(true)} leftSection={<Icons.edit size={ICON_SIZE.inline} />}>
              Edit the prompt
            </Button>
          </Tooltip>
          <Tooltip label={prompt.rewriteRefusal ?? "The model writes the prompt again with your note; no clip is made"} multiline maw={300}>
            <Button
              size="compact-xs"
              variant="default"
              disabled={prompt.rewriteRefusal !== null || pending !== null}
              onClick={() => setNoting(true)}
              leftSection={<Icons.regenerateWithNote size={ICON_SIZE.inline} />}
              rightSection={<CostIcon cost={{ paidCalls: 1 }} size={12} />}
            >
              Regenerate the prompt with a note…
            </Button>
          </Tooltip>
        </Group>
      )}
      <PromptNoteDialog
        opened={noting}
        item={item}
        entry={prompt.entry}
        onClose={() => setNoting(false)}
        onSubmit={(note, confirm) => actions.rewritePrompt(item, note, confirm)}
      />
      <Stack gap="xs">
        {entry.takes.map((take) => (
          <TakeRow
            key={take.id}
            take={take}
            shotName={shotLabel(entry.shot.id)}
            busy={pending !== null}
            onUse={() => void actions.chooseTake(item, take)}
          />
        ))}
      </Stack>
    </Stack>
  );
}

/** Where the shot stands, in words: blocked, retrying, checking, failed checks, what changed. */
export function ShotNotes({ item }: { item: ShotItem }) {
  const entry = item.entry;
  const maxRetries = item.maxRetries;
  const newest = entry.takes[0];
  const retrying = newest !== undefined && newest.state === "generating" && newest.retry_attempt > 0;
  const failed = entry.status === "failed";
  return (
    <>
      {!entry.can_run && entry.blocked_reason !== null && (
        <Text size="xs" c="dimmed">
          {entry.blocked_reason}
        </Text>
      )}
      {entry.status === "out_of_date" ? (
        <OutOfDateNotice
          size="item"
          message="Something this clip was made from has changed."
          hint="Regenerate makes a new take from the current prompt."
          reasons={entry.reasons}
        />
      ) : (
        entry.reasons.map((text, index) => (
          <Text key={`${index}:${text}`} size="xs" c="orange">
            {text}
          </Text>
        ))
      )}
      {failureLines(entry, maxRetries).map((line) => (
        <Text key={line.key} size="xs" c="red">
          {line.text}
        </Text>
      ))}
      {retrying && (
        <Text size="xs" c="dimmed">
          The last clip failed a check. It is being made again by itself (retry {newest.retry_attempt} of {maxRetries}).
          Using a take stops the retries.
        </Text>
      )}
      {entry.takes.some((take) => take.state === "checking_dialogue") && (
        <Text size="xs" c="dimmed">
          Listening to the clip and comparing the speech with the shot&apos;s lines.
        </Text>
      )}
      {entry.status === "unchecked" && (
        <Text size="xs" c="orange">
          A clip of this shot has not been fully checked (its technical check, or its speech against the lines). Press
          Check takes to check it.
        </Text>
      )}
      {entry.job?.status === "failed" && !failed && newest?.state !== "generating" && (
        <Group gap="xs">
          <JobStatusBadge job={entry.job} />
          <Text size="xs" c="red" className={classes.wrap}>
            The last try failed: {entry.job.error ?? "the job failed."}
          </Text>
        </Group>
      )}
    </>
  );
}

/** Which voice a presenter shot is heard with in the video: the scene's voice take or the clip's own. */
export function VoiceSource({ item, disabled, onChange }: { item: ShotItem; disabled: boolean; onChange: (source: "take" | "clip") => void }) {
  if (item.entry.voice_source == null) return null;
  return (
    <Group gap="xs" align="center">
      <Text size="xs" c="dimmed">
        Voice in the video
      </Text>
      <SegmentedControl
        size="xs"
        value={item.entry.voice_source}
        disabled={disabled}
        onChange={(value) => onChange(value === "clip" ? "clip" : "take")}
        data={[
          { value: "take", label: "Voice take" },
          { value: "clip", label: "This clip's voice" },
        ]}
      />
      <Tooltip
        label="Use the clip's own voice when the lips look off against the take. Changing this only makes the video out of date; no clip is made again."
        multiline
        maw={300}
      >
        <span className={classes.hint} aria-label="About the voice">
          <Icons.info size={ICON_SIZE.inline} />
        </span>
      </Tooltip>
    </Group>
  );
}
