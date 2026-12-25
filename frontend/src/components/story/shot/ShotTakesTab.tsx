import { useState } from "react";
import { Button, Checkbox, Group, Stack, Text, Tooltip } from "@mantine/core";
import { useNavigate } from "react-router";

import { ICON_SIZE, Icons } from "../../../ui/icons";
import { ComparePlayer, type CompareItem } from "../../../ui/media";
import { reviewPath } from "../../../ui/review";
import { StatusBadge } from "../../../ui/status";
import { shotStatus } from "../takes/shotFlags";
import { ShotNotes, VoiceSource } from "../takes/ShotListRow";
import { TakeRow } from "../takes/TakeRow";
import { generateRefusal, shotLabel, takeChoice, takesInOrder } from "../takes/takeRules";
import { ONE_CLIP, USE_ANYWAY_HINT, USE_TAKE_HINT, useShotTakesActions } from "../takes/useShotTakesActions";
import { ActionButton, PartMissing, PartSection } from "./parts";
import type { ShotRef } from "./shotItem";
import classes from "./shot.module.css";
import { useShotTakeItem } from "./useShotData";

/** At most this many takes side by side on one transport. */
const COMPARE_MAX = 4;

/**
 * The shot's takes (the Generate the clips step's part): every take plays where it is without
 * being used; **Compare** puts up to four side by side on one transport; **Use this take** (or
 * **Use anyway**) with Undo; a new take (paid, asks first); the voice of a presenter shot.
 */
export function ShotTakesTab({ projectId, shotRef }: { projectId: number; shotRef: ShotRef }) {
  const takes = useShotTakeItem(projectId, shotRef);
  const actions = useShotTakesActions(projectId, takes.maxRetries);
  const navigate = useNavigate();
  const [comparing, setComparing] = useState<number[] | null>(null);
  const item = takes.item;
  if (item === null) {
    return (
      <PartMissing query={takes} what="the takes">
        <Text size="sm" c="dimmed">
          This shot has no takes yet: its scene&apos;s shots are not planned.
        </Text>
      </PartMissing>
    );
  }

  const entry = item.entry;
  const name = shotLabel(entry.shot.id);
  const pending = actions.pendingOf(item.key);
  const error = actions.errorOf(item.key);
  const refusal = pending ?? generateRefusal(entry);
  const ordered = takesInOrder(entry);
  const withClip = ordered.filter((take) => take.url !== null);
  // Compare starts with the take in use and the newest other takes that have a clip.
  const startCompare = () => {
    const inUse = withClip.filter((take) => take.selected);
    const others = [...withClip].reverse().filter((take) => !take.selected);
    setComparing([...inUse, ...others].slice(0, 2).map((take) => take.id));
  };
  const compared = comparing === null ? [] : withClip.filter((take) => comparing.includes(take.id));
  const toggleCompared = (id: number, on: boolean) =>
    setComparing((current) => {
      const now = current ?? [];
      return on ? (now.length >= COMPARE_MAX ? now : [...now, id]) : now.filter((one) => one !== id);
    });

  const compareItems: CompareItem[] = compared.map((take) => {
    const choice = takeChoice(take);
    return {
      key: String(take.id),
      label: `Take ${take.take_number}`,
      src: take.url,
      poster: take.poster_url,
      action: take.selected ? (
        <StatusBadge status="in_use" />
      ) : choice !== null ? (
        <Tooltip label={choice.anyway ? USE_ANYWAY_HINT : USE_TAKE_HINT} multiline maw={300}>
          <Button
            size="compact-xs"
            variant={choice.anyway ? "default" : "light"}
            disabled={pending !== null}
            onClick={() => void actions.chooseTake(item, take)}
          >
            {choice.label}
          </Button>
        </Tooltip>
      ) : null,
    };
  });

  return (
    <div className={classes.tab}>
      <PartSection
        title={entry.takes.length > 0 ? `Takes (${entry.takes.length})` : "Takes"}
        icon={Icons.shots}
        status={shotStatus(item)}
        actions={
          <>
            <ActionButton
              refusal={refusal}
              cost={ONE_CLIP}
              loading={pending !== null}
              onClick={() => void actions.generate(item)}
              icon={
                entry.takes.length > 0 ? <Icons.regenerate size={ICON_SIZE.inline} /> : <Icons.generate size={ICON_SIZE.inline} />
              }
            >
              {entry.takes.length > 0 ? "New take" : "Generate"}
            </ActionButton>
          </>
        }
      >
        <ShotNotes item={item} />
        {error !== null && (
          <Text size="xs" c="red">
            {error}
          </Text>
        )}
        {entry.voice_source != null && (
          <VoiceSource item={item} disabled={pending !== null} onChange={(source) => actions.setVoiceSource(item, source)} />
        )}
        <Group gap="xs">
          {withClip.length >= 2 && (
            <Button
              size="compact-sm"
              variant={comparing !== null ? "light" : "default"}
              leftSection={<Icons.compare size={ICON_SIZE.inline} />}
              onClick={() => (comparing === null ? startCompare() : setComparing(null))}
            >
              {comparing === null ? "Compare" : "Stop comparing"}
            </Button>
          )}
          {entry.takes.length > 0 && (
            <Button
              size="compact-sm"
              variant="subtle"
              leftSection={<Icons.openReview size={ICON_SIZE.inline} />}
              onClick={() => void navigate(`${reviewPath(projectId, "clips", item.key)}&filter=all`)}
            >
              Open in the review
            </Button>
          )}
        </Group>
        {entry.takes.length === 0 && pending === null && (
          <Text size="sm" c="dimmed">
            No take yet. Generate makes a clip of this shot on the remote server from its prompt.
          </Text>
        )}
      </PartSection>

      {comparing !== null && (
        <Stack gap="xs">
          <Group gap="sm">
            {withClip.map((take) => (
              <Checkbox
                key={take.id}
                size="xs"
                label={`Take ${take.take_number}`}
                checked={comparing.includes(take.id)}
                disabled={!comparing.includes(take.id) && comparing.length >= COMPARE_MAX}
                onChange={(event) => toggleCompared(take.id, event.currentTarget.checked)}
              />
            ))}
          </Group>
          {compareItems.length >= 2 ? (
            <ComparePlayer key={compareItems.map((one) => one.key).join(",")} items={compareItems} />
          ) : (
            <Text size="xs" c="dimmed">
              Choose two takes or more to compare them.
            </Text>
          )}
        </Stack>
      )}

      {entry.takes.length > 0 && (
        <Stack gap="xs">
          {entry.takes.map((take) => (
            <TakeRow
              key={take.id}
              take={take}
              shotName={name}
              busy={pending !== null}
              onUse={() => void actions.chooseTake(item, take)}
              stacked
            />
          ))}
        </Stack>
      )}
    </div>
  );
}
