import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Group,
  Paper,
  Select,
  Stack,
  Text,
  UnstyledButton,
} from "@mantine/core";

import {
  useCharacterRelations,
  useFindRelations,
  useSaveRelations,
  type RelationInput,
} from "../../api/characterRelations";
import { useCharacterLinks } from "../../api/characterLinks";
import { ErrorState } from "../../ui/ErrorState";
import { useEntityOpener } from "../entities/entityOpener";
import { EntityAvatar } from "../entities/parts";
import { RELATION_TEXT, SAME_FACE } from "../entities/relations";
import { useLinkedPicture } from "../entities/pictures";
import { isJobActive } from "../../api/polling";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { ArtifactViewer } from "./ArtifactViewer";
import { ReplaceManualModal } from "./ReplaceManualModal";
import { PaidButton } from "../../ui/PaidButton";
import type { Cost } from "../../ui/cost";
import { stepHelp } from "../../help";
import { SkeletonRows } from "../../ui/Skeletons";
import { OutOfDateNotice, PanelHeader } from "../../ui/step";

type CharacterRelationsPanelProps = {
  projectId: number;
};

type Kind = RelationInput["kind"];

const KIND_TEXT = RELATION_TEXT;

const KIND_OPTIONS = (Object.keys(KIND_TEXT) as Kind[]).map((kind) => ({
  value: kind,
  label: KIND_TEXT[kind],
}));

type Linked = { libraryId: number; pinnedVersion: number };

/** A character's small picture and name; in the project's workspace it opens the character's card. */
function CharacterChip({ id, name, link, opener }: { id: string; name: string; link: Linked | undefined; opener: ReturnType<typeof useEntityOpener> }) {
  const picture = useLinkedPicture("characters", link?.libraryId ?? null, link?.pinnedVersion ?? null, name);
  const content = (
    <Group gap={6} wrap="nowrap">
      <EntityAvatar src={picture?.src} alt={picture?.alt ?? name} />
      <Text size="sm" fw={500}>
        {name}
      </Text>
    </Group>
  );
  if (!opener.inWorkspace) {
    return content;
  }
  return (
    <UnstyledButton onClick={() => opener.open(id, "overview")} aria-label={`Open ${name}`}>
      {content}
    </UnstyledButton>
  );
}

/** A relation being edited: a field is null until the user picks it. */
type Draft = { character: string | null; kind: Kind | null; of: string | null };

/** Finding the relations is one model call. */
const FIND_COST: Cost = { paidCalls: 1 };

/**
 * The Character relations stage: one model call reads the story and the characters and lists
 * how they are related (the same person at another age, twins, parents, brothers and sisters).
 * The list can be edited by hand; an edit is saved as a new version. The definitions read the
 * relations, and the images stage uses them: the same person at another age is drawn from the
 * main version's picture, so both have one face, and a relative is drawn with the family's
 * skin tone, eyes and face shape.
 */
