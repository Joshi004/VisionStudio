import { useState } from "react";
import { Paper, SimpleGrid, Stack, Text } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";

import { ApiError } from "../../api/errors";
import { EmptyState } from "../EmptyState";
import { ErrorState } from "../ErrorState";
import { SkeletonMedia } from "../Skeletons";
import { Icons } from "../icons";
import { notify } from "../notify";
import { DecisionBar, EndSummary, FoldedRow, ReviewProgress, countStates } from "../review";
import type { ReviewDecision, ReviewItemState } from "../review";
import { SortableList } from "../SortableList";
import { GallerySection, Specimen } from "./GallerySection";

type Piece = { id: number; name: string; reviewed: boolean };

const PIECE: Piece = { id: 1, name: "Shot 4", reviewed: false };

/** Decisions of a made-up kind, sent nowhere. */
const DECISIONS: ReviewDecision<Piece>[] = [
  {
    id: "accept",
    label: "Mark reviewed",
    verb: { label: "Mark reviewed", doing: "Marking reviewed", done: "reviewed" },
    shortcut: "enter",
    icon: Icons.markReviewed,
    main: true,
  },
  {
    id: "again",
    label: "Regenerate",
    verb: { label: "Regenerate", doing: "Regenerating", done: "regenerated" },
    shortcut: "n",
    icon: Icons.regenerate,
    cost: () => ({ paidCalls: 1 }),
  },
  {
    id: "edit",
    label: "Edit the brief",
    verb: { label: "Edit", doing: "Editing", done: "edited" },
    shortcut: "e",
    icon: Icons.edit,
    unavailable: () => "The brief is being written again. Wait for it to finish.",
  },
  {
    id: "unmark",
    label: "Unmark reviewed",
    verb: { label: "Unmark", doing: "Unmarking", done: "unmarked" },
    icon: Icons.markReviewed,
    inMenu: true,
  },
];

const STATES: ReviewItemState[] = [
  ...Array<ReviewItemState>(9).fill("to_review"),
  "changed",
  "changed",
  "failed",
  "working",
  ...Array<ReviewItemState>(29).fill("decided"),
];

/** The review screen's parts (UX-017), outside the screen: progress, rows, the bar and the end. */
export function ReviewSection() {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const counts = countStates(STATES);
  const decide = (id: string) => {
    setPending(true);
    setTimeout(() => {
      setPending(false);
      notify.info(`"${id}" would run here. The gallery sends nothing.`, { title: "Example" });
    }, 600);
  };
  return (
    <GallerySection
      id="review"
      title="Review screen"
      description="The parts of /projects/:id/review/:kind (ui/review/). The screen joins them with an adapter per kind; these run on made-up items and send nothing."
    >
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="ReviewProgress">
          <Stack gap="sm">
            <ReviewProgress counts={counts} />
            <ReviewProgress counts={countStates(Array<ReviewItemState>(12).fill("decided"))} size="xs" />
          </Stack>
        </Specimen>
        <Specimen label="The focus while loading, empty and on error">
          <Stack gap="sm">
            <SkeletonMedia />
            <EmptyState size="sm" title="No graphics to review" description="The graphic briefs step makes them first." />
            <ErrorState title="Could not load the graphics" error={new ApiError("The server did not answer.", 503)} onRetry={() => undefined} />
          </Stack>
        </Specimen>
      </SimpleGrid>

      <Specimen label="FoldedRow: to review, changed, decided, being made, failed, highlighted" note="A row opens with a click; its status icon carries the detail.">
        <Paper withBorder radius="md">
          <FoldedRow status="to_review" label="Shot 2" detail="v1" text="The first chips held a few thousand numbers." onOpen={() => undefined} />
          <FoldedRow status="changed" statusDetail="The brief changed after it was reviewed" label="Shot 4" detail="v2·2" text="Each word becomes a list of numbers." onOpen={() => undefined} />
          <FoldedRow status="reviewed" label="Over the words" detail="v1" text="Seventy billion of them, all learned." onOpen={() => undefined} />
          <FoldedRow status="running" label="Shot 6" text="It guesses the next word, again and again." pending />
          <FoldedRow status="failed" label="Shot 7" text="Then it reads its own answer back." error="The render stopped: the code threw an error on frame 12." />
          <FoldedRow status="to_review" label="Shot 9" detail="v1" text="The scene the address points to is lit." highlighted onOpen={() => undefined} />
        </Paper>
      </Specimen>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="DecisionBar (click a decision: it waits, then a toast)" note="Main decision filled, keys shown, the paid one with its coin, a disabled one says why, the rare ones behind ⋯.">
          <DecisionBar
            item={PIECE}
            decisions={DECISIONS}
            onDecide={decide}
            pending={pending}
            onPrevious={() => undefined}
            onNext={() => undefined}
            hasPrevious={false}
            hasNext
          />
        </Specimen>
        <Specimen label="DecisionBar, disabled while a decision runs">
          <DecisionBar
            item={PIECE}
            decisions={DECISIONS}
            onDecide={() => undefined}
            pending
            onPrevious={() => undefined}
            onNext={() => undefined}
            hasPrevious
            hasNext
          />
        </Specimen>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="SortableList (UX-018): Alt+↑ / Alt+↓ on a row, or its arrows" note="The order of what is shown over a claim or a mark.">
          <SortableExample />
        </Specimen>
        <Specimen label="SortableList, disabled while a save runs">
          <SortableList
            items={["Reuters: the launch on stage", "Your file: the keynote"]}
            keyOf={(name) => name}
            label="Shown on video, in this order"
            onMove={() => undefined}
            render={(name) => <Text size="sm">{name}</Text>}
            disabled
            disabledReason="The footage is being imported. Wait for it to finish."
          />
        </Specimen>
      </SimpleGrid>

      <Specimen label="EndSummary">
        <Paper withBorder radius="md" p="md">
          <EndSummary
            title="graphic"
            noun={["graphic", "graphics"]}
            counts={counts}
            tally={new Map([["reviewed", 14], ["regenerated", 2]])}
            failed={1}
            finish={null}
            runContext={{ projectId: 0, queryClient }}
            filter="to_review"
            onShowAll={() => undefined}
            onReviewAgain={() => undefined}
            onExit={() => undefined}
          />
        </Paper>
      </Specimen>
    </GallerySection>
  );
}

/** A list that reorders in the gallery only. */
function SortableExample() {
  const [names, setNames] = useState(["e1 · Hugging Face model card", "e2 · The launch post", "e3 · The index page"]);
  return (
    <SortableList
      items={names}
      keyOf={(name) => name}
      label="Shown on video, in this order"
      onMove={(from, to) =>
        setNames((now) => {
          const next = [...now];
          [next[from], next[to]] = [next[to], next[from]];
          return next;
        })
      }
      render={(name) => <Text size="sm">{name}</Text>}
    />
  );
}
