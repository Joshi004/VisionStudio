import { useState } from "react";
import { ActionIcon, Button, Group, Menu, Stack, Text, Tooltip } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";

import { describeError } from "../../api/errors";
import { requestRunGraphicBrief, useGraphicBriefs } from "../../api/graphicBriefs";
import { isJobActive } from "../../api/polling";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";
import { EmptyState } from "../../ui/EmptyState";
import { ErrorState } from "../../ui/ErrorState";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { notify } from "../../ui/notify";
import { RegenerateDialog } from "../../ui/RegenerateDialog";
import { reviewPath } from "../../ui/review";
import { SkeletonRows } from "../../ui/Skeletons";
import { StatusBadge, statusLabel, toStatus } from "../../ui/status";
import { OffNotice, OutOfDateNotice, PanelHeader } from "../../ui/step";
import { stepHelp } from "../../help";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { GraphicList } from "../review/graphics/GraphicList";
import { graphicName, useGraphicItems, type GraphicItem } from "../review/graphics/graphicItems";
import { BriefDetails } from "./BriefDetails";
import { BriefEditing } from "./BriefEditorModal";
import { EDIT_BRIEF_HOVER, briefEditTarget, type BriefEditTarget } from "./briefDraft";

type GraphicBriefsPanelProps = {
  projectId: number;
};

/** Writing one brief is one paid model call. */
const ONE_CALL: Cost = { paidCalls: 1 };

/** The row's words after the graphic's words: the brief's version and how it stands. */
function briefDetail(item: GraphicItem): string {
  const shot = item.brief;
  if (shot === null) return "";
  if (isJobActive(shot.job)) return "Writing the brief";
  if (shot.brief === null) return shot.status === "failed" ? "The brief failed" : "No brief yet";
  const status = shot.status === "ready" ? "" : ` · ${statusLabel(toStatus(shot.status))}`;
  return `Brief v${shot.brief.version}${shot.brief.source === "manual" ? " · edited by you" : ""}${status}`;
}

/** Why the brief cannot be written or edited now, or null. */
function briefRefusal(item: GraphicItem): string | null {
  const shot = item.brief;
  if (shot === null) return "The brief is loading.";
  if (isJobActive(shot.job)) return "The brief is being written.";
  if (!shot.can_run) return shot.blocked_reason ?? "It cannot be written now.";
  return null;
}

/**
 * The graphic briefs step (UX-017): every graphic's brief as one line (the graphic's words, the
 * brief's version and state) grouped by scene, with the search and the filter. A row unfolds the
 * brief, readable; **Edit**, **Regenerate** and **Regenerate with a note…** are on each row, with
 * their pending state and errors on that row only. The brief also shows in the review's details.
 */
