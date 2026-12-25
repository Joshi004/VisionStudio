import { useMemo } from "react";
import { AbsoluteFill, Img, useCurrentFrame } from "remotion";

import { cameraAlong, cameraAt, cameraOf, clamp, Highlights, placeFor, sweepBands, useBlobUrl } from "../shared/camera";
import type { Box, Camera } from "../shared/camera";
import type { GraphicInput } from "../types";
import { readEvidence } from "./props";
import type { EvidenceResolved } from "./props";

// The evidence clip of EVD-008 (`Evidence_layer_implementation_phases.md` §4.7). It opens on the
// screenshot, zooms in to the quote, sweeps a highlight across the quote's lines in the accent
// colour, and holds. A badge names the source. The camera, the timeline and every box come from
// the backend (`evidence_clip_layout.py`), so this file only draws them.
//
// The pictures are placed at their size on the output frame (`left`, `top`, `width`, `height`),
// never scaled by a CSS transform, so that the browser draws them from their full resolution and
// the quote's text stays sharp. Every pixel depends only on the frame number.
//
// A follow-on clip (CNT-002) starts on the last picture of the clip before it instead: that clip's
// own context crop and screenshot (the partner) with its full highlight, at its end camera, over this
// clip's page. The browser rounds each picture's size to whole pixels, so only the lead's own crop in
// the lead's own box looks exactly like the lead's last frame. The camera travels over the page to
// this quote while that picture of the lead fades out, then the quote is swept as usual. The badge
// is already on screen, so it does not fade in.

const BADGE_BACKGROUND = "rgba(11, 15, 23, 0.95)";
const BADGE_TEXT = "#FFFFFF";
const BADGE_MUTED = "#C9D1DC";
const BADGE_FADE_FRAMES = 8;
// The line between the evidence panel and the callout panel of a split shot.
const PANEL_LINE_PX = 4;

// What a split clip shows at a frame: where its panel is on the frame, the camera (in the panel's
// shape), the badge in the panel's own pixels and the opacity of the line at the panel's edge.
type View = { rect: Box; camera: Camera; badge: Box; edge: number };

// A split clip is in its panel, except a clip whose evidence is also alone (TRN-004): that one is
// full screen in its `evidence_alone` layout, and every frame of a move between the two was worked
// out by the backend.
function viewAt(frame: number, resolved: EvidenceResolved, panel: NonNullable<EvidenceResolved["panel"]>, size: { width: number; height: number }): View {
  const { timeline, moving } = resolved;
  let layout = moving === null ? "split" : moving.first_layout;
  for (const move of moving === null ? [] : moving.moves) {
    if (frame < move.start_frame) break;
    const step = move.steps[frame - move.start_frame];
    if (step !== undefined) return { rect: step.rect, camera: cameraOf(step.camera), badge: step.badge_box, edge: step.edge };
    layout = move.to;
  }
  if (layout === "split" || moving === null) {
    return {
      rect: [panel.x, panel.y, panel.width, panel.height],
      camera: cameraAt(frame, resolved.start, resolved.end, timeline.zoom_start, timeline.zoom_end),
      badge: resolved.badge_box,
      edge: 1,
    };
  }
  return {
    rect: [0, 0, size.width, size.height],
    camera: cameraAt(frame, moving.full.start, moving.full.end, timeline.zoom_start, timeline.zoom_end),
    badge: moving.full.badge_box,
    edge: 0,
  };
}

