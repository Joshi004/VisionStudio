import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Button,
  Group,
  List,
  Notification,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
} from "@mantine/core";

import { ConfirmBody } from "../ConfirmBody";
import { confirmAction } from "../confirmAction";
import { CostLine } from "../CostLine";
import { EmptyState } from "../EmptyState";
import { ErrorState } from "../ErrorState";
import { ICON_SIZE, Icons } from "../icons";
import { notify } from "../notify";
import { PaidButton } from "../PaidButton";
import { QueryState, type QueryLike } from "../QueryState";
import { SkeletonCards, SkeletonMedia, SkeletonRows } from "../Skeletons";
import { ToastBody } from "../ToastBody";
import { tokens } from "../theme/tokens";
import { GallerySection, Specimen } from "./GallerySection";

/** What a confirmation in the gallery does: nothing, said in a toast. */
function nothingStarted() {
  notify.success("Nothing was started: this is the gallery.");
}

const SAMPLE_ERROR = new Error("The server answered with an error (HTTP 502).");

/** A confirmation drawn in place, as the dialog shows it. */
function ConfirmPreview({
  title,
  ...options
}: Parameters<typeof confirmAction>[0]) {
  return (
    <Paper withBorder shadow="md" p="md" bg={tokens.raised}>
      <Stack gap="md">
        <Text fw={600}>{title}</Text>
        <ConfirmBody options={{ title, ...options }} onAnswer={() => undefined} />
      </Stack>
    </Paper>
  );
}

export function ToastSection() {
  // A mutation that always fails, sent nowhere: it shows the default error toast (MutationCache)
  // with Retry, which runs it again in the same toast.
  const failing = useMutation({
    mutationFn: () => Promise.reject(SAMPLE_ERROR),
    meta: { errorTitle: "Could not save the example" },
  });
  return (
    <GallerySection
      id="toasts"
      title="Toasts and confirmations"
      description="A toast says that something worked, started or failed. Errors stay until closed and offer Retry. Every paid or remote-server action asks once and states its cost; only a question that destroys something is red."
    >
      <Specimen label="Show a toast" note="top right, three at most">
        <Group gap="sm">
          <Button
            variant="default"
            onClick={() => notify.success("The scene definition was saved.", { undo: () => undefined })}
          >
            Success with Undo
          </Button>
          <Button
            variant="default"
            onClick={() => notify.started("12 clips", { detail: "They run on the remote server." })}
          >
            Started
          </Button>
          <Button
            variant="default"
            onClick={() =>
              notify.error({
                title: "Could not start the takes",
                message: SAMPLE_ERROR.message,
                onRetry: () => undefined,
              })
            }
          >
            Error with Retry
          </Button>
          <Button
            variant="default"
            onClick={() => {
              const toast = notify.progress({ title: "Deleting 3 projects", message: "1 of 3" });
              window.setTimeout(() => toast.update("2 of 3"), 900);
              window.setTimeout(() => toast.success("3 projects deleted."), 1800);
            }}
          >
            Progress
          </Button>
          <Button variant="default" onClick={() => failing.mutate()} loading={failing.isPending}>
            Failing mutation
          </Button>
        </Group>
      </Specimen>
      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="md">
        <Specimen label="Success" note="4 s">
          <Notification
            color="teal"
            icon={<Icons.done size={ICON_SIZE.nav} />}
            withCloseButton
            withBorder
          >
            <ToastBody
              id="gallery-success"
              message="The scene definition was saved."
              actions={[{ label: "Undo" }]}
            />
          </Notification>
        </Specimen>
        <Specimen label="Started" note="links to Activity">
          <Notification
            color="teal"
            icon={<Icons.done size={ICON_SIZE.nav} />}
            title="Started 12 clips"
            withCloseButton
            withBorder
          >
            <ToastBody
              id="gallery-started"
              message="They run on the remote server."
              actions={[{ label: "Activity" }]}
            />
          </Notification>
        </Specimen>
        <Specimen label="Error" note="stays until closed">
          <Notification
            color="red"
            icon={<Icons.failed size={ICON_SIZE.nav} />}
            title="Could not start the takes"
            withCloseButton
            withBorder
          >
            <ToastBody id="gallery-error" message={SAMPLE_ERROR.message} actions={[{ label: "Retry" }]} />
          </Notification>
        </Specimen>
      </SimpleGrid>
      <Specimen label="Cost line" note="CostLine: coin for paid calls, server for remote work">
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="sm">
          <CostLine cost={{ paidCalls: 5 }} />
          <CostLine cost={{ remoteJobs: 12, remoteUnit: "clip", minutes: 9 }} />
          <CostLine cost={{ paidCalls: 1, remoteJobs: 4, remoteUnit: "picture" }} />
          <CostLine cost={{ dollars: 0.14, upTo: true }} />
        </SimpleGrid>
      </Specimen>
      <Specimen label="Paid button" note="PaidButton: the cost is in the tooltip and in the question">
        <Group gap="sm">
          <PaidButton
            cost={{ paidCalls: 3 }}
            confirm={{
              title: "Write the music bible?",
              body: "The model writes the bible in three steps. Earlier versions stay.",
              confirmLabel: "Run",
            }}
            onConfirm={nothingStarted}
          >
            Run
          </PaidButton>
          <PaidButton
            variant="default"
            cost={{ remoteJobs: 12, remoteUnit: "clip", minutes: 9 }}
            confirm={{ title: "Generate 12 clips?", confirmLabel: "Generate" }}
            onConfirm={nothingStarted}
          >
            Generate all
          </PaidButton>
          <PaidButton cost={{ paidCalls: 1 }} confirm={{ title: "Run?", confirmLabel: "Run" }} onConfirm={nothingStarted} loading>
            Running
          </PaidButton>
          <PaidButton
            cost={{ paidCalls: 1 }}
            confirm={{ title: "Run?", confirmLabel: "Run" }}
            onConfirm={nothingStarted}
            disabled
            disabledReason="Write the story first."
          >
            Disabled
          </PaidButton>
        </Group>
      </Specimen>
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        <Specimen label="Paid question" note="not red">
          <ConfirmPreview
            title="Define 14 shots?"
            body="The model describes each shot that has no definition yet. Earlier versions stay."
            cost={{ paidCalls: 14 }}
            confirmLabel="Generate all"
          />
        </Specimen>
        <Specimen label="Destructive question" note="red, names what goes, starts on Cancel">
          <ConfirmPreview
            title="Delete take 3 and its file?"
            body="The take and its audio file are deleted. This cannot be undone."
            confirmLabel="Delete take"
            destructive
          />
        </Specimen>
      </SimpleGrid>
      <Group gap="sm">
        <Button
          variant="default"
          onClick={() =>
            void confirmAction({
              title: "Make 4 pictures?",
              body: "The pictures are made on the remote server.",
              cost: { remoteJobs: 4, remoteUnit: "picture" },
              confirmLabel: "Make",
            }).then((yes) => yes && nothingStarted())
          }
        >
          Open a paid question
        </Button>
        <Button
          variant="default"
          onClick={() =>
            void confirmAction({
              title: "Delete take 3 and its file?",
              body: "The take and its audio file are deleted. This cannot be undone.",
              confirmLabel: "Delete take",
              destructive: true,
            }).then((yes) => yes && nothingStarted())
          }
        >
          Open a destructive question
        </Button>
      </Group>
    </GallerySection>
  );
}

