import { useEffect, useRef, useState, type ReactNode } from "react";

import type { ShotTake } from "../../../api/shotTakes";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { VideoPlayer, ratioOf, type VideoPlayerHandle } from "../../../ui/media";
import classes from "./takes.module.css";

type TakePlayerProps = {
  take: ShotTake;
  /** What the poster says it plays, for screen readers: "Shot 4, take 2". */
  label: string;
  /** Drawn over the picture's bottom edge while the poster shows (the tile's badges). */
  overlay?: ReactNode;
  /** Shown in the frame while the take has no clip. */
  emptyText?: string;
};

/**
 * One take that plays where it is, without being selected first (UX-019): its poster with a
 * play button, which becomes the app's player and starts. A page of fifty tiles loads fifty
 * posters and no video until one is played.
 */
export function TakePlayer({ take, label, overlay, emptyText = "No clip" }: TakePlayerProps) {
  const [playing, setPlaying] = useState(false);
  const handle = useRef<VideoPlayerHandle>(null);
  const ratio = ratioOf(take.width, take.height);
  const ratioStyle = { aspectRatio: take.width && take.height ? `${take.width} / ${take.height}` : "16 / 9" };

  useEffect(() => {
    if (playing) handle.current?.play();
  }, [playing]);
  // Another take shown in the same place starts from its poster again.
  const [shownId, setShownId] = useState(take.id);
  if (shownId !== take.id) {
    setShownId(take.id);
    setPlaying(false);
  }

  if (take.url === null) {
    return (
      <div className={classes.posterEmpty} style={ratioStyle}>
        {take.state === "generating" ? "Being made" : emptyText}
        {overlay && <div className={classes.posterOverlay}>{overlay}</div>}
      </div>
    );
  }
  if (playing) {
    return (
      <VideoPlayer
        key={take.id}
        handleRef={handle}
        src={take.url}
        poster={take.poster_url}
        ratio={ratio}
        duration={take.duration_s}
        compact
        label={label}
      />
    );
  }
  return (
    <button
      type="button"
      className={classes.poster}
      style={ratioStyle}
      onClick={() => setPlaying(true)}
      aria-label={`Play ${label}`}
      title={`Play ${label}`}
    >
      {take.poster_url && <img src={take.poster_url} alt="" loading="lazy" draggable={false} />}
      <span className={classes.playMark} aria-hidden>
        <Icons.play size={ICON_SIZE.button} />
      </span>
      {overlay && <span className={classes.posterOverlay}>{overlay}</span>}
    </button>
  );
}
