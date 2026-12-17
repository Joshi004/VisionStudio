import { useState } from "react";
import { Button, Code, Skeleton, Stack, Text } from "@mantine/core";

import { describeError } from "../../api/errors";
import { useJobPrompt, useLabImagePrompt } from "../../api/prompts";
import { Disclosure } from "../../ui/Disclosure";
import { PromptDrawer, type PromptTarget } from "../story/PromptDrawer";
import { excerpt, instructionsOf, jobPromptFacts } from "../story/promptFormat";

const EXCERPT_STYLE = { whiteSpace: "pre-wrap", wordBreak: "break-word" } as const;

type PromptDetailsProps = {
  /** What the prompt made: "The front picture", "The definition". */
  label: string;
  /** The lab picture whose prompt to show. */
  imageId?: number | null;
  /** Or the job that made it. */
  jobId?: number | null;
  /** A version the owner wrote has no prompt. */
  manual?: boolean;
  defaultOpened?: boolean;
};

/**
 * The prompt behind a picture or a version, folded under its name (UX-025): the prompts live in
 * the card's details, not in a hover card over the picture. It loads only when opened, and
 * **Open full prompt** shows all of it.
 */
export function PromptDetails({ label, imageId = null, jobId = null, manual = false, defaultOpened = false }: PromptDetailsProps) {
  const [opened, setOpened] = useState(defaultOpened);
  const [drawer, setDrawer] = useState<PromptTarget | null>(null);
  const target: PromptTarget | null = manual ? null : imageId !== null ? { image: imageId } : jobId !== null ? { job: jobId } : null;

  return (
    <>
      <Disclosure label={label} opened={opened} onChange={setOpened}>
        <Stack gap="xs" pt={4}>
          {manual && (
            <Text size="sm" c="dimmed">
              Written by you. No model was asked: this version is your own edit.
            </Text>
          )}
          {!manual && target === null && (
            <Text size="sm" c="dimmed">
              No prompt is stored for this one: it was uploaded or made by code.
            </Text>
          )}
          {opened && target !== null && "image" in target && <ImagePrompt imageId={target.image} />}
          {opened && target !== null && "job" in target && <JobPromptExcerpt jobId={target.job} />}
          {target !== null && (
            <Button size="compact-xs" variant="default" onClick={() => setDrawer(target)} style={{ alignSelf: "flex-start" }}>
              Open full prompt
            </Button>
          )}
        </Stack>
      </Disclosure>
      <PromptDrawer target={drawer} onClose={() => setDrawer(null)} />
    </>
  );
}

function Loading() {
  return (
    <Stack gap={6}>
      <Skeleton height={12} width="40%" />
      <Skeleton height={48} />
    </Stack>
  );
}

function ImagePrompt({ imageId }: { imageId: number }) {
  const { data, isLoading, isError, error } = useLabImagePrompt(imageId);
  if (isLoading) {
    return <Loading />;
  }
  if (isError || !data) {
    return (
      <Text size="sm" c="red">
        {describeError(error)}
      </Text>
    );
  }
  if (!data.prompt) {
    return (
      <Text size="sm" c="dimmed">
        This picture was uploaded, so no prompt made it.
      </Text>
    );
  }
  const facts = [data.model, data.seed !== null ? `seed ${data.seed}` : null].filter(Boolean);
  return (
    <Stack gap={4}>
      {facts.length > 0 && (
        <Text size="xs" c="dimmed">
          {facts.join(" · ")}
        </Text>
      )}
      <Code block style={EXCERPT_STYLE}>
        {excerpt(data.prompt, 700)}
      </Code>
    </Stack>
  );
}

function JobPromptExcerpt({ jobId }: { jobId: number }) {
  const { data, isLoading, isError, error } = useJobPrompt(jobId);
  if (isLoading) {
    return <Loading />;
  }
  if (isError || !data) {
    return (
      <Text size="sm" c="red">
        {describeError(error)}
      </Text>
    );
  }
  if (data.kind === "none") {
    return (
      <Text size="sm" c="dimmed">
        No model was asked for this version.
      </Text>
    );
  }
  const facts = jobPromptFacts(data);
  const text = data.kind === "llm" ? instructionsOf(data) : (data.media?.prompt ?? "");
  return (
    <Stack gap={4}>
      {facts.length > 0 && (
        <Text size="xs" c="dimmed">
          {facts.join(" · ")}
        </Text>
      )}
      {text.trim() !== "" && (
        <Code block style={EXCERPT_STYLE}>
          {excerpt(text, 700)}
        </Code>
      )}
    </Stack>
  );
}
