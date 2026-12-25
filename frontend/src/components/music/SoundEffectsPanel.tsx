import { Button, Stack, Tooltip } from "@mantine/core";
import { Link, useNavigate } from "react-router";

import { ErrorState } from "../../ui/ErrorState";
import { useRunSoundEffects } from "../../api/soundEffects";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon } from "../../ui/CostLine";
import { EmptyState } from "../../ui/EmptyState";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { PaidButton } from "../../ui/PaidButton";
import { isOpen, reviewPath } from "../../ui/review";
import { SkeletonRows } from "../../ui/Skeletons";
import { OffNotice, PanelHeader, type StepNote } from "../../ui/step";
import { stepHelp } from "../../help";
import { listenBulk } from "../review/music/listenAdapter";
import { listenState } from "../review/music/listenItems";
import { ListenList } from "../review/music/ListenList";
import { SOUNDS_API, useSoundItems } from "../review/sfx/sfxAdapter";

type SoundEffectsPanelProps = {
  projectId: number;
};

const BULK = listenBulk({ api: SOUNDS_API });
const ONE_SET = { paidCalls: 1, remoteJobs: 1, remoteUnit: "set of takes", remoteUnitPlural: "sets of takes" };

/**
 * The Sound effects step (EXM-006, UX-022): the project's own sound, played at every piece of
 * evidence (the graphics sound from the channel's sound kit since SND-007). The model writes a
 * prompt, several takes are recorded and checked, and the first that passes is used. The step
 * is a compact list like the music's; **Open review** opens the listening review, where the takes
 * play on one transport and are chosen, locked or rejected with a note. Generating starts only
 * from the buttons here or from a pipeline run. When the switch is off the step only says so.
 */
export function SoundEffectsPanel({ projectId }: SoundEffectsPanelProps) {
  const navigate = useNavigate();
  const { items, sounds } = useSoundItems(projectId);
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = sounds;
  const run = useRunSoundEffects(projectId);

  const switchedOff = data !== undefined && !data.sound_effects;
  const nothingNeeded = data !== undefined && data.sound_effects && !data.wanted;
  const blocked = data?.blocked_reason ?? null;
  const anyActive = items.some((item) => item.active);
  // What "Generate missing" makes: the sounds the server says need takes (not a new round of a made one).
  const toMake = (data?.wanted ? data.sounds : []).filter((sound) => sound.action !== null && !sound.active).length;
  const anyTakes = items.some((item) => item.takes.length > 0);
  const open = items.filter((item) => isOpen(listenState(item)));
  const first = open[0] ?? items.find((item) => item.takes.length > 0);

  const notes: StepNote[] =
    data && data.wanted && blocked === null
      ? [
          {
            text: `${data.takes_per_prompt} ${data.takes_per_prompt === 1 ? "take" : "takes"} of each sound, and up to ${data.max_retries} ${data.max_retries === 1 ? "retry" : "retries"} of a take that fails its check. Both can be changed in the settings.`,
            action: { label: "Settings", to: "/settings" },
          },
        ]
      : [];

  const generateButton = (
    <PaidButton
      variant={anyTakes ? "default" : "filled"}
      cost={{ paidCalls: toMake, remoteJobs: toMake, remoteUnit: "set of takes", remoteUnitPlural: "sets of takes" }}
      confirm={{
        title: `Generate ${toMake} sound ${toMake === 1 ? "effect" : "effects"}?`,
        body: "For each sound the model writes the prompt, then several takes are recorded and checked; the first that passes is used.",
        confirmLabel: "Generate",
      }}
      onConfirm={() => run.mutate({})}
      loading={run.isPending || anyActive}
      disabled={isLoading || isError || blocked !== null || toMake === 0}
    >
      {anyTakes ? `Generate missing (${toMake})` : "Generate all"}
    </PaidButton>
  );
  const reviewButton =
    anyTakes && first !== undefined ? (
      <Tooltip label="Listen to the takes on one transport and choose with the keys" openDelay={400}>
        <Button
          component={Link}
          to={reviewPath(projectId, "sounds", first.key)}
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
        title="Sound effects"
        help={stepHelp("sound_effects")}
        updatedAt={dataUpdatedAt}
        blocked={switchedOff || nothingNeeded ? null : blocked}
        notes={notes}
        primary={switchedOff || nothingNeeded ? undefined : (reviewButton ?? generateButton)}
        secondary={switchedOff || nothingNeeded || reviewButton === undefined || toMake === 0 ? undefined : generateButton}
      />
      {switchedOff && (
        <OffNotice what="Sound effects" plural settingsTo={`/projects/${projectId}/settings`} purpose="to make them" />
      )}
      {nothingNeeded && (
        <EmptyState
          title="Nothing to make"
          description="The project has no evidence, so it needs no sound of its own. Its graphics sound from the sound kit."
        />
      )}
      {isLoading && <SkeletonRows count={2} />}
      {isError && (
        <ErrorState size="sm" title="Could not load the sound effects" error={error} onRetry={refetch} retrying={isRefetching} />
      )}
      {items.length > 0 && (
        <ListenList
          projectId={projectId}
          items={items}
          noun={["sound", "sounds"]}
          label="Filter the sounds"
          bulk={BULK}
          onOpen={(item) => void navigate(reviewPath(projectId, "sounds", item.key))}
          actions={(item) =>
            item.action !== null && !item.active ? (
              <Button
                variant="subtle"
                color="gray"
                size="compact-xs"
                rightSection={<CostIcon cost={ONE_SET} size={12} />}
                loading={run.isPending}
                disabled={blocked !== null || item.blockedReason !== null}
                onClick={() =>
                  confirmThen(
                    {
                      title: "Generate takes for this sound?",
                      body: "The model writes the prompt, then several takes are recorded and checked. The earlier takes stay.",
                      cost: ONE_SET,
                      confirmLabel: "Generate",
                    },
                    () => run.mutate({ role: item.id as "evidence" | "graphic" }),
                  )
                }
              >
                {item.action === "retry" ? "Retry" : item.action === "generate" ? "Generate" : "Regenerate"}
              </Button>
            ) : null
          }
        />
      )}
    </Stack>
  );
}
