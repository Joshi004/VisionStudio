import { ActionIcon, Text, Tooltip } from "@mantine/core";

import type { StoryRender } from "../../api/storyRenders";
import { StatusBadge, toStatus } from "../../ui/status";
import { TimeAgo } from "../../ui/TimeAgo";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { Disclosure } from "../../ui/Disclosure";
import { reasonsDetail, renderFacts } from "./renderModel";
import classes from "./finish.module.css";

type RenderHistoryProps = {
  /** The earlier renders, newest first (the newest render of all is on the stage, not here). */
  renders: readonly StoryRender[];
  /** The earlier render now on the stage, or null when the stage shows the newest. */
  shownId: number | null;
  onShow: (id: number) => void;
};

/**
 * The earlier renders as a compact list (UX-023): a poster, the render's number and status, its
 * length and size, when it was made, and its download. Pressing the poster or the number puts it
 * on the stage above, so there is one player.
 */
export function RenderHistory({ renders, shownId, onShow }: RenderHistoryProps) {
  return (
    <Disclosure label="Earlier renders" count={renders.length} defaultOpened={renders.length <= 3}>
      <div className={classes.history}>
        {renders.map((render) => {
          const portrait = render.width !== null && render.height !== null && render.height > render.width;
          const shown = render.id === shownId;
          return (
            <div key={render.id} className={classes.historyRow} data-shown={shown || undefined}>
              <button
                type="button"
                className={classes.posterButton}
                onClick={() => onShow(render.id)}
                aria-label={`Watch render ${render.render_number}`}
                aria-pressed={shown}
              >
                {render.poster_url ? (
                  <img
                    src={render.poster_url}
                    alt=""
                    loading="lazy"
                    className={classes.poster}
                    data-portrait={portrait || undefined}
                  />
                ) : (
                  <span className={classes.posterEmpty}>
                    <Icons.render size={ICON_SIZE.button} />
                  </span>
                )}
              </button>
              <div className={classes.rowText}>
                <div className={classes.rowLine}>
                  <Text size="sm" fw={500}>
                    Render {render.render_number}
                  </Text>
                  <StatusBadge status={toStatus(render.status)} detail={reasonsDetail(render.reasons)} />
                  {shown && (
                    <Text size="xs" c="dimmed">
                      On the stage
                    </Text>
                  )}
                </div>
                <Text size="xs" c="dimmed" className={classes.factsText}>
                  {renderFacts(render)} · <TimeAgo time={render.created_at} size="xs" c="inherit" />
                </Text>
              </div>
              <Tooltip label={`Download render ${render.render_number}`}>
                <ActionIcon
                  component="a"
                  href={render.url}
                  download
                  variant="subtle"
                  aria-label={`Download render ${render.render_number}`}
                >
                  <Icons.download size={ICON_SIZE.button} />
                </ActionIcon>
              </Tooltip>
            </div>
          );
        })}
      </div>
    </Disclosure>
  );
}
