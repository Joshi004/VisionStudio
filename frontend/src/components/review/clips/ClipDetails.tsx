import { useState } from "react";
import { Badge, Button, Code, Group, Stack, Text } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";

import { describeError } from "../../../api/errors";
import { requestSetVoiceSource } from "../../../api/shotTakes";
import { formatSeconds } from "../../../format";
import { Disclosure } from "../../../ui/Disclosure";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { notify } from "../../../ui/notify";
import type { ReviewItemContext } from "../../../ui/review";
import { StatusBadge, toStatus } from "../../../ui/status";
import { PromptNotices } from "../../story/takes/ShotPromptTools";
import { useShotPrompt } from "../../story/takes/useShotPrompt";
import { VoiceSource } from "../../story/takes/ShotListRow";
import { CheckBadge, DialogueBadge } from "../../story/takes/TakeBadges";
import { TakeProblems } from "../../story/takes/TakeRow";
import type { ShotItem } from "../../story/takes/shotItems";
import { clipText, generateRefusal, shotLabel, takesInOrder } from "../../story/takes/takeRules";
import classes from "./clipsReview.module.css";

/**
 * The clips review's details (§4.14): what the shot shows, the voice it is heard with, its prompt
 * (readable, with **Edit · E** and **Regenerate with a note · ⇧N**, and a newer prompt to read
 * before generating), and every take with its checks.
 */
export function ClipDetails({ item, context }: { item: ShotItem; context: ReviewItemContext<ShotItem> }) {
  const entry = item.entry;
  const queryClient = useQueryClient();
  const prompt = useShotPrompt(context.projectId, item);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const version = prompt.entry?.version ?? null;
  const promptText = prompt.entry?.prompt?.prompt ?? null;

  const setVoice = async (source: "take" | "clip") => {
    setVoiceBusy(true);
    try {
      await requestSetVoiceSource(queryClient, context.projectId, { sceneId: item.scene.id, shotId: entry.shot.id, source });
    } catch (cause) {
      notify.error({ title: "Could not change the voice of the shot", message: describeError(cause) });
    } finally {
      setVoiceBusy(false);
    }
  };

  return (
    <Stack gap={0}>
      <section className={classes.section}>
        <span className={classes.label}>The shot</span>
        <Text size="sm" className={classes.wrap}>
          {entry.shot.description}
        </Text>
        <Text size="xs" c="dimmed">
          {entry.shot.type} · {formatSeconds(entry.shot.duration_seconds)} in the video (the clip is trimmed to that)
          {entry.continues_from != null ? ` · no cut: continues ${shotLabel(entry.continues_from).toLowerCase()}` : ""}
        </Text>
        {entry.voice_source != null && <VoiceSource item={item} disabled={voiceBusy || context.pending !== null} onChange={(source) => void setVoice(source)} />}
      </section>

      <section className={classes.section}>
        <Group justify="space-between" gap="xs">
          <span className={classes.label}>Prompt{version ? ` v${version.version}` : ""}</span>
          <Group gap={4}>
            <Button
              size="compact-xs"
              variant="subtle"
              leftSection={<Icons.edit size={ICON_SIZE.inline} />}
              disabled={prompt.editRefusal !== null}
              title={prompt.editRefusal ?? undefined}
              onClick={() => context.decide("editPrompt")}
            >
              Edit · E
            </Button>
          </Group>
        </Group>
        {version && (
          <Text size="xs" c="dimmed">
            {version.source === "manual" ? "Written by you" : "Written by the model"}
            {version.feedback ? ` with your note: “${version.feedback}”` : ""}
          </Text>
        )}
        <PromptNotices
          item={item}
          state={prompt}
          canGenerate={generateRefusal(entry) === null && context.pending === null}
          onGenerate={() => context.decide("regenerate")}
          onFeedback={() => context.decide("regenerateWithNote")}
          onEdit={() => context.decide("editPrompt")}
        />
        {promptText !== null && !prompt.newer && (
          <Disclosure label="The prompt" title="The prompt the clips are made from">
            <Code block className={classes.prompt}>
              {promptText}
            </Code>
          </Disclosure>
        )}
        {promptText === null && prompt.entry !== undefined && (
          <Text size="sm" c="dimmed">
            This shot has no prompt yet.
          </Text>
        )}
      </section>

      <section className={classes.section}>
        <span className={classes.label}>Takes</span>
        {takesInOrder(entry).map((take, index) => (
          <Stack key={take.id} gap={4} className={classes.takeDetail}>
            <Group gap={6} wrap="wrap">
              <Badge variant="outline" color="gray" className={classes.takeBadge}>
                {index + 1} · Take {take.take_number}
              </Badge>
              {take.selected ? <StatusBadge status="in_use" /> : take.state !== "ready" && <StatusBadge status={toStatus(take.state)} />}
              <CheckBadge take={take} />
              <DialogueBadge take={take} />
            </Group>
            <Text size="xs" c="dimmed">
              Seed {take.seed}
              {take.retry_attempt > 0 ? ` · automatic retry ${take.retry_attempt}` : ""}
              {take.state === "ready" || take.state === "checking_dialogue" ? ` · ${clipText(take)}` : ""}
            </Text>
            <TakeProblems take={take} />
          </Stack>
        ))}
        {entry.takes.length === 0 && (
          <Text size="sm" c="dimmed">
            No take yet.
          </Text>
        )}
      </section>
    </Stack>
  );
}
