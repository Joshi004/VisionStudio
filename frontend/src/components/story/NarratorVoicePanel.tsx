import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Group,
  Loader,
  Modal,
  Paper,
  Select,
  Stack,
  Text,
} from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import {
  useChooseNarratorVoice,
  useDeriveNarratorVoice,
  useNarratorVoice,
  type NarratorVoice,
} from "../../api/storyVoices";
import { useVoices } from "../../api/voiceLab";
import { PromptHoverCard } from "./PromptHoverCard";
import { PaidButton } from "../../ui/PaidButton";
import { StatusBadge, toStatus } from "../../ui/status";
import { CostLine } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";
import { AudioPlayer } from "../../ui/media";
import { formatClock } from "../../format";
import { panelHelp } from "../../help";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader } from "../../ui/step";

/** Deriving a voice: the model describes it, then the remote server makes a sample. */
const DERIVE_COST: Cost = { paidCalls: 1, remoteJobs: 1, remoteUnit: "voice sample" };

type NarratorVoicePanelProps = {
  projectId: number;
};

function progressText(narrator: NarratorVoice): string | null {
  if (narrator.status !== "in_progress") {
    return null;
  }
  return narrator.stage === "making_sample"
    ? "Making the voice sample."
    : "Writing the voice description.";
}

function deriveLabel(narrator: NarratorVoice): string {
  if (narrator.status === "failed") {
    return "Retry";
  }
  return narrator.version === null ? "Generate" : "Regenerate";
}

/**
 * The narrator half of the Voices stage: the project's narrator voice. It is derived from the
 * Story Bible's storytelling style, the same way as a character's voice, or chosen by hand from
 * the saved voices. Deriving a voice over one chosen by hand asks first.
 */
export function NarratorVoicePanel({ projectId }: NarratorVoicePanelProps) {
  const {
    data: narrator,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
    dataUpdatedAt,
  } = useNarratorVoice(projectId);
  const voices = useVoices();
  const derive = useDeriveNarratorVoice(projectId);
  const choose = useChooseNarratorVoice(projectId);
  const [confirming, setConfirming] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  const busy = derive.isPending || choose.isPending;
  const status = narrator ? toStatus(narrator.status) : null;
  const progress = narrator ? progressText(narrator) : null;
  const active = narrator?.status === "in_progress";
  const source = narrator?.version?.source ?? null;

  const options = (voices.data ?? []).map((voice) => ({
    value: String(voice.id),
    label: voice.name,
  }));
  const lengths = new Map((voices.data ?? []).map((voice) => [String(voice.id), voice.duration_s]));
  // The saved voice picked in the list: its sample plays before it is used (UX-021).
  const pickedVoice = (voices.data ?? []).find((voice) => String(voice.id) === picked) ?? null;

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Narrator voice"
        help={panelHelp("narrator_voice")}
        updatedAt={dataUpdatedAt}
        blocked={narrator && !active ? narrator.blocked_reason : null}
        primary={
          narrator && (
            <PaidButton
              cost={DERIVE_COST}
              confirm={{
                title:
                  narrator.version === null
                    ? "Generate the narrator's voice?"
                    : "Regenerate the narrator's voice?",
                body: "The model describes the voice from the Story Bible's storytelling style, then the remote server makes a sample of it. Earlier voices stay in the saved voices.",
                confirmLabel: deriveLabel(narrator),
              }}
              askInstead={narrator.needs_confirmation ? () => setConfirming(true) : undefined}
              onConfirm={() => derive.mutate({ confirmReplaceManual: false })}
              loading={active}
              disabled={!narrator.can_run || busy}
            >
              {deriveLabel(narrator)}
            </PaidButton>
          )
        }
      />
      {isLoading && <SkeletonRows count={2} withLeading />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the narrator voice"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}

      <Paper withBorder p="md">
        <Stack gap="sm">
          {narrator && status && (
            <Stack gap={4}>
              <Group gap="xs">
                <StatusBadge status={status} detail={progress ?? undefined} />
                {source !== null && (
                  <Badge variant="light" color={source === "ai" ? "blue" : "teal"}>
                    {source === "ai" ? "from the Story Bible" : "chosen by hand"}
                  </Badge>
                )}
                {narrator.version !== null && (
                  <PromptHoverCard
                    jobId={narrator.version.job_id}
                    source={narrator.version.source}
                    codeNote="A saved voice chosen for this project. No model was asked."
                  >
                    <Badge variant="light" style={{ cursor: "help" }}>
                      v{narrator.version.version}
                    </Badge>
                  </PromptHoverCard>
                )}
                {narrator.voice !== null && (
                  <Text size="sm" fw={500}>
                    {narrator.voice.name}
                  </Text>
                )}
              </Group>
              {progress !== null && (
                <Group gap="xs">
                  <Loader size="xs" />
                  <Text size="xs" c="dimmed">
                    {progress}
                  </Text>
                </Group>
              )}
              {narrator.reasons.map((text, index) => (
                <Text key={`${index}:${text}`} size="xs" c="yellow">
                  {text}
                </Text>
              ))}
              {narrator.status === "failed" && narrator.error !== null && (
                <Alert color="red" p="xs" title="The narrator voice could not be made">
                  {narrator.error}
                </Alert>
              )}
              {narrator.instruction !== null && (
                <Text size="xs" c="dimmed">
                  Designed from: {narrator.instruction}
                </Text>
              )}
              {narrator.voice !== null && (
                <AudioPlayer src={narrator.voice.url} label="The narrator voice sample" />
              )}
            </Stack>
          )}

          <Group align="flex-end" gap="sm">
            <Select
              label="Or choose a saved voice"
              placeholder={voices.isLoading ? "Loading voices" : "Choose a voice"}
              data={options}
              value={picked}
              onChange={setPicked}
              searchable
              nothingFoundMessage="No saved voices"
              disabled={busy}
              style={{ flexGrow: 1 }}
              renderOption={({ option }) => (
                <Group justify="space-between" wrap="nowrap" gap="sm" style={{ flex: 1 }}>
                  <Text size="sm" truncate>
                    {option.label}
                  </Text>
                  {lengths.get(option.value) !== undefined && (
                    <Text size="xs" c="dimmed" className="tabular-nums">
                      {formatClock(lengths.get(option.value) ?? 0)}
                    </Text>
                  )}
                </Group>
              )}
            />
            <Button
              variant="default"
              disabled={picked === null || busy}
              loading={choose.isPending}
              onClick={() => {
                if (picked !== null) {
                  choose.mutate(Number(picked), { onSuccess: () => setPicked(null) });
                }
              }}
            >
              Use this
            </Button>
          </Group>
          {pickedVoice !== null && (
            <Stack gap={4}>
              <AudioPlayer
                src={pickedVoice.url}
                duration={pickedVoice.duration_s}
                variant="compact"
                label={`The sample of ${pickedVoice.name}`}
              />
              {pickedVoice.transcript !== "" && (
                <Text size="xs" c="dimmed" lineClamp={2}>
                  &ldquo;{pickedVoice.transcript}&rdquo;
                </Text>
              )}
            </Stack>
          )}
        </Stack>
      </Paper>

      <Modal
        opened={confirming}
        onClose={() => setConfirming(false)}
        title="Replace the narrator's voice?"
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            The narrator&apos;s voice was chosen by hand. Regenerating it from the Story Bible
            replaces that choice. The earlier voice stays in the saved voices.
          </Text>
          <CostLine cost={DERIVE_COST} />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button
              data-autofocus
              onClick={() => {
                derive.mutate({ confirmReplaceManual: true });
                setConfirming(false);
              }}
            >
              Regenerate
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
