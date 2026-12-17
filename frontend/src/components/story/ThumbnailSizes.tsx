import { Group, Stack, Text } from "@mantine/core";

import type { Thumbnail } from "../../api/thumbnails";
import { EmptyState } from "../../ui/EmptyState";
import { Icons } from "../../ui/icons";
import { StatusBadge } from "../../ui/StatusBadge";
import { formatClock } from "../../format";
import classes from "./finish.module.css";

type ThumbnailSizesProps = {
  url: string;
  width: number | null;
  height: number | null;
  /** The video's title as it will be on YouTube (the draft's), or null when there is none yet. */
  title: string | null;
  /** The channel's name, when known. */
  channel?: string | null;
  /** The video's length, drawn in the corner as YouTube does. */
  durationS?: number | null;
};

type Size = { key: string; label: string; width: number; layout: "below" | "beside" | "alone" };

/** Wide thumbnails as YouTube's desktop pages show them (CSS pixels, 2026). */
const WIDE_SIZES: Size[] = [
  { key: "home", label: "Home and search", width: 320, layout: "below" },
  { key: "next", label: "Up next", width: 168, layout: "beside" },
  { key: "small", label: "Playlists and notifications", width: 120, layout: "alone" },
];

/** A vertical video's thumbnail on the Shorts shelf, and smaller. */
const TALL_SIZES: Size[] = [
  { key: "shelf", label: "Shorts shelf", width: 180, layout: "below" },
  { key: "small", label: "Small", width: 108, layout: "alone" },
];

/**
 * The thumbnail at the sizes YouTube shows it (UX-023), with the title and the time stamp in the
 * corner, so the headline can be judged where viewers meet it: is it readable small, does the
 * time stamp cover it?
 */
export function ThumbnailSizes({ url, width, height, title, channel = null, durationS = null }: ThumbnailSizesProps) {
  const portrait = width !== null && height !== null && height > width;
  const sizes = portrait ? TALL_SIZES : WIDE_SIZES;
  const shownTitle = title ?? "The video's title appears here once the draft is written";
  const stamp = durationS !== null && durationS > 0 ? formatClock(durationS) : null;

  const picture = (size: Size) => (
    <span className={classes.ytFrame} style={{ width: size.width }} data-portrait={portrait || undefined}>
      <img src={url} alt="" className={classes.ytPicture} loading="lazy" />
      {stamp !== null && !portrait && <span className={`${classes.ytStamp} ${classes.timeStamp}`}>{stamp}</span>}
    </span>
  );

  const figure = (size: Size) => (
    <figure key={size.key} className={classes.ytSize}>
      <figcaption className={classes.ytLabel}>
        {size.label} · {size.width} px
      </figcaption>
      {size.layout === "alone" ? (
        picture(size)
      ) : (
        <div className={size.layout === "below" ? classes.ytCardBelow : classes.ytCardBeside}>
          {picture(size)}
          <div className={classes.ytText} style={size.layout === "below" ? { width: size.width } : undefined}>
            <Text className={classes.ytTitle} data-size={size.key} data-empty={title === null || undefined}>
              {shownTitle}
            </Text>
            {channel && <Text className={classes.ytChannel}>{channel}</Text>}
          </div>
        </div>
      )}
    </figure>
  );

  // The largest on the left, the smaller ones in a column beside it.
  const [first, ...rest] = sizes;
  return (
    <div className={classes.ytSizes} role="group" aria-label="The thumbnail at YouTube's sizes">
      {figure(first)}
      <div className={classes.ytSmaller}>{rest.map(figure)}</div>
    </div>
  );
}

/**
 * The thumbnail in use, at the sizes YouTube shows it, with the video's title from the draft and
 * its length; or a line saying none is in use yet.
 */
export function InUseThumbnail({
  picture,
  label,
  title,
  durationS,
  channel,
}: {
  picture: Thumbnail | null;
  label: string;
  title: string | null;
  durationS: number | null;
  channel?: string | null;
}) {
  if (picture === null || !picture.has_picture || picture.url === null) {
    return (
      <EmptyState
        size="sm"
        icon={Icons.thumbnail}
        title="No thumbnail in use"
        description="Press Use this on a picture below, or bring your own."
      />
    );
  }
  return (
    <Stack gap="sm">
      <Group gap={8}>
        <StatusBadge status="in_use" />
        {picture.reasons.length > 0 && <StatusBadge status="out_of_date" detail={picture.reasons.join(" ")} />}
        <Text size="sm" fw={500}>
          {label}
        </Text>
        {picture.headline && (
          <Text size="sm" c="dimmed">
            “{picture.headline}”
          </Text>
        )}
        <Text size="xs" c="dimmed">
          {picture.width} × {picture.height}
        </Text>
      </Group>
      <ThumbnailSizes
        url={picture.url}
        width={picture.width}
        height={picture.height}
        title={title}
        durationS={durationS}
        channel={channel}
      />
    </Stack>
  );
}