export function GraphicBriefsPanel({ projectId }: GraphicBriefsPanelProps) {
  const queryClient = useQueryClient();
  const briefsQuery = useGraphicBriefs(projectId);
  const { items } = useGraphicItems(projectId);
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = briefsQuery;
  const notWanted = data !== undefined && !data.wanted;
  const [openKeys, setOpenKeys] = useState<ReadonlySet<string>>(new Set());
  const [editing, setEditing] = useState<BriefEditTarget | null>(null);
  const [noting, setNoting] = useState<GraphicItem | null>(null);
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [errors, setErrors] = useState<ReadonlyMap<string, string>>(new Map());

  const toggle = (key: string) =>
    setOpenKeys((now) => {
      const next = new Set(now);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const run = async (item: GraphicItem, feedback?: string) => {
    setPending((now) => new Set(now).add(item.key));
    setErrors((now) => {
      const next = new Map(now);
      next.delete(item.key);
      return next;
    });
    try {
      await requestRunGraphicBrief(queryClient, projectId, item.ref, { feedback });
      notify.success(`Writing the brief of ${graphicName(item).toLowerCase()}`);
    } catch (cause) {
      setErrors((now) => new Map(now).set(item.key, describeError(cause)));
      notify.error({ title: "Could not start the graphic brief", message: describeError(cause) });
    } finally {
      setPending((now) => {
        const next = new Set(now);
        next.delete(item.key);
        return next;
      });
    }
  };

  const startRun = (item: GraphicItem) => {
    const has = item.brief?.brief !== null && item.brief?.brief !== undefined;
    confirmThen(
      {
        title: has ? "Regenerate the brief?" : "Generate the brief?",
        body: has
          ? "The model writes a new version of this brief from the graphic's words. The graphics of the earlier brief stay and can still be used."
          : "The model writes the brief of this graphic from its words.",
        cost: ONE_CALL,
        confirmLabel: has ? "Regenerate" : "Generate",
      },
      () => void run(item),
    );
  };

  const first = items[0];

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Graphic briefs"
        help={stepHelp("graphic_briefs")}
        updatedAt={dataUpdatedAt}
        blocked={notWanted ? null : (data?.blocked_reason ?? null)}
        secondary={
          first ? (
            <Button
              component={Link}
              to={reviewPath(projectId, "graphics", first.key)}
              variant="default"
              leftSection={<Icons.openReview size={ICON_SIZE.button} />}
            >
              Open review
            </Button>
          ) : undefined
        }
      />
      {notWanted && <OffNotice what="Graphics" plural settingsTo={`/projects/${projectId}/settings`} purpose="to brief them" />}
      {isLoading && <SkeletonRows count={8} withLeading />}
      {isError && (
        <ErrorState size="sm" title="Could not load the graphic briefs" error={error} onRetry={refetch} retrying={isRefetching} />
      )}
      {data?.wanted && data.scenes.length === 0 && (
        <EmptyState
          title="No graphic shots yet"
          description="Graphic shots appear when the shots of a scene are planned, and graphics you suggest over some words appear here too."
        />
      )}
      {items.length > 0 && (
        <GraphicList
          projectId={projectId}
          items={items}
          label="Filter the briefs"
          detail={briefDetail}
          onOpen={(item) => toggle(item.key)}
          openHint="Show or hide the brief"
          pendingOf={(item) => pending.has(item.key) || isJobActive(item.brief?.job)}
          errorOf={(item) => errors.get(item.key) ?? null}
          actions={(item) => {
            const refusal = briefRefusal(item);
            const hasBrief = item.brief?.brief != null;
            const target = item.brief ? briefEditTarget(item.ref.sceneId, item.brief, item.ref.overlay) : null;
            const busy = pending.has(item.key);
            return (
              <Group gap={4} wrap="nowrap">
                {hasBrief && (
                  <Tooltip label={refusal ?? EDIT_BRIEF_HOVER} multiline maw={320} openDelay={300}>
                    <span>
                      <Button
                        size="compact-xs"
                        variant="subtle"
                        leftSection={<Icons.edit size={ICON_SIZE.inline} />}
                        disabled={refusal !== null || busy || target === null}
                        onClick={() => target && setEditing(target)}
                      >
                        Edit
                      </Button>
                    </span>
                  </Tooltip>
                )}
                <Tooltip label={refusal ?? "Starts 1 paid model call"} openDelay={300}>
                  <span>
                    <Button
                      size="compact-xs"
                      variant="default"
                      disabled={refusal !== null || busy}
                      onClick={() => startRun(item)}
                      rightSection={<CostIcon cost={ONE_CALL} size={12} />}
                    >
                      {hasBrief ? "Regenerate" : "Generate"}
                    </Button>
                  </span>
                </Tooltip>
                {hasBrief && (
                  <Menu position="bottom-end" withinPortal>
                    <Menu.Target>
                      <ActionIcon variant="subtle" color="gray" size="sm" aria-label="More for this brief">
                        <Icons.moreActions size={ICON_SIZE.inline} />
                      </ActionIcon>
                    </Menu.Target>
                    <Menu.Dropdown>
                      <Menu.Item
                        leftSection={<Icons.regenerateWithNote size={ICON_SIZE.inline} />}
                        rightSection={<CostIcon cost={ONE_CALL} />}
                        disabled={refusal !== null || busy}
                        onClick={() => setNoting(item)}
                      >
                        Regenerate with a note…
                      </Menu.Item>
                    </Menu.Dropdown>
                  </Menu>
                )}
              </Group>
            );
          }}
          expanded={(item) => (openKeys.has(item.key) ? <BriefOpen item={item} /> : null)}
        />
      )}

      {editing !== null && <BriefEditing projectId={projectId} target={editing} onClose={() => setEditing(null)} />}

      <RegenerateDialog
        opened={noting !== null}
        title="Regenerate the graphic brief with a note"
        description="The model reads your note with the version you see now and writes the brief again. The step's fixed instructions and checks still apply, and the earlier versions stay."
        note="required"
        initialNote={noting?.brief?.brief?.feedback ?? ""}
        cost={ONE_CALL}
        onClose={() => setNoting(null)}
        onSubmit={(text = "") => {
          if (noting !== null) void run(noting, text);
          setNoting(null);
        }}
      />
    </Stack>
  );
}

/** A brief unfolded under its row: the words around, the note or description, problems, the brief. */
function BriefOpen({ item }: { item: GraphicItem }) {
  const shot = item.brief;
  if (shot === null) return null;
  return (
    <Stack gap="sm">
      <Text size="sm" c="dimmed" style={{ wordBreak: "break-word" }}>
        {shot.words_before ? `${shot.words_before} ` : ""}
        <Text span fw={600} c="var(--app-text)">
          {shot.spoken_text}
        </Text>
        {shot.words_after ? ` ${shot.words_after}` : ""}
      </Text>
      {item.overlay?.note ? (
        <Text size="xs" c="dimmed" style={{ wordBreak: "break-word" }}>
          Your note: {item.overlay.note}
        </Text>
      ) : (
        !item.ref.overlay && (
          <Text size="xs" c="dimmed">
            Planner&rsquo;s description: {shot.description}
          </Text>
        )
      )}
      {shot.job && shot.job.status !== "succeeded" && <JobStatusBadge job={shot.job} />}
      {!shot.can_run && !isJobActive(shot.job) && shot.blocked_reason !== null && (
        <Text size="xs" c="dimmed">
          {shot.blocked_reason}
        </Text>
      )}
      {shot.last_error && (
        <Text size="sm" c="red" style={{ wordBreak: "break-word" }}>
          {shot.last_error}
        </Text>
      )}
      {shot.status === "out_of_date" && (
        <OutOfDateNotice
          size="item"
          message="Something this brief was written from has changed."
          hint="Regenerate it to make a new one."
          reasons={shot.reasons}
        />
      )}
      {shot.brief ? (
        <BriefDetails brief={shot.brief} />
      ) : (
        <Group gap="xs">
          <StatusBadge status={toStatus(shot.status)} />
          <Text size="sm" c="dimmed">
            There is no brief yet.
          </Text>
        </Group>
      )}
    </Stack>
  );
}
