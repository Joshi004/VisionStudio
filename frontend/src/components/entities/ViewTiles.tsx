import { Group, Loader, Text, Tooltip } from "@mantine/core";

import type { EnvironmentView } from "../../api/environmentViews";
import { CostIcon } from "../../ui/CostLine";
import { IconAction } from "../../ui/IconAction";
import { Icons, ICON_SIZE } from "../../ui/icons";
import { ImageThumb } from "../../ui/media";
import { StatusIcon } from "../../ui/StatusBadge";
import { toStatus } from "../../ui/status";
import { viewCost } from "./environmentActions";
import classes from "./entities.module.css";
import { viewGallery } from "./pictures";

/** What a view being made is doing, in words. */
const STAGE_WORDS: Record<NonNullable<EnvironmentView["stage"]>, string> = {
  writing_prompt: "Writing the prompt",
  drawing: "Drawing",
  waiting: "Waiting for the left and right views",
};

const SIDE_WORDS: Record<EnvironmentView["side"], string> = {
  ahead: "ahead",
  left: "left",
  right: "right",
  behind: "behind",
};


type ViewTilesProps = {
  placeName: string;
  views: readonly EnvironmentView[];
  master?: { url: string } | null;
  /** Larger tiles (the card's Views tab). */
  wide?: boolean;
  onRemake?: (view: EnvironmentView) => void;
  remaking?: (viewId: number) => boolean;
};

/**
 * The views of a place as small pictures, whole on the stage (never cropped), each opening the
 * Lightbox, which steps through every view. Under each: its name, its status and Regenerate.
 */
export function ViewTiles({ placeName, views, master, wide = false, onRemake, remaking }: ViewTilesProps) {
  const gallery = viewGallery(placeName, views, master);
  return (
    <div className={classes.viewGrid} data-wide={wide || undefined}>
      {views.map((view) => {
        const status = toStatus(view.status);
        const index = view.image ? gallery.findIndex((item) => item.src === view.image?.url) : -1;
        return (
          <div key={view.id}>
            {view.image ? (
              <ImageThumb src={view.image.url} alt={`${placeName}, ${view.name}`} ratio="16:9" gallery={gallery} galleryIndex={Math.max(index, 0)} />
            ) : (
              <div className={classes.emptyPicture} data-shape="landscape" aria-hidden>
                {view.status === "in_progress" ? <Loader size="xs" /> : <Icons.environments size={ICON_SIZE.button} />}
              </div>
            )}
            <div className={classes.viewCaption}>
              <Tooltip
                multiline
                w={300}
                withArrow
                label={
                  <>
                    <div>
                      {view.name} · {SIDE_WORDS[view.side]}, {view.framing}
                      {view.reused ? " · reused" : ""}
                    </div>
                    {view.stage && <div>{STAGE_WORDS[view.stage]}</div>}
                    <div>{view.description}</div>
                    {view.scenes.length > 0 && <div>Used by: {view.scenes.join(", ")}</div>}
                    {view.error && <div>{view.error}</div>}
                    {view.reasons.map((reason) => (
                      <div key={reason}>{reason}</div>
                    ))}
                  </>
                }
              >
                <Group gap={4} wrap="nowrap" style={{ minWidth: 0 }}>
                  <StatusIcon status={view.reasons.length > 0 && status === "done" ? "out_of_date" : status} size={ICON_SIZE.inline} />
                  <span className={classes.viewName}>{view.name}</span>
                </Group>
              </Tooltip>
              {onRemake && view.status !== "in_progress" && (
                <IconAction
                  icon={view.status === "ready" ? Icons.regenerate : Icons.generate}
                  label={`${view.status === "ready" ? "Regenerate" : "Generate"} the view "${view.name}"`}
                  tooltip={
                    <Group gap={6} wrap="nowrap">
                      <span>{view.status === "ready" ? "Regenerate" : "Generate"} this view</span>
                      <CostIcon cost={viewCost(1)} size={12} />
                    </Group>
                  }
                  size="sm"
                  loading={remaking?.(view.id)}
                  onClick={() => onRemake(view)}
                />
              )}
            </div>
            {view.states.length > 0 && (
              <Text size="xs" c="dimmed" lineClamp={1}>
                Also in: {view.states.map((state) => state.name).join(", ")}
              </Text>
            )}
          </div>
        );
      })}
    </div>
  );
}
