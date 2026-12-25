import type { ReactNode } from "react";
import { Alert, Badge, Button, Group, Stack, Text, Tooltip } from "@mantine/core";

import { isJobActive } from "../../api/polling";
import { confirmDiscardChanges } from "../../ui/forms";
import { Icons, ICON_SIZE } from "../../ui/icons";
import { toStatus } from "../../ui/status";
import { TimeAgo } from "../../ui/TimeAgo";
import { CardSection } from "../entities/CardSection";
import { StartButton } from "../entities/parts";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { canStart, isMade, ONE_COST, type StageEntry, type StageRunner } from "./stageActions";

type StageSectionProps = {
  title: string;
  entry: StageEntry;
  runner: StageRunner;
  /** The stage has content that can be edited by hand. */
  editable: boolean;
  editing: boolean;
  onEdit: () => void;
  /** Closes the editor (asks first when it holds changes). */
  onClose: () => void;
  /** The project cannot make this stage yet: its reason is the step's, shown on the button. */
  projectBlocked?: string | null;
  children: ReactNode;
};

/**
 * One per-scene stage in the scene workspace (UX-026): its status and version, why it is out of
 * date or cannot run, its last failure, **Edit** and **Generate / Regenerate** (paid, asks), then
 * its content or its editor.
 */
export function StageSection({ title, entry, runner, editable, editing, onEdit, onClose, projectBlocked = null, children }: StageSectionProps) {
  const job = entry.job;
  const active = isJobActive(job);
  const made = isMade(runner.stage, entry);
  const blocked = projectBlocked ?? (active ? null : entry.blocked_reason);
  const startButton = (
    <StartButton
      cost={ONE_COST}
      loading={active || runner.starting(entry.id)}
      disabled={!canStart(entry) || editing}
      onClick={() => void runner.ask(entry)}
    >
      {made ? "Regenerate" : "Generate"}
    </StartButton>
  );

  return (
    <CardSection
      title={title}
      status={toStatus(entry.status)}
      actions={
        editing ? (
          <Button
            size="compact-sm"
            variant="default"
            onClick={() => {
              void confirmDiscardChanges().then((leave) => {
                if (leave) onClose();
              });
            }}
          >
            Close the editor
          </Button>
        ) : (
          <>
            {editable && (
              <Button
                size="compact-sm"
                variant="default"
                leftSection={<Icons.edit size={ICON_SIZE.inline} />}
                disabled={active}
                onClick={onEdit}
              >
                Edit
              </Button>
            )}
            {blocked !== null && !entry.can_run ? (
              <Tooltip label={blocked} multiline maw={280} withArrow>
                <span>{startButton}</span>
              </Tooltip>
            ) : (
              startButton
            )}
          </>
        )
      }
    >
      <Stack gap={6}>
        {(entry.version !== null || (job !== null && job.status !== "succeeded")) && (
          <Group gap="xs">
            {entry.version !== null && (
              <Badge variant="light" color="gray" style={{ textTransform: "none" }}>
                v{entry.version.version} · {entry.version.source === "manual" ? "written by you" : "by the model"}
              </Badge>
            )}
            {entry.version !== null && <TimeAgo time={entry.version.created_at} size="xs" />}
            {job !== null && job.status !== "succeeded" && <JobStatusBadge job={job} />}
          </Group>
        )}
        {blocked !== null && !entry.can_run && (
          <Text size="xs" c="dimmed">
            {blocked}
          </Text>
        )}
        {entry.reasons.map((reason, index) => (
          <Group key={`${index}:${reason}`} gap={6} wrap="nowrap" align="flex-start">
            <Icons.outOfDate size={ICON_SIZE.inline} style={{ flexShrink: 0, marginTop: 3 }} />
            <Text size="xs" c="dimmed">
              {reason}
            </Text>
          </Group>
        ))}
        {job?.status === "failed" && (
          <Alert color="red" variant="light" p="xs" title="The last try failed" icon={<Icons.failed size={ICON_SIZE.button} />}>
            {job.error ?? "The job failed."}
          </Alert>
        )}
        {children}
      </Stack>
    </CardSection>
  );
}
