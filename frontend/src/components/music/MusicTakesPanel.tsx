import { useState } from "react";
import { Button, Group, Modal, Stack, Text, Tooltip } from "@mantine/core";
import { Link, useNavigate } from "react-router";

import { ErrorState } from "../../ui/ErrorState";
import { useRunMusicTakes } from "../../api/musicTakes";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon, CostLine } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { isOpen, reviewPath } from "../../ui/review";
import { SkeletonRows } from "../../ui/Skeletons";
import { OffNotice, PanelHeader, type StepNote } from "../../ui/step";
import { stepHelp } from "../../help";
import { listenBulk } from "../review/music/listenAdapter";
import { listenState, type ListenItem } from "../review/music/listenItems";
import { ListenList } from "../review/music/ListenList";
import { MUSIC_API, useMusicItems } from "../review/music/musicAdapter";

type MusicTakesPanelProps = {
  projectId: number;
};

const BULK = listenBulk({ api: MUSIC_API });

/** "Generate", "Retry" or "Regenerate", for one item's row. */
function makeLabel(item: ListenItem): string {
  if (item.action === "retry") return "Retry";
  if (item.action === "regenerate") return "Regenerate";
  return "Generate";
}

/**
 * The Music takes step (UX-022): every cue and hit of the music plan as one line (its state,
 * what it should sound like, the take in use with Play), with the "Needs a choice" filter,
 * selection and the bulk bar. **Open review** opens the listening review, where the takes of each
 * cue play on one transport and are chosen with the keys; a row opens it at that cue. Takes are
 * made only from the buttons here or from a pipeline run. When music is off the step says so.
 */
export function MusicTakesPanel({ projectId }: MusicTakesPanelProps) {
  const navigate = useNavigate();
  const { items, takes } = useMusicItems(projectId);
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = takes;
  const run = useRunMusicTakes(projectId);
  // What the "replace your pick" question is for: every item (no id) or one item. None when closed.
  const [confirming, setConfirming] = useState<{ itemId?: string } | null>(null);

  const musicOff = data !== undefined && !data.music_enabled;
  const blocked = data?.blocked_reason ?? null;
  const anyActive = items.some((item) => item.active);
  const toMake = items.filter((item) => item.action !== null && !item.active).length;
  const open = items.filter((item) => isOpen(listenState(item)));
  const first = open[0] ?? items.find((item) => item.takes.length > 0);
  const anyTakes = items.some((item) => item.takes.length > 0);

  const start = (itemId: string | undefined, confirmReplaceOwner: boolean) => run.mutate({ itemId, confirmReplaceOwner });
  const costOf = (itemId: string | undefined): Cost => ({
    remoteJobs: items.filter((item) => (itemId === undefined || item.id === itemId) && item.action !== null && !item.active).length,
    remoteUnit: "set of takes",
    remoteUnitPlural: "sets of takes",
  });
  const ask = (itemId: string | undefined) => {
    const targets = items.filter((item) => itemId === undefined || item.id === itemId);
    if (targets.some((item) => item.needsConfirmation)) {
      setConfirming({ itemId });
      return;
    }
    confirmThen(
      {
        title: itemId === undefined ? "Generate the music?" : "Generate takes for this cue?",
        body: "Each cue and hit is recorded once for every prompt wording, and every take is checked. A take that fails its check is regenerated, up to the limit in the settings.",
        cost: costOf(itemId),
        confirmLabel: "Generate",
      },
      () => start(itemId, false),
    );
  };

  const notes: StepNote[] =
    data && !musicOff && blocked === null
      ? [
          {
            text: `${data.wordings} ${data.wordings === 1 ? "wording" : "wordings"} for each cue, and up to ${data.max_retries} ${data.max_retries === 1 ? "retry" : "retries"} of a take that fails its check. Both can be changed in the settings.`,
            action: { label: "Settings", to: "/settings" },
          },
        ]
      : [];

  const generateButton = (
    <Button
      variant={anyTakes ? "default" : "filled"}
      onClick={() => ask(undefined)}
      rightSection={<CostIcon cost={{ remoteJobs: 1 }} />}
      loading={run.isPending || anyActive}
      disabled={isLoading || isError || blocked !== null || toMake === 0}
    >
      {anyTakes ? `Generate missing (${toMake})` : "Generate all"}
    </Button>
  );
  const reviewButton =
    anyTakes && first !== undefined ? (
      <Tooltip label="Listen to each cue's takes on one transport and choose with the keys" openDelay={400}>
        <Button
          component={Link}
          to={reviewPath(projectId, "music", first.key)}
          variant={open.length > 0 ? "filled" : "default"}
          leftSection={<Icons.openReview size={ICON_SIZE.button} />}
        >
          {open.length > 0 ? `Open review · ${open.length}` : "Open review"}
        </Button>
      </Tooltip>
    ) : undefined;

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Music takes"
        help={stepHelp("music_generation")}
        updatedAt={dataUpdatedAt}
        blocked={musicOff ? null : blocked}
        notes={notes}
        primary={musicOff ? undefined : (reviewButton ?? generateButton)}
        secondary={musicOff || reviewButton === undefined || toMake === 0 ? undefined : generateButton}
      />
      {musicOff && <OffNotice what="Music" settingsTo={`/projects/${projectId}/settings`} purpose="to make it" />}
      {isLoading && <SkeletonRows count={8} />}
      {isError && (
        <ErrorState size="sm" title="Could not load the music takes" error={error} onRetry={refetch} retrying={isRefetching} />
      )}
      {!musicOff && items.length > 0 && (
        <ListenList
          projectId={projectId}
          items={items}
          noun={["cue", "cues"]}
          label="Filter the cues"
          bulk={BULK}
          onOpen={(item) => void navigate(reviewPath(projectId, "music", item.key))}
          actions={(item) =>
            item.action !== null && !item.active ? (
              <Button
                variant="subtle"
                color="gray"
                size="compact-xs"
                onClick={() => ask(item.id)}
                rightSection={<CostIcon cost={{ remoteJobs: 1 }} size={12} />}
                loading={run.isPending && run.variables?.itemId === item.id}
                disabled={blocked !== null}
              >
                {makeLabel(item)}
              </Button>
            ) : null
          }
        />
      )}

      <Modal opened={confirming !== null} onClose={() => setConfirming(null)} title="Regenerate the music?" centered>
        <Stack gap="md">
          <Text size="sm">
            You picked a take of a cue that has changed since. Regenerating it records new takes, and a new take that
            passes its checks replaces your choice. The earlier takes stay in the Music lab.
          </Text>
          <CostLine cost={costOf(confirming?.itemId)} />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setConfirming(null)}>
              Cancel
            </Button>
            <Button
              data-autofocus
              onClick={() => {
                const itemId = confirming?.itemId;
                setConfirming(null);
                start(itemId, true);
              }}
            >
              Regenerate
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
