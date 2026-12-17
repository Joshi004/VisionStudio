import {
  Alert,
  Badge,
  Button,
  FileButton,
  Group,
  Loader,
  Paper,
  SimpleGrid,
  Stack,
  Text,
} from "@mantine/core";
import { useRef } from "react";

import {
  lookIsBusy,
  useChooseMaster,
  useCharacterLooks,
  useRedoAngle,
  useSetCurrentLook,
  useStartLook,
  useStartLookFromPicture,
  type Angle,
  type CharacterLook,
  type LibraryCharacter,
  type LookCandidate,
} from "../../api/characterLab";
import { ErrorState } from "../../ui/ErrorState";
import { LAB_UPLOAD_MAX_MB, useLabUpload } from "../../api/imageLab";
import { ACCEPT } from "../imageLab/ReferenceTray";
import { PromptHoverCard } from "../story/PromptHoverCard";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { ANGLE_LABELS, ANGLES, referencePicture } from "./characterLabView";
import { tokens } from "../../ui/theme";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";
import { PaidButton } from "../../ui/PaidButton";

const PICTURE_STYLE = {
  width: "100%",
  aspectRatio: "2 / 3",
  objectFit: "contain",
  background: tokens.stage,
  borderRadius: 4,
  display: "block",
} as const;

const PLACEHOLDER_STYLE = {
  ...PICTURE_STYLE,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexDirection: "column",
  gap: 6,
} as const;

function CandidateTile({
  candidate,
  position,
  onChoose,
  choosing,
}: {
  candidate: LookCandidate;
  position: number;
  onChoose: () => void;
  choosing: boolean;
}) {
  const job = candidate.job;
  const failed = job !== null && (job.status === "failed" || job.status === "cancelled");
  return (
    <Stack gap={6}>
      {candidate.url !== null ? (
        <img src={candidate.url} alt={`Candidate ${position}`} loading="lazy" style={PICTURE_STYLE} />
      ) : (
        <div style={PLACEHOLDER_STYLE}>
          {job !== null && !failed ? <Loader size="sm" /> : null}
          {job !== null && <JobStatusBadge job={job} />}
        </div>
      )}
      {failed && job?.error && (
        <Text size="xs" c="red" lineClamp={3} title={job.error}>
          {job.error}
        </Text>
      )}
      <Button size="compact-sm" disabled={candidate.url === null} loading={choosing} onClick={onChoose}>
        Use this
      </Button>
    </Stack>
  );
}

/**
 * The five angle pictures of a look. Without `onRedo` there are no Regenerate buttons (the story
 * workspace shows the strip with its own).
 */
/** One new picture of one angle, on the remote server. */
const ANGLE_COST: Cost = { remoteJobs: 1, remoteUnit: "picture" };

/** A new look: one call for the prompts, four candidates now and four angles once one is chosen. */
const LOOK_COST: Cost = { paidCalls: 1, remoteJobs: 8, remoteUnit: "picture" };

const LOOK_BODY =
  "The model writes the prompts, the remote server makes four candidates, and four more pictures for the angles once you choose one. Earlier looks are kept.";

export function ReferenceStrip({
  look,
  onRedo,
  redoingAngle = null,
}: {
  look: CharacterLook;
  onRedo?: (angle: Angle) => void;
  /** The angle whose new picture is being started, if any. */
  redoingAngle?: Angle | null;
}) {
  const byAngle = new Map(look.references.map((reference) => [reference.angle, reference]));
  return (
    <SimpleGrid cols={{ base: 2, sm: 5 }} spacing="sm">
      {ANGLES.map((angle) => {
        const reference = byAngle.get(angle);
        const picture = reference ? referencePicture(reference) : null;
        const labImageId = reference?.lab_image_id ?? null;
        const image =
          picture !== null ? (
            <img src={picture} alt={`${ANGLE_LABELS[angle]} view`} loading="lazy" style={PICTURE_STYLE} />
          ) : null;
        return (
          <Stack key={angle} gap={6}>
            <Text size="sm" fw={500}>
              {ANGLE_LABELS[angle]}
            </Text>
            {image !== null ? (
              labImageId !== null ? (
                <PromptHoverCard imageId={labImageId} block>
                  {image}
                </PromptHoverCard>
              ) : (
                image
              )
            ) : (
              <div style={PLACEHOLDER_STYLE}>
                <Loader size="sm" />
                <Text size="xs" c="dimmed">
                  Making...
                </Text>
              </div>
            )}
            {angle === "front" ? (
              <Badge variant="light" color="gray">
                Master
              </Badge>
            ) : (
              onRedo !== undefined && (
                <Button
                  size="compact-xs"
                  variant="default"
                  loading={redoingAngle === angle}
                  onClick={() => onRedo(angle)}
                  rightSection={<CostIcon cost={ANGLE_COST} size={12} />}
                >
                  Regenerate
                </Button>
              )
            )}
          </Stack>
        );
      })}
    </SimpleGrid>
  );
}

