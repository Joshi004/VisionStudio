import { Button, Stack, Tooltip } from "@mantine/core";
import { Link, useNavigate } from "react-router";

import { ErrorState } from "../../ui/ErrorState";
import { EmptyState } from "../../ui/EmptyState";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { isOpen, reviewPath } from "../../ui/review";
import { SkeletonRows } from "../../ui/Skeletons";
import { OffNotice, PanelHeader } from "../../ui/step";
import { stepHelp } from "../../help";
import { GraphicList } from "../review/graphics/GraphicList";
import { graphicState, useGraphicItems, type GraphicItem } from "../review/graphics/graphicItems";

type GraphicsPanelProps = {
  projectId: number;
};

/** What the row says after the words: the try in use, or why there is none. */
function usedDetail(item: GraphicItem): string {
  const used = item.graphic.used;
  if (used === null) return item.graphic.status === "working" ? "Being made" : "Nothing in use";
  const label = item.tries.find((one) => one.inUse)?.label ?? `v${used.brief_version}·${used.attempt}`;
  const tries = item.tries.length > 1 ? ` of ${item.tries.length} tries` : "";
  return `${label}${tries}${used.because === "picked" ? " · your pick" : ""}`;
}

/**
 * The graphics step (UX-017): every graphic of the video as one line (its poster, name, words,
 * the try in use and its state), grouped by scene, with the search, the filter, selection and the
 * bulk bar. **Open review** opens the review screen, where each graphic is played with the voice
 * and decided with the keys; a row opens the review at that graphic.
 */
export function GraphicsPanel({ projectId }: GraphicsPanelProps) {
  const navigate = useNavigate();
  const { items, graphics } = useGraphicItems(projectId);
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = graphics;
  const notWanted = data !== undefined && !data.wanted;
  const open = items.filter((item) => isOpen(graphicState(item.graphic)));
  const first = open[0] ?? items[0];

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Graphics"
        help={stepHelp("graphics")}
        updatedAt={dataUpdatedAt}
        blocked={notWanted ? null : (data?.blocked_reason ?? null)}
        primary={
          items.length > 0 ? (
            <Tooltip label="Play each graphic with the voice and decide with the keys" openDelay={400}>
              <Button
                component={Link}
                to={reviewPath(projectId, "graphics", first?.key)}
                variant={open.length > 0 ? "filled" : "default"}
                leftSection={<Icons.openReview size={ICON_SIZE.button} />}
              >
                {open.length > 0 ? `Open review · ${open.length}` : "Open review"}
              </Button>
            </Tooltip>
          ) : undefined
        }
      />
      {notWanted && <OffNotice what="Graphics" plural settingsTo={`/projects/${projectId}/settings`} purpose="to make them" />}
      {isLoading && <SkeletonRows count={8} withLeading />}
      {isError && (
        <ErrorState size="sm" title="Could not load the graphics" error={error} onRetry={refetch} retrying={isRefetching} />
      )}
      {data?.wanted && items.length === 0 && (
        <EmptyState
          title="No graphic shots yet"
          description="Graphic shots appear when the shots of a scene are planned, and graphics you suggest over some words appear here too."
        />
      )}
      {items.length > 0 && (
        <GraphicList
          projectId={projectId}
          items={items}
          label="Filter the graphics"
          detail={usedDetail}
          onOpen={(item) => void navigate(reviewPath(projectId, "graphics", item.key))}
          openHint="Open it in the review"
          selectable
        />
      )}
    </Stack>
  );
}