type Demo = "loading" | "error" | "empty" | "content";

function demoQuery(state: Demo, retrying: boolean, onRetry: () => void): QueryLike<string[]> {
  return {
    data: state === "empty" ? [] : state === "content" ? ["Opening", "The fall", "Back up"] : undefined,
    error: state === "error" ? SAMPLE_ERROR : null,
    isError: state === "error",
    isFetching: retrying,
    refetch: onRetry,
  };
}

export function LoadStateSection() {
  const [state, setState] = useState<Demo>("loading");
  const [retrying, setRetrying] = useState(false);
  const query = demoQuery(state, retrying, () => {
    setRetrying(true);
    window.setTimeout(() => setRetrying(false), 1200);
  });
  return (
    <GallerySection
      id="load-states"
      title="Loading, errors and empty"
      description="QueryState gives loaded content its four states: a skeleton shaped like the content on the first load, an error with Retry, the empty state, or the content."
    >
      <Specimen label="QueryState">
        <Stack gap="sm">
          <SegmentedControl
            value={state}
            onChange={(value) => setState(value as Demo)}
            data={[
              { value: "loading", label: "Loading" },
              { value: "error", label: "Error" },
              { value: "empty", label: "Empty" },
              { value: "content", label: "Content" },
            ]}
            w="fit-content"
          />
          <QueryState
            query={query}
            errorTitle="Could not load the scenes"
            skeleton={<SkeletonRows count={3} />}
            isEmpty={(scenes) => scenes.length === 0}
            empty={
              <EmptyState
                size="sm"
                icon={Icons.scenes}
                title="No scenes yet."
                description="Split the story into scenes first."
              />
            }
          >
            {(scenes) => (
              <Paper withBorder p="md">
                <List size="sm">
                  {scenes.map((scene) => (
                    <List.Item key={scene}>{scene}</List.Item>
                  ))}
                </List>
              </Paper>
            )}
          </QueryState>
        </Stack>
      </Specimen>
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        <Specimen label="ErrorState" note="md, for a page">
          <ErrorState title="Could not load the projects" error={SAMPLE_ERROR} onRetry={() => undefined} />
        </Specimen>
        <Specimen label="ErrorState" note="sm, retrying, inside a panel">
          <ErrorState
            size="sm"
            title="Could not load the versions"
            error={SAMPLE_ERROR}
            onRetry={() => undefined}
            retrying
          />
        </Specimen>
      </SimpleGrid>
      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="md">
        <Specimen label="SkeletonRows">
          <SkeletonRows count={3} withLeading />
        </Specimen>
        <Specimen label="SkeletonCards">
          <SkeletonCards count={2} cols={2} />
        </Specimen>
        <Specimen label="SkeletonMedia">
          <SkeletonMedia />
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}