function EarlierLookTile({
  look,
  onUse,
  using,
  disabled,
}: {
  look: CharacterLook;
  onUse: () => void;
  using: boolean;
  disabled: boolean;
}) {
  const front = look.references.find((reference) => reference.angle === "front");
  const picture = front ? referencePicture(front) : null;
  return (
    <Stack gap={6}>
      {picture !== null ? (
        <img src={picture} alt={`Look ${look.version}`} loading="lazy" style={PICTURE_STYLE} />
      ) : (
        <div style={PLACEHOLDER_STYLE} />
      )}
      <Text size="sm" fw={500}>
        Look {look.version}
      </Text>
      <Button size="compact-sm" variant="default" loading={using} disabled={disabled} onClick={onUse}>
        Use this
      </Button>
    </Stack>
  );
}

/**
 * The look step: a look is five pictures of the character on a white backdrop. "Generate looks"
 * makes four candidates to choose from; "Generate from my picture" makes the four from the
 * author's own picture instead. The one you choose is the master (the front view), and the other
 * four angles are made from it by themselves. Any angle can be made again. An earlier ready look
 * can be made the current one again; the character then has a new version.
 */
export function LookPicker({
  character,
  photoImageId = null,
}: {
  character: LibraryCharacter;
  /** A photo already in the Image lab (the one a new character was filled in from). */
  photoImageId?: number | null;
}) {
  const looks = useCharacterLooks(character.id);
  const start = useStartLook();
  const upload = useLabUpload();
  const startFromPicture = useStartLookFromPicture();
  const choose = useChooseMaster();
  const redo = useRedoAngle();
  const setCurrent = useSetCurrentLook();
  // Lets the same file be picked again after a failed upload.
  const resetFileButton = useRef<() => void>(null);

  const latest = looks.data?.[0] ?? null;
  const busy = latest !== null && lookIsBusy(latest);
  const pictureBusy = upload.isPending || startFromPicture.isPending;
  // The ready looks the character is not using now.
  const earlierLooks = (looks.data ?? []).filter(
    (look) => look.status === "ready" && look.id !== character.current_look?.id,
  );

  function chooseFile(file: File | null) {
    resetFileButton.current?.();
    if (file) {
      confirmThen(
        {
          title: "Generate looks from this picture?",
          body: `The four candidates keep the picture's face, hair and build. ${LOOK_BODY}`,
          cost: LOOK_COST,
          confirmLabel: "Generate",
        },
        () =>
          upload.mutate(file, {
            onSuccess: (image) =>
              startFromPicture.mutate({ characterId: character.id, imageId: image.id }),
          }),
      );
    }
  }

  return (
    <Stack gap="md">
      <Text size="sm" c="dimmed">
        A look is five pictures of the character on a white backdrop: front, three-quarter,
        profile, back and face. Every picture and clip made with this character starts from them.
      </Text>

      {looks.isLoading && <Loader size="sm" />}
      {looks.isError && (
        <ErrorState
          size="sm"
          title="Could not load the looks"
          error={looks.error}
          onRetry={looks.refetch}
          retrying={looks.isRefetching}
        />
      )}

      {latest !== null &&
        latest.status !== "ready" &&
        latest.id !== character.current_look?.id &&
        character.current_look && (
        <Text size="xs" c="dimmed">
          The character keeps using look {character.current_look.version} until this one is ready.
        </Text>
      )}

      {latest?.reference_url && (latest.status === "writing_prompt" || latest.status === "choosing") && (
        <Group gap="sm">
          <img
            src={latest.reference_url}
            alt="Your picture"
            style={{ ...PICTURE_STYLE, width: 64 }}
          />
          <Text size="xs" c="dimmed">
            Made from your picture.
          </Text>
        </Group>
      )}

      {latest?.status === "waiting" && (
        <Paper withBorder p="sm">
          <Group gap="sm">
            <Loader size="sm" />
            <Text size="sm">
              Waiting for the picture of another character in the story to be ready...
            </Text>
          </Group>
        </Paper>
      )}

      {latest?.status === "writing_prompt" && (
        <Paper withBorder p="sm">
          <Group gap="sm">
            <Loader size="sm" />
            <Text size="sm">Writing the master prompt...</Text>
            {latest.prompt_job !== null && <JobStatusBadge job={latest.prompt_job} />}
          </Group>
        </Paper>
      )}

      {latest?.status === "choosing" && (
        <Stack gap="sm">
          <Text size="sm" fw={500}>
            Use the one you like. It becomes the master.
          </Text>
          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
            {latest.candidates.map((candidate, index) => (
              <CandidateTile
                key={candidate.id}
                candidate={candidate}
                position={index + 1}
                choosing={choose.isPending && choose.variables?.candidateId === candidate.id}
                onChoose={() => choose.mutate({ lookId: latest.id, candidateId: candidate.id })}
              />
            ))}
          </SimpleGrid>
          <Text size="xs" c="dimmed">
            The pictures take a few minutes. This page updates by itself. If none is right, make
            new looks.
          </Text>
        </Stack>
      )}

      {(latest?.status === "making_angles" || latest?.status === "ready") && (
        <Stack gap="sm">
          <Text size="sm" fw={500}>
            {latest.status === "ready"
              ? `Look ${latest.version} is ready.`
              : "Making the other angles. This page updates by itself."}
          </Text>
          <ReferenceStrip
            look={latest}
            redoingAngle={redo.isPending ? (redo.variables?.angle ?? null) : null}
            onRedo={(angle) =>
              confirmThen(
                {
                  title: "Regenerate this angle?",
                  body: "The remote server makes a new picture for this angle.",
                  cost: ANGLE_COST,
                  confirmLabel: "Regenerate",
                },
                () => redo.mutate({ lookId: latest.id, angle }),
              )
            }
          />
        </Stack>
      )}

      {latest?.status === "failed" && (
        <Alert color="red" title="This look could not be made">
          {latest.error ?? "No reason was given."}
        </Alert>
      )}

      {earlierLooks.length > 0 && (
        <Stack gap="sm">
          <Text size="sm" fw={500}>
            Earlier looks
          </Text>
          <Text size="xs" c="dimmed">
            {character.current_look
              ? `The character uses look ${character.current_look.version}. `
              : ""}
            Use an earlier look to make new pictures and clips from it. This adds a new version of
            the character; nothing is lost.
          </Text>
          <SimpleGrid cols={{ base: 3, sm: 5 }} spacing="sm">
            {earlierLooks.map((look) => (
              <EarlierLookTile
                key={look.id}
                look={look}
                using={setCurrent.isPending && setCurrent.variables?.lookId === look.id}
                disabled={setCurrent.isPending}
                onUse={() => setCurrent.mutate({ characterId: character.id, lookId: look.id })}
              />
            ))}
          </SimpleGrid>
        </Stack>
      )}

      <Stack gap={4} align="flex-start">
        <Group gap="sm">
          <PaidButton
            cost={LOOK_COST}
            confirm={{
              title: latest === null ? "Generate looks?" : "Generate new looks?",
              body: LOOK_BODY,
              confirmLabel: "Generate",
            }}
            onConfirm={() => start.mutate(character.id)}
            loading={start.isPending}
            disabled={busy || pictureBusy}
          >
            {latest === null ? "Generate looks" : "Generate new looks"}
          </PaidButton>
          <FileButton resetRef={resetFileButton} onChange={chooseFile} accept={ACCEPT}>
            {(props) => (
              <Button
                {...props}
                variant="default"
                loading={pictureBusy}
                disabled={busy || start.isPending}
                rightSection={<CostIcon cost={LOOK_COST} />}
              >
                Generate from my picture
              </Button>
            )}
          </FileButton>
          {photoImageId !== null && (
            <PaidButton
              variant="default"
              cost={LOOK_COST}
              confirm={{
                title: "Generate looks from this photo?",
                body: `The four candidates keep the photo's face, hair and build. ${LOOK_BODY}`,
                confirmLabel: "Generate",
              }}
              onConfirm={() =>
                startFromPicture.mutate({ characterId: character.id, imageId: photoImageId })
              }
              loading={startFromPicture.isPending}
              disabled={busy || start.isPending || pictureBusy}
            >
              Use this photo for the look
            </PaidButton>
          )}
        </Group>
        <Text size="xs" c="dimmed">
          One call to the language model and four pictures of a few minutes each, then four more
          for the angles. Nothing starts until you press the button. Earlier looks are kept.
        </Text>
        <Text size="xs" c="dimmed">
          From your picture (PNG, JPEG or WebP, up to {LAB_UPLOAD_MAX_MB} MB): the four candidates
          keep its face, hair and build, and wear the outfit from the profile.
        </Text>
      </Stack>
    </Stack>
  );
}