export function CharacterRelationsPanel({ projectId }: CharacterRelationsPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } =
    useCharacterRelations(projectId);
  const find = useFindRelations(projectId);
  const save = useSaveRelations(projectId);
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [confirming, setConfirming] = useState(false);

  const job = data?.job ?? null;
  const active = isJobActive(job);
  const characters = data?.characters ?? [];
  const nameOf = (id: string) => characters.find((item) => item.id === id)?.name ?? id;
  const links = useCharacterLinks(projectId);
  const linkOf = (id: string): Linked | undefined => {
    const link = links.data?.entries.find((entry) => entry.id === id)?.link;
    return link ? { libraryId: link.character_id, pinnedVersion: link.pinned_version } : undefined;
  };
  const opener = useEntityOpener("character");
  const options = characters.map((item) => ({ value: item.id, label: item.name }));
  const editing = drafts !== null;
  // Discard changes, rather than Cancel, once the drafts differ from the saved relations.
  const dirty =
    drafts !== null && JSON.stringify(drafts) !== JSON.stringify(data?.relations ?? []);

  const startEdit = () => {
    save.reset();
    setDrafts((data?.relations ?? []).map((item) => ({ ...item })));
  };

  const changeDraft = (index: number, change: Partial<Draft>) => {
    setDrafts((current) =>
      current === null
        ? current
        : current.map((draft, position) => (position === index ? { ...draft, ...change } : draft)),
    );
  };

  const complete: RelationInput[] = (drafts ?? []).flatMap((draft) =>
    draft.character !== null && draft.kind !== null && draft.of !== null
      ? [{ character: draft.character, kind: draft.kind, of: draft.of }]
      : [],
  );
  const allComplete = drafts !== null && complete.length === drafts.length;

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Character relations"
        help={stepHelp("relations")}
        updatedAt={dataUpdatedAt}
        blocked={data && !data.can_run && !active ? data.blocked_reason : null}
        primary={
          <PaidButton
            cost={FIND_COST}
            confirm={{
              title: data?.latest ? "Regenerate the relations?" : "Generate the relations?",
              body: "The model reads the characters and finds how they are related. Earlier versions stay.",
              confirmLabel: data?.latest ? "Regenerate" : "Generate",
            }}
            askInstead={data?.needs_confirmation ? () => setConfirming(true) : undefined}
            onConfirm={() => find.mutate({ confirmReplaceManual: false })}
            loading={find.isPending || active}
            disabled={isLoading || isError || editing || !(data?.can_run ?? false)}
          >
            {data?.latest ? "Regenerate" : "Generate"}
          </PaidButton>
        }
        secondary={
          <Button
            variant="default"
            onClick={startEdit}
            disabled={editing || isLoading || isError || characters.length < 2 || active}
          >
            Edit
          </Button>
        }
      />
      {isLoading && <SkeletonRows count={3} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the relations"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {job && job.status !== "succeeded" && <JobStatusBadge job={job} />}
      {job?.status === "failed" && (
        <Alert color="red" title="The last search failed">
          {job.error ?? "The job failed."}
        </Alert>
      )}
      {data && data.reasons.length > 0 && !editing && (
        <OutOfDateNotice
          message="Something the relations were found from has changed."
          hint="Regenerate the relations, or edit them."
          reasons={data.reasons}
        />
      )}

      {editing && drafts !== null && (
        <Paper withBorder p="md">
          <Stack gap="xs">
            {drafts.map((draft, index) => (
              <Group key={index} gap="xs" align="flex-end" wrap="nowrap">
                <Select
                  aria-label="Character"
                  placeholder="Character"
                  data={options}
                  value={draft.character}
                  onChange={(value) => changeDraft(index, { character: value })}
                  style={{ flex: 1 }}
                />
                <Select
                  aria-label="Relation"
                  placeholder="Relation"
                  data={KIND_OPTIONS}
                  value={draft.kind}
                  onChange={(value) => changeDraft(index, { kind: value as Kind | null })}
                  style={{ flex: 1 }}
                />
                <Select
                  aria-label="Of"
                  placeholder="Of"
                  data={options}
                  value={draft.of}
                  onChange={(value) => changeDraft(index, { of: value })}
                  style={{ flex: 1 }}
                />
                <Button
                  variant="default"
                  aria-label="Remove this relation"
                  onClick={() => setDrafts(drafts.filter((_, position) => position !== index))}
                >
                  Remove
                </Button>
              </Group>
            ))}
            {drafts.length === 0 && (
              <Text size="sm" c="dimmed">
                No relations. Add one, or save to say the characters are not related.
              </Text>
            )}
            <Group>
              <Button
                variant="default"
                onClick={() =>
                  setDrafts([...drafts, { character: null, kind: null, of: null }])
                }
              >
                Add a relation
              </Button>
              <Button
                loading={save.isPending}
                disabled={!allComplete}
                onClick={() => save.mutate(complete, { onSuccess: () => setDrafts(null) })}
              >
                Save
              </Button>
              <Button variant="default" onClick={() => setDrafts(null)} disabled={save.isPending}>
                {dirty ? "Discard changes" : "Cancel"}
              </Button>
            </Group>
          </Stack>
        </Paper>
      )}

      {data?.latest && !editing && (
        <ArtifactViewer
          title="Relations"
          version={data.latest.version}
          source={data.latest.source}
          jobId={data.latest.job_id}
          createdAt={data.latest.created_at}
        >
          <Stack gap="xs">
            {data.relations.length === 0 && (
              <Text size="sm" c="dimmed">
                The characters are not related in a way that changes how they look.
              </Text>
            )}
            {data.relations.map((item) => (
              <Group key={`${item.character}-${item.of}`} gap="xs">
                <CharacterChip id={item.character} name={nameOf(item.character)} link={linkOf(item.character)} opener={opener} />
                <Text size="sm" c="dimmed">
                  {KIND_TEXT[item.kind]}
                </Text>
                <CharacterChip id={item.of} name={nameOf(item.of)} link={linkOf(item.of)} opener={opener} />
                <Badge
                  variant="light"
                  style={{ textTransform: "none" }}
                  color={SAME_FACE.includes(item.kind) ? "grape" : "teal"}
                  title={
                    SAME_FACE.includes(item.kind)
                      ? "Drawn by editing the main version's picture, so both have the same face"
                      : "Drawn with a family likeness: the relative's skin tone, eyes and face shape"
                  }
                >
                  {SAME_FACE.includes(item.kind) ? "Same face" : "Family"}
                </Badge>
              </Group>
            ))}
            {data.dropped.map((item) => (
              <Text key={`${item.character}-${item.of}`} size="sm" c="dimmed">
                {item.character} {KIND_TEXT[item.kind]} {item.of} (a character that is no longer
                in the list; ignored)
              </Text>
            ))}
          </Stack>
        </ArtifactViewer>
      )}

      <ReplaceManualModal
        opened={confirming}
        title="Regenerate the relations?"
        what="The newest relations"
        confirmLabel="Regenerate"
        cost={FIND_COST}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          find.mutate({ confirmReplaceManual: true });
          setConfirming(false);
        }}
      />
    </Stack>
  );
}
