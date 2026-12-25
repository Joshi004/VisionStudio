import { useCallback, useState } from "react";
import { Alert, Badge, Button, Group, Loader, Paper, Select, Stack, Text, TextInput, Textarea } from "@mantine/core";
import { useQueries } from "@tanstack/react-query";

import {
  useSetVoice,
  useSetVoiceDescription,
  useStartAuditionLine,
  useStartAuditions,
  type AuditionSample,
  type LibraryCharacter,
} from "../../api/characterLab";
import { useJob } from "../../api/jobs";
import { voiceLabRunQuery, useVoices } from "../../api/voiceLab";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { LicenseNotice } from "../voiceLab/LicenseNotice";
import { auditionProblem, LIMITS, normalizedText, voiceNameProblem } from "./characterLabView";
import { PaidButton } from "../../ui/PaidButton";
import { useUnsavedChanges } from "../../ui/forms";
import { CandidatePicker } from "../lab/library";

/** The line a finished "write a line" job wrote, or null while it has none. */
function auditionLineOf(output: unknown): string | null {
  if (typeof output === "object" && output !== null && "audition_line" in output) {
    const line = output.audition_line;
    return typeof line === "string" && line.trim() !== "" ? line : null;
  }
  return null;
}

/** Where a character's audition samples are kept in this browser tab, until one is used. */
function samplesKey(characterId: number): string {
  return `visionaistd.lab.auditions.${characterId}`;
}

function readSamples(characterId: number): AuditionSample[] {
  try {
    const stored = window.sessionStorage.getItem(samplesKey(characterId));
    const parsed: unknown = stored === null ? [] : JSON.parse(stored);
    return Array.isArray(parsed)
      ? parsed.filter(
          (item): item is AuditionSample =>
            typeof item === "object" && item !== null && typeof (item as AuditionSample).voice_run_id === "number",
        )
      : [];
  } catch {
    return [];
  }
}

/**
 * The samples of the last audition, kept per character in this browser tab (UX-030): closing the
 * drawer, leaving the page or a reload does not lose them. They go once one is used.
 */
function useKeptSamples(characterId: number) {
  const [samples, setState] = useState<AuditionSample[]>(() => readSamples(characterId));
  const setSamples = useCallback(
    (next: AuditionSample[]) => {
      try {
        if (next.length === 0) {
          window.sessionStorage.removeItem(samplesKey(characterId));
        } else {
          window.sessionStorage.setItem(samplesKey(characterId), JSON.stringify(next));
        }
      } catch {
        // A full or blocked storage only means the samples are not kept.
      }
      setState(next);
    },
    [characterId],
  );
  return [samples, setSamples] as const;
}

/** What closing the drawer or leaving asks while a changed voice description is not saved. */
const DESCRIPTION_DISCARD = {
  title: "Discard the voice description?",
  body: "The changed voice description is not saved yet: it is saved when you audition. It is lost if you go on.",
  confirmLabel: "Discard changes",
  cancelLabel: "Keep editing",
  destructive: true,
} as const;

/** The audition samples as candidates: followed while they are made, each with **Use this**. */
function AuditionSamples({
  samples,
  nameProblem,
  usingRunId,
  onUse,
}: {
  samples: AuditionSample[];
  nameProblem: string | null;
  usingRunId: number | null;
  onUse: (voiceRunId: number) => void;
}) {
  const runs = useQueries({ queries: samples.map((sample) => voiceLabRunQuery(sample.voice_run_id)) });
  return (
    <CandidatePicker
      kind="audio"
      noun="samples"
      minWidth={240}
      useDisabledReason={nameProblem}
      usingKey={usingRunId}
      onUse={onUse}
      candidates={samples.map((sample, index) => {
        const run = runs[index]?.data;
        const job = run?.job ?? sample.job;
        const url = run?.url ?? sample.url;
        const failed = job !== null && (job.status === "failed" || job.status === "cancelled");
        return {
          key: sample.voice_run_id,
          label: `Sample ${index + 1}`,
          src: url,
          error: failed ? (job?.error ?? "This sample could not be made.") : null,
          pending:
            url === null && !failed ? (
              <Group gap="xs">
                <Loader size="xs" />
                {job !== null ? <JobStatusBadge job={job} /> : <Text size="xs">One to three minutes.</Text>}
              </Group>
            ) : undefined,
        };
      })}
    />
  );
}