export function Evidence(props: GraphicInput) {
  const { resolved, input } = useMemo(() => readEvidence(props), [props]);
  const imageUrl = useBlobUrl(input.image);
  const contextUrl = useBlobUrl(input.context);
  const partnerUrl = useBlobUrl(input.partner);
  const partnerContextUrl = useBlobUrl(input.partner_context);
  const frame = useCurrentFrame();
  // A split shot draws in its evidence panel: the camera has the panel's shape, so the picture's
  // size is worked out from the panel and not from the frame.
  const { panel } = resolved;
  const view =
    panel === null
      ? null
      : viewAt(frame, resolved, panel, { width: props.width, height: props.height });
  const width = view === null ? props.width : view.rect[2];
  const height = view === null ? props.height : view.rect[3];

  const { start, end, timeline, accent, follow } = resolved;
  const camera =
    view !== null
      ? view.camera
      : follow !== null
        ? cameraAlong(frame, follow.cameras, end)
        : cameraAt(frame, start, end, timeline.zoom_start, timeline.zoom_end);
  // A world box as a box of the output frame.
  const place = placeFor(camera, width);

  // The sweep crosses the lines one after another, each for a time in proportion to its width.
  const sweep = clamp(
    (frame - timeline.sweep_start) / (timeline.sweep_end - timeline.sweep_start),
    0,
    1,
  );
  const bands = sweepBands(resolved.rects, sweep);
  // The lead's picture in a follow-on clip is fully there on the first frame and gone after its fade.
  const partnerOpacity = follow === null ? 0 : clamp(1 - frame / follow.fade_frames, 0, 1);
  // Over two neighbouring pages the lead's page turns into the background in the second half of the
  // move, so the clip ends exactly as a plain clip of its piece does.
  const coverOpacity =
    follow === null || follow.page_cover === null || follow.page_frame === null
      ? 0
      : clamp((frame - follow.page_frame) / Math.max(1, follow.cameras.length - follow.page_frame), 0, 1);

  const [badgeX, badgeY, badgeW, badgeH] = view === null ? resolved.badge_box : view.badge;
  const { publisher, date } = resolved.badge;
  // Over two neighbouring pages (CNT-006) the badge names the lead's page until halfway through the move.
  const page =
    follow !== null && follow.lead_page !== null && follow.page_frame !== null && frame < follow.page_frame
      ? follow.lead_page
      : resolved.badge.page;
  const meta = [date, page === null ? null : `p. ${page}`].filter((part) => part !== null).join("  ·  ");

  // An evidence card is a rounded panel on a transparent canvas that fades in and out at its ends.
  const { card } = resolved;
  const fadeIn = card === null || card.fade_frames === 0 ? 1 : clamp(frame / card.fade_frames, 0, 1);
  const fadeOut =
    card === null || card.fade_frames === 0 ? 1 : clamp((props.frames - 1 - frame) / card.fade_frames, 0, 1);

  const content = (
    <>
      {contextUrl !== null && resolved.context_box !== null && (
        <Img src={contextUrl} style={place(resolved.context_box)} />
      )}
      {follow !== null && follow.page_cover !== null && coverOpacity > 0 && (
        <div style={{ ...place(follow.page_cover), background: resolved.background, opacity: coverOpacity }} />
      )}
      {imageUrl !== null && <Img src={imageUrl} style={place(resolved.image_box)} />}
      <Highlights bands={bands} place={place} accent={accent} height={height} />
      {follow !== null && partnerUrl !== null && partnerOpacity > 0 && (
        // One layer for the lead's picture, so its highlight still blends with its image while
        // they fade.
        <div style={{ position: "absolute", inset: 0, opacity: partnerOpacity }}>
          {follow.lead_backdrop !== null && (
            <div style={{ ...place(follow.lead_backdrop), background: resolved.background }} />
          )}
          {partnerContextUrl !== null && follow.partner_context_box !== null && (
            <Img src={partnerContextUrl} style={place(follow.partner_context_box)} />
          )}
          <Img src={partnerUrl} style={place(follow.partner_box)} />
          <Highlights bands={sweepBands(follow.partner_rects, 1)} place={place} accent={accent} height={height} />
        </div>
      )}
      <div
        style={{
          position: "absolute",
          left: badgeX,
          top: badgeY,
          maxWidth: badgeW,
          height: badgeH,
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          gap: badgeH * 0.3,
          padding: `0 ${badgeH * 0.4}px`,
          background: BADGE_BACKGROUND,
          borderLeft: `${Math.max(4, Math.round(badgeH * 0.08))}px solid ${accent}`,
          borderRadius: badgeH * 0.18,
          opacity: follow === null ? clamp(frame / BADGE_FADE_FRAMES, 0, 1) : 1,
        }}
      >
        <span
          style={{
            minWidth: 0,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            fontFamily: resolved.fonts.display,
            fontSize: badgeH * 0.4,
            color: BADGE_TEXT,
          }}
        >
          {publisher}
        </span>
        {meta !== "" && (
          <span
            style={{
              flexShrink: 0,
              whiteSpace: "pre",
              fontFamily: resolved.fonts.text,
              fontSize: badgeH * 0.32,
              color: BADGE_MUTED,
            }}
          >
            {meta}
          </span>
        )}
      </div>
    </>
  );

  return (
    <AbsoluteFill
      style={{
        background: resolved.background,
        overflow: "hidden",
        // A card: the rounded panel is the whole canvas, so the corners outside it stay transparent.
        ...(card === null
          ? {}
          : { borderRadius: card.radius, opacity: Math.min(fadeIn, fadeOut), isolation: "isolate" as const }),
      }}
    >
      {panel === null || view === null ? (
        content
      ) : (
        <>
          <div
            style={{
              position: "absolute",
              left: view.rect[0],
              top: view.rect[1],
              width: view.rect[2],
              height: view.rect[3],
              overflow: "hidden",
              background: resolved.background,
            }}
          >
            {content}
          </div>
          {view.edge > 0 && (
            <div
              style={{
                position: "absolute",
                background: accent,
                opacity: view.edge,
                ...(panel.edge === "top"
                  ? { left: view.rect[0], top: view.rect[1] - PANEL_LINE_PX / 2, width: view.rect[2], height: PANEL_LINE_PX }
                  : { left: view.rect[0] + view.rect[2] - PANEL_LINE_PX / 2, top: view.rect[1], width: PANEL_LINE_PX, height: view.rect[3] }),
              }}
            />
          )}
        </>
      )}
    </AbsoluteFill>
  );
}
