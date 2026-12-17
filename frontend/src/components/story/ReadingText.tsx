import { Alert, Button, Group, Loader, Text } from "@mantine/core";
import ReactMarkdown, { type Components } from "react-markdown";

import { describeError } from "../../api/errors";
import {
  useReadingText,
  useRetryReadingText,
} from "../../api/voiceRecordings";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";

type ReadingTextProps = {
  projectId: number;
  sceneId: string;
  /** The scene's text as it is, shown until the laid-out text is ready or when it cannot be. */
  text: string;
  /** False until the text is needed, so nothing is asked (or paid for) before. */
  enabled: boolean;
};

// A new line inside a paragraph is a short pause, so the line breaks are shown as they are
// written. A blank line starts a new paragraph: the longer pause.
const COMPONENTS: Components = {
  p: ({ children }) => (
    <Text size="xl" lh={1.8} mb="lg" style={{ whiteSpace: "pre-line" }}>
      {children}
    </Text>
  ),
  strong: ({ children }) => (
    <Text span inherit fw={800} c="blue">
      {children}
    </Text>
  ),
};

/** Laying the text out again is one paid model call. */
const RETRY_COST: Cost = { paidCalls: 1 };

/**
 * One scene's text for reading aloud, laid out with line breaks at the pauses and bold on the
 * words to lean on. The layout is made by a language model, which changes no word (the server
 * checks it). Until it is ready, and if it fails, the plain text is shown, so recording is never
 * blocked.
 */
export function ReadingText({
  projectId,
  sceneId,
  text,
  enabled,
}: ReadingTextProps) {
  const reading = useReadingText(projectId, sceneId, enabled);
  const retry = useRetryReadingText(projectId, sceneId);

  const result = reading.data;
  if (result?.status === "ready" && result.markdown !== null) {
    return (
      // Only paragraphs and bold are shown, whatever else the answer holds. Raw HTML is shown
      // as text by react-markdown.
      <ReactMarkdown
        components={COMPONENTS}
        allowedElements={["p", "strong"]}
        unwrapDisallowed
      >
        {result.markdown}
      </ReactMarkdown>
    );
  }

  const failure = retry.isError
    ? describeError(retry.error)
    : result?.status === "failed"
      ? (result.error ?? "The text could not be laid out.")
      : reading.error !== null
        ? describeError(reading.error)
        : null;
  const working = failure === null && enabled;

  return (
    <>
      <Text size="xl" lh={1.8} style={{ whiteSpace: "pre-wrap" }}>
        {text}
      </Text>
      {working && (
        <Group gap="xs" mt="sm">
          <Loader size="xs" />
          <Text size="xs" c="dimmed">
            Laying the text out for reading…
          </Text>
        </Group>
      )}
      {failure !== null && (
        <Alert
          color="yellow"
          mt="sm"
          title="The text is shown as it is"
          styles={{ message: { fontSize: "var(--mantine-font-size-xs)" } }}
        >
          <Group justify="space-between" wrap="nowrap" gap="sm">
            <Text size="xs">{failure}</Text>
            <Button
              size="compact-xs"
              variant="default"
              loading={retry.isPending || reading.isFetching}
              rightSection={
                result?.status === "failed" ? <CostIcon cost={RETRY_COST} size={12} /> : undefined
              }
              onClick={() => {
                if (result?.status === "failed") {
                  confirmThen(
                    {
                      title: "Lay the text out again?",
                      body: "The model lays the text out for reading again. The text itself does not change.",
                      cost: RETRY_COST,
                      confirmLabel: "Try again",
                    },
                    () => retry.mutate(),
                  );
                } else {
                  void reading.refetch();
                }
              }}
            >
              Try again
            </Button>
          </Group>
        </Alert>
      )}
    </>
  );
}
