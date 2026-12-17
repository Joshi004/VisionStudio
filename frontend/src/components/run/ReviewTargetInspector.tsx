import { useState } from "react";
import { Button, SegmentedControl, Stack, Text, Textarea } from "@mantine/core";
import { Link, useParams } from "react-router";

import {
  useStoryPipelineState,
  type PipelineReview,
  type SceneReview,
  type StoryPipeline,
} from "../../api/storyPipeline";
import { EmptyState } from "../../ui/EmptyState";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { ImageThumb, VideoPlayer } from "../../ui/media";
import { NOTE_MAX_CHARS } from "../../ui/RegenerateDialog";
import { SkeletonRows } from "../../ui/Skeletons";
import { stepPath } from "../board/boardSteps";
import { answerKey, reviewChoicesKey, useReviewChoices } from "../story/reviewChoices";
import { parseReviewItem } from "./reviewItem";

type Found = {
  review: PipelineReview | SceneReview;
  sceneLabel: string | null;
  step: { key: string; label: string };
  target: PipelineReview["steps"][number]["targets"][number];
  runJobId: number;
};

/** The target an inspector item names, while the run still waits for it. */
function findTarget(data: StoryPipeline | undefined, id: string): Found | null {
  const parsed = parseReviewItem(id);
  if (data === undefined || parsed === null || data.run === null) {
    return null;
  }
  const scene = parsed.sceneId === null ? null : data.scene_reviews.find((item) => item.scene.id === parsed.sceneId);
  const review = parsed.sceneId === null ? data.review : scene;
  if (review == null) {
    return null;
  }
  const step = review.steps.find((item) => item.key === parsed.step);
  const target = step?.targets.find((item) => item.key === parsed.target);
  if (step === undefined || target === undefined) {
    return null;
  }
  const sceneLabel =
    scene != null ? `${scene.scene.index !== null ? `Scene ${scene.scene.index}: ` : ""}${scene.scene.title}` : null;
  return { review, sceneLabel, step: { key: step.key, label: step.label }, target, runJobId: data.run.job_id };
}

function useProjectId(): number {
  return Number(useParams().projectId);
}

/** The inspector's title for a review target: its name. */
export function ReviewTargetTitle({ id }: { id: string }) {
  const data = useStoryPipelineState(useProjectId()).data;
  const found = findTarget(data, id);
  return <>{found?.target.label ?? "Review item"}</>;
}

/**
 * A target of a review point in the inspector (UX-016): its picture or clip, its decision and note
 * (the same answers as the review screen, so nothing is lost by looking), and a link to the step
 * at its scene for the full detail.
 */
export function ReviewTargetBody({ id }: { id: string; tab: string }) {
  const projectId = useProjectId();
  const pipeline = useStoryPipelineState(projectId);
  const found = findTarget(pipeline.data, id);

  if (pipeline.isLoading) {
    return <SkeletonRows count={5} />;
  }
  if (found === null) {
    return (
      <EmptyState
        size="sm"
        title="Not waiting for review"
        description="The run is not waiting at this item's review point any more."
      />
    );
  }
  return <ReviewTargetDetail projectId={projectId} found={found} />;
}

function ReviewTargetDetail({ projectId, found }: { projectId: number; found: Found }) {
  const { review, target, step, sceneLabel } = found;
  const sceneId = "scene" in review ? review.scene.id : null;
  const key = answerKey(step.key, target.key);
  const { answers, setRejected, setNote } = useReviewChoices(reviewChoicesKey(projectId, found.runJobId, review.key, sceneId));
  const rejected = answers.rejected[key] === true;
  const saved = answers.notes[key] ?? "";
  const [draft, setDraft] = useState(saved);
  const stepLink = `${stepPath(projectId, step.key)}${target.scene_id ? `?scene=${encodeURIComponent(target.scene_id)}` : ""}`;

  return (
    <Stack gap="md">
      {target.video_url ? (
        <VideoPlayer src={target.video_url} poster={target.poster_url} ratio="16:9" label={target.label} compact />
      ) : target.picture_url ? (
        <ImageThumb src={target.picture_url} alt={target.label} title={target.label} maxHeight={280} />
      ) : (
        <Text size="sm" c="dimmed">
          {step.label} makes text. Open the step to read it.
        </Text>
      )}
      <Stack gap={2}>
        <Text size="sm" fw={600}>
          {step.label}
        </Text>
        <Text size="xs" c="dimmed">
          {sceneLabel === null ? review.label : `${sceneLabel} · ${review.label.toLowerCase()}`}
        </Text>
      </Stack>
      <SegmentedControl
        fullWidth
        value={rejected ? "reject" : "approve"}
        onChange={(value) => setRejected([key], value === "reject")}
        aria-label={`Decision on ${target.label}`}
        data={[
          { value: "approve", label: "Approve" },
          { value: "reject", label: "Reject" },
        ]}
      />
      {rejected && (
        <Textarea
          label="Note (optional)"
          description={
            step.key === "shot_plans"
              ? "What should be different. The shot plan is made again with it."
              : "What should be different. Kept with the run and shown at the next review."
          }
          autosize
          minRows={3}
          maxRows={8}
          maxLength={NOTE_MAX_CHARS}
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onBlur={() => setNote([key], draft)}
        />
      )}
      {target.note && (
        <Text size="xs" c="dimmed">
          Made again with your note: {target.note}
        </Text>
      )}
      <Button
        component={Link}
        to={stepLink}
        variant="default"
        leftSection={<Icons.open size={ICON_SIZE.button} />}
        style={{ alignSelf: "flex-start" }}
      >
        Open {step.label}
      </Button>
      <Text size="xs" c="dimmed">
        Your answers stay while you look around. Continue on the review sends them.
      </Text>
    </Stack>
  );
}