/**
 * The voice step, all optional: a character without a voice is mute (pictures and silent clips
 * only). Give it a voice by choosing one already saved, or by auditioning: describe the voice,
 * read one line three ways, and keep the sample you like as a named voice.
 */
export function VoiceAudition({ character }: { character: LibraryCharacter }) {
  const voices = useVoices();
  const setVoice = useSetVoice();
  const saveDescription = useSetVoiceDescription();
  const writeLine = useStartAuditionLine();
  const auditions = useStartAuditions();

  const [existingId, setExistingId] = useState<string | null>(
    character.voice ? String(character.voice.id) : null,
  );
  const [description, setDescription] = useState(character.voice_description ?? "");
  // The line is what was typed, or else what the language model wrote. A new "write a line"
  // click clears what was typed, so its answer is shown.
  const [typedLine, setTypedLine] = useState<string | null>(null);
  const [lineJobId, setLineJobId] = useState<number | null>(null);
  const [samples, setSamples] = useKeptSamples(character.id);
  const [voiceName, setVoiceName] = useState(character.name);

  const lineJob = useJob(lineJobId);
  const writtenLine = lineJob.data?.status === "succeeded" ? auditionLineOf(lineJob.data.output) : null;
  const line = typedLine ?? writtenLine ?? "";
  const writingLine = writeLine.isPending || lineJob.data?.status === "queued" || lineJob.data?.status === "running";
  const lineFailed = lineJob.data?.status === "failed" || lineJob.data?.status === "cancelled";

  const problem = auditionProblem(description, line);
  const nameProblem = voiceNameProblem(voiceName);
  const descriptionChanged = normalizedText(description) !== normalizedText(character.voice_description ?? "");
  useUnsavedChanges(descriptionChanged && !saveDescription.isPending, DESCRIPTION_DISCARD);

  function audition() {
    const start = () =>
      auditions.mutate({ characterId: character.id, line: line.trim() }, { onSuccess: setSamples });
    if (descriptionChanged) {
      // The samples are made from the saved description, so save it first.
      saveDescription.mutate(
        { characterId: character.id, voiceDescription: description.trim() },
        { onSuccess: start },
      );
    } else {
      start();
    }
  }

  return (
    <Stack gap="lg">
      <Stack gap={4}>
        <Group gap="xs">
          <Text size="sm" fw={500}>
            Voice:
          </Text>
          {character.voice !== null ? (
            <Badge variant="light" color="grape">
              {character.voice.name}
            </Badge>
          ) : (
            <Badge variant="light" color="gray">
              Mute
            </Badge>
          )}
          {character.voice !== null && (
            <Button
              size="compact-xs"
              variant="default"
              loading={setVoice.isPending && setVoice.variables?.choice.source === "none"}
              onClick={() => setVoice.mutate({ characterId: character.id, choice: { source: "none" } })}
            >
              Make it mute
            </Button>
          )}
        </Group>
        <Text size="xs" c="dimmed">
          A mute character has no dialogue: you can make pictures and silent clips with it. You can
          give it a voice later.
        </Text>
      </Stack>

      <Paper withBorder p="md">
        <Stack gap="sm">
          <Text fw={600}>Use a saved voice</Text>
          <Select
            label="Saved voice"
            placeholder={voices.data?.length === 0 ? "No saved voices yet" : "Choose a voice"}
            data={(voices.data ?? []).map((voice) => ({ value: String(voice.id), label: voice.name }))}
            value={existingId}
            onChange={setExistingId}
            searchable
            nothingFoundMessage="No such voice"
          />
          <Group>
            <Button
              disabled={existingId === null}
              loading={setVoice.isPending && setVoice.variables?.choice.source === "existing"}
              onClick={() =>
                existingId !== null &&
                setVoice.mutate({
                  characterId: character.id,
                  choice: { source: "existing", voice_id: Number(existingId) },
                })
              }
            >
              Use this voice
            </Button>
          </Group>
        </Stack>
      </Paper>

      <Paper withBorder p="md">
        <Stack gap="sm">
          <Text fw={600}>Audition a new voice</Text>
          <Textarea
            label="Voice description"
            description={`For example: a warm, thoughtful young woman with a calm delivery. ${description.length} of ${LIMITS.voiceDescription} characters.`}
            value={description}
            onChange={(event) => setDescription(event.currentTarget.value)}
            autosize
            minRows={2}
          />
          <Textarea
            label="Sample line"
            description={`What the three samples say. ${line.length} of ${LIMITS.speech} characters.`}
            value={line}
            onChange={(event) => setTypedLine(event.currentTarget.value)}
            autosize
            minRows={2}
          />
          <Group gap="xs">
            <PaidButton
              variant="default"
              size="compact-sm"
              cost={{ paidCalls: 1 }}
              confirm={{
                title: "Generate a sample line?",
                body: "The language model writes a line from the character's personality. It replaces the line in the box.",
                confirmLabel: "Generate",
              }}
              onConfirm={() => {
                setTypedLine(null);
                writeLine.mutate(character.id, { onSuccess: (job) => setLineJobId(job.id) });
              }}
              loading={writingLine}
            >
              Generate a line
            </PaidButton>
            <Text size="xs" c="dimmed">
              One call to the language model, from the character's personality.
            </Text>
          </Group>
          {lineFailed && (
            <Alert color="red" p="xs" title="The line could not be written">
              {lineJob.data?.error ?? "No reason was given."}
            </Alert>
          )}

          <Stack gap={6} align="flex-start">
            <PaidButton
              cost={{ remoteJobs: 3, remoteUnit: "sample" }}
              confirm={{
                title: "Generate 3 samples of this voice?",
                body: descriptionChanged
                  ? "The voice description is saved first. Then the remote server reads the line three times, one to three minutes each. The samples also appear in the Voice tab."
                  : "The remote server reads the line three times, one to three minutes each. The samples also appear in the Voice tab.",
                confirmLabel: "Generate samples",
              }}
              onConfirm={audition}
              loading={auditions.isPending || saveDescription.isPending}
              disabled={problem !== null}
            >
              Audition: generate 3 samples
            </PaidButton>
            {problem !== null && description.trim() !== "" && line.trim() !== "" && (
              <Alert color="yellow" p="xs">
                {problem}
              </Alert>
            )}
            <Text size="xs" c="dimmed">
              Three remote server jobs of one to three minutes. They start only when you press the button, and
              they also appear in the Voice tab.
            </Text>
            <LicenseNotice />
          </Stack>

          {samples.length > 0 && (
            <Stack gap="sm">
              <TextInput
                label="Name to save the chosen voice under"
                value={voiceName}
                onChange={(event) => setVoiceName(event.currentTarget.value)}
                error={nameProblem}
                maw={360}
              />
              <Group gap="xs">
                <Text size="xs" c="dimmed">
                  The samples stay here, also after closing, until you use one. They are in the Voice
                  playground&apos;s runs too.
                </Text>
                <Button size="compact-xs" variant="subtle" onClick={() => setSamples([])}>
                  Dismiss the samples
                </Button>
              </Group>
              <AuditionSamples
                samples={samples}
                nameProblem={nameProblem}
                usingRunId={
                  setVoice.isPending && setVoice.variables?.choice.source === "audition"
                    ? (setVoice.variables.choice.voice_run_id ?? null)
                    : null
                }
                onUse={(voiceRunId) =>
                  setVoice.mutate(
                    {
                      characterId: character.id,
                      choice: { source: "audition", voice_run_id: voiceRunId, name: voiceName.trim() },
                    },
                    { onSuccess: () => setSamples([]) },
                  )
                }
              />
            </Stack>
          )}
        </Stack>
      </Paper>

    </Stack>
  );
}
