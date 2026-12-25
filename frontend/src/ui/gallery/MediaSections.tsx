import { Button, Group, SimpleGrid, Stack, Text } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";

import { EmptyState } from "../EmptyState";
import { SkeletonMedia } from "../Skeletons";
import {
  AudioPlayer,
  CaptionAreaOverlay,
  ComparePlayer,
  Filmstrip,
  ImageThumb,
  Lightbox,
  MediaStage,
  RangeTrimmer,
  Recorder,
  RecordingWindow,
  SafeAreaOverlay,
  VideoPlayer,
  claimPlayback,
  type FilmstripItem,
  type LightboxItem,
  type TimedWord,
  type TrimRange,
} from "../media";
import { GallerySection, Specimen } from "./GallerySection";

// Files that cannot be read, sent nowhere (no request fails on the network).
const BROKEN_VIDEO = "data:video/mp4;base64,AAAAAA==";
const BROKEN_PICTURE = "data:image/jpeg;base64,AAAAAA==";
const BROKEN_SOUND = "data:audio/wav;base64,AAAAAA==";

type SampleVideo = { url: string; poster: string | null; duration: number | null };
type Samples = { videos: SampleVideo[]; voice: string | null };

/** Every object in a JSON answer that has a video URL with a poster. */
function videosIn(value: unknown, found: SampleVideo[]) {
  if (Array.isArray(value)) {
    value.forEach((item) => videosIn(item, found));
  } else if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.url === "string" && typeof record.poster_url === "string") {
      found.push({ url: record.url, poster: record.poster_url, duration: typeof record.duration_s === "number" ? record.duration_s : null });
    }
    Object.values(record).forEach((item) => videosIn(item, found));
  }
}

/**
 * Real media for the gallery, read from the app (nothing is made): renders of the first projects
 * that have some, and a voice of the Voice lab. The gallery shows empty states when there is none.
 */
async function loadSamples(): Promise<Samples> {
  const videos: SampleVideo[] = [];
  const projects = (await (await fetch("/api/projects")).json()) as unknown;
  const ids = (Array.isArray(projects) ? projects : ((projects as { items?: unknown[] }).items ?? []))
    .map((project) => (project as { id?: number }).id)
    .filter((id): id is number => typeof id === "number")
    .slice(0, 15);
  for (const id of ids) {
    if (videos.length >= 3) {
      break;
    }
    const response = await fetch(`/api/projects/${id}/story-renders`);
    if (response.ok) {
      videosIn(await response.json(), videos);
    }
  }
  const voices = (await (await fetch("/api/lab/voices/runs?limit=5")).json()) as { url?: string | null }[];
  const voice = Array.isArray(voices) ? (voices.find((run) => typeof run.url === "string")?.url ?? null) : null;
  return { videos: videos.slice(0, 3), voice };
}

function useSamples() {
  return useQuery({ queryKey: ["dev-ui", "media-samples"], queryFn: loadSamples, staleTime: Infinity });
}

let toneUrl: string | null = null;

/**
 * A few seconds of sound made in the browser (a tone that swells and falls in words), as a WAV.
 * Made once for the tab.
 */
function useToneUrl(): string | null {
  const [url] = useState(() => {
    if (toneUrl !== null) {
      return toneUrl;
    }
    const rate = 16000;
    const seconds = 6;
    const samples = rate * seconds;
    const buffer = new ArrayBuffer(44 + samples * 2);
    const view = new DataView(buffer);
    const text = (offset: number, value: string) => [...value].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
    text(0, "RIFF");
    view.setUint32(4, 36 + samples * 2, true);
    text(8, "WAVEfmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, rate, true);
    view.setUint32(28, rate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    text(36, "data");
    view.setUint32(40, samples * 2, true);
    for (let index = 0; index < samples; index += 1) {
      const t = index / rate;
      const word = Math.max(0, Math.sin(Math.PI * ((t * 1.6) % 1)));
      const value = Math.sin(2 * Math.PI * (180 + 40 * Math.sin(t)) * t) * word * (0.35 + 0.3 * Math.sin(t * 0.9));
      view.setInt16(44 + index * 2, Math.round(value * 32767 * 0.8), true);
    }
    toneUrl = URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
    return toneUrl;
  });
  return url;
}

const TONE_WORDS: TimedWord[] = ["The", "night", "is", "quiet", "now,", "and", "I", "am", "ready", "to", "tell", "you"].map((text, index) => ({
  start: index * 0.5,
  end: index * 0.5 + 0.42,
  text,
}));

/** Pictures drawn in the browser in the theme's colours, for the Lightbox. */
function usePictures(): LightboxItem[] {
  return useMemo(() => {
    if (typeof document === "undefined") {
      return [];
    }
    const css = getComputedStyle(document.documentElement);
    const shades = ["--mantine-color-iris-4", "--mantine-color-teal-5", "--mantine-color-orange-5"];
    return shades.map((shade, index) => {
      const canvas = document.createElement("canvas");
      canvas.width = index === 1 ? 900 : 1600;
      canvas.height = index === 1 ? 1350 : 900;
      const drawing = canvas.getContext("2d");
      if (drawing !== null) {
        drawing.fillStyle = css.getPropertyValue("--app-stage-neutral").trim() || "gray";
        drawing.fillRect(0, 0, canvas.width, canvas.height);
        drawing.fillStyle = css.getPropertyValue(shade).trim() || "gray";
        drawing.fillRect(canvas.width * 0.1, canvas.height * 0.15, canvas.width * 0.8, canvas.height * 0.5);
        drawing.fillStyle = css.getPropertyValue("--app-on-stage").trim() || "white";
        drawing.font = `${Math.round(canvas.height / 12)}px sans-serif`;
        drawing.fillText(`Picture ${index + 1}`, canvas.width * 0.12, canvas.height * 0.82);
      }
      return {
        src: canvas.toDataURL("image/png"),
        alt: `Picture ${index + 1}`,
        title: `Picture ${index + 1} of the sample set`,
        caption: index === 0 ? "A highlight box marks the quote on a captured page." : undefined,
        rects: index === 0 ? [[0.12, 0.72, 0.42, 0.14]] : undefined,
      };
    });
  }, []);
}

/** A sound decoded and played with Web Audio, which joins the one-at-a-time rule through claimPlayback. */
function WebAudioSpecimen({ url }: { url: string }) {
  const [playing, setPlaying] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  return (
    <Button
      size="compact-sm"
      variant="default"
      onClick={async () => {
        if (playing) {
          stop.current?.();
          return;
        }
        const context = new AudioContext();
        const decoded = await context.decodeAudioData(await (await fetch(url)).arrayBuffer());
        const source = context.createBufferSource();
        source.buffer = decoded;
        source.connect(context.destination);
        const release = claimPlayback(() => stop.current?.());
        stop.current = () => {
          stop.current = null;
          release();
          source.onended = null;
          source.stop();
          void context.close();
          setPlaying(false);
        };
        source.onended = () => stop.current?.();
        source.start();
        setPlaying(true);
      }}
    >
      {playing ? "Stop the Web Audio preview" : "Play with Web Audio"}
    </Button>
  );
}

/** The media kit (§4.13, UX-008): stage, players, pictures, comparison, trimming, versions. */
export function MediaSection() {
  const samples = useSamples();
  const tone = useToneUrl();
  const pictures = usePictures();
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [range, setRange] = useState<TrimRange>({ start: 1.2, end: 3.6 });
  const [film, setFilm] = useState<string | null>("2");
  const video = samples.data?.videos[0] ?? null;
  const second = samples.data?.videos[1] ?? samples.data?.videos[0] ?? null;
  const frames: FilmstripItem[] = [
    { key: "1", label: "Take 1", thumb: video?.poster ?? null, status: "rejected" },
    { key: "2", label: "Take 2", thumb: second?.poster ?? null, status: "in_use" },
    { key: "3", label: "Take 3", thumb: null, status: "running" },
    { key: "4", label: "Take 4", thumb: null, status: "failed", detail: "The remote server lost the job." },
  ];

  return (
    <GallerySection
      id="media"
      title="Media kit"
      description="Every picture, video and sound sits on the dark stage in both themes. Only one thing plays at a time: start one player and the others pause."
    >
      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="lg">
        <Specimen label="MediaStage 16:9">
          <MediaStage ratio="16:9" />
        </Specimen>
        <Specimen label="9:16, at most 200 px high">
          <MediaStage ratio="9:16" maxHeight={200} />
        </Specimen>
        <Specimen label="Empty">
          <MediaStage ratio="16:9" emptyText="No video yet" />
        </Specimen>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="VideoPlayer" note="Poster from the backend; Space, ← →, M, F while focused">
          {samples.isLoading ? (
            <SkeletonMedia />
          ) : video !== null ? (
            <VideoPlayer
              src={video.url}
              poster={video.poster}
              duration={video.duration}
              label="Sample render"
              markers={[{ at: 2, label: "Scene 2" }, { at: 6, label: "Scene 3" }]}
            />
          ) : (
            <EmptyState size="sm" framed title="No render in the app to show" />
          )}
        </Specimen>
        <Specimen label="With overlays, a part used, compact">
          {video !== null ? (
            <VideoPlayer
              src={video.url}
              poster={video.poster}
              label="Sample with overlays"
              compact
              muted
              range={{ start: 1, end: 4 }}
              overlay={
                <>
                  <SafeAreaOverlay left={0.05} top={0.05} right={0.95} bottom={0.95} />
                  <CaptionAreaOverlay top={0.78} bottom={0.92} />
                </>
              }
            />
          ) : samples.isLoading ? (
            <SkeletonMedia />
          ) : (
            <EmptyState size="sm" framed title="No render in the app to show" />
          )}
        </Specimen>
        <Specimen label="No poster: the first frame stands in">
          {video !== null ? <VideoPlayer src={video.url} label="Without a poster" maxHeight={180} /> : <SkeletonMedia />}
        </Specimen>
        <Specimen label="A broken file">
          <VideoPlayer src={BROKEN_VIDEO} poster={BROKEN_PICTURE} label="Missing video" maxHeight={180} />
        </Specimen>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="AudioPlayer" note="Waveform worked out once per URL; click to seek">
          {tone !== null ? <AudioPlayer src={tone} label="Sample tone" words={TONE_WORDS} /> : <SkeletonMedia ratio={10} />}
        </Specimen>
        <Specimen label="Compact, in a row">
          {tone !== null ? <AudioPlayer src={tone} label="Sample tone, compact" variant="compact" /> : null}
        </Specimen>
        <Specimen label="A saved voice of the Voice lab">
          {samples.data?.voice ? (
            <AudioPlayer src={samples.data.voice} label="Saved voice" preload="metadata" />
          ) : (
            <Text size="sm" c="dimmed">
              No voice in the lab yet.
            </Text>
          )}
        </Specimen>
        <Specimen label="Plain progress bar, a button, a broken file">
          <Stack gap="xs">
            {tone !== null && <AudioPlayer src={tone} label="No waveform" waveform={false} variant="compact" />}
            <Group gap="sm">
              {tone !== null && <AudioPlayer src={tone} label="Sample tone" variant="button" buttonLabel="Play voice" />}
              {tone !== null && <WebAudioSpecimen url={tone} />}
            </Group>
            <AudioPlayer src={BROKEN_SOUND} label="Missing sound" variant="compact" preload="metadata" />
          </Stack>
        </Specimen>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 2, md: 4 }} spacing="lg">
        {pictures.map((picture, index) => (
          <Specimen key={picture.src} label={index === 0 ? "ImageThumb with a highlight" : index === 1 ? "2:3 in a 16:9 frame" : "Opens the Lightbox"}>
            <ImageThumb src={picture.src} alt={picture.alt ?? ""} ratio="16:9" rects={picture.rects} gallery={pictures} galleryIndex={index} />
          </Specimen>
        ))}
        <Specimen label="Own shape, no zoom">
          {pictures[1] !== undefined && <ImageThumb src={pictures[1].src} alt="Tall picture" maxHeight={150} zoom={false} />}
        </Specimen>
      </SimpleGrid>
      <Group>
        <Button size="compact-sm" variant="default" onClick={() => setLightbox(0)}>
          Open the Lightbox
        </Button>
        <Text size="xs" c="dimmed">
          Wheel, + and − zoom; drag pans; ← → step; 0 fits; Esc closes.
        </Text>
      </Group>
      <Lightbox items={pictures} index={lightbox} onIndexChange={setLightbox} onClose={() => setLightbox(null)} />

      <Specimen label="ComparePlayer" note="Two videos on one transport">
        {video !== null && second !== null ? (
          <ComparePlayer
            items={[
              { key: "a", label: "Version 1", src: video.url, poster: video.poster, action: <Button size="compact-xs" variant="light">Use this</Button> },
              { key: "b", label: "Version 2", src: second.url, poster: second.poster, action: <Button size="compact-xs" variant="light">Use this</Button> },
              { key: "c", label: "Version 3", src: null, emptyText: "Being made" },
            ]}
          />
        ) : samples.isLoading ? (
          <SkeletonMedia />
        ) : (
          <EmptyState size="sm" framed title="No render in the app to compare" />
        )}
      </Specimen>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="RangeTrimmer on a waveform" note=", and . nudge a frame, Shift half a second">
          {tone !== null && <RangeTrimmer duration={6} value={range} onChange={setRange} waveformUrl={tone} position={2.2} />}
        </Specimen>
        <Specimen label="On a frame strip, disabled">
          <RangeTrimmer
            duration={6}
            value={{ start: 0.8, end: 5 }}
            onChange={() => undefined}
            frames={pictures.map((picture) => picture.src)}
            disabled
          />
        </Specimen>
        <Specimen label="Snapping to word edges" note="the handles stop at the words; , and . move one word">
          <SnapTrimmerDemo />
        </Specimen>
      </SimpleGrid>

      <Specimen label="Filmstrip" note="1 to 9 pick a take; ← → move">
        <Filmstrip items={frames} value={film} onChange={setFilm} label="Takes" />
      </Specimen>

      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="lg">
        <Specimen label="Recorder" note="Countdown, level meter, Pause; the take is kept until sent (UX-021)">
          <Recorder onSend={() => undefined} sendLabel="Send (goes nowhere here)" />
        </Specimen>
        <Specimen label="Sending">
          <Recorder onSend={() => undefined} busy />
        </Specimen>
        <Specimen label="Disabled, with the reason">
          <Recorder onSend={() => undefined} disabledReason="Plan the speech for this scene first" />
        </Specimen>
      </SimpleGrid>
      <Specimen label="RecordingWindow" note="One floating window for every recording; Escape closes only when nothing is held">
        <RecordingWindowDemo />
      </Specimen>
    </GallerySection>
  );
}

// Six made-up words over six seconds, for the trimmer's `snap` (a sound bite's cut, UX-021).
const DEMO_WORDS = [0.2, 1.1, 1.9, 2.8, 3.9, 4.7].map((start, index) => ({ start, end: start + 0.7 + (index % 2) * 0.1 }));

function SnapTrimmerDemo() {
  const [range, setRange] = useState<TrimRange>({ start: DEMO_WORDS[1].start, end: DEMO_WORDS[3].end });
  return (
    <RangeTrimmer
      duration={6}
      value={range}
      onChange={setRange}
      snap={{ starts: DEMO_WORDS.map((word) => word.start), ends: DEMO_WORDS.map((word) => word.end) }}
      label="The cut"
    />
  );
}

function RecordingWindowDemo() {
  const [opened, setOpened] = useState<null | "plain" | "error">(null);
  return (
    <Group gap="xs">
      <Button variant="default" size="xs" onClick={() => setOpened("plain")}>
        Open the window
      </Button>
      <Button variant="default" size="xs" onClick={() => setOpened("error")}>
        Open it after a failed send
      </Button>
      <RecordingWindow
        opened={opened !== null}
        onClose={() => setOpened(null)}
        title="Record scene 1 (gallery)"
        hint="Read the lines below at your own pace."
        storageKey="gallery-recording-window"
        sending={false}
        error={opened === "error" ? new Error("The upload stopped half way. Your take is still here; send it again.") : null}
        onSend={() => setOpened(null)}
        onUpload={() => setOpened(null)}
      >
        <Stack gap={6}>
          <Text size="sm">This AI model lost almost 90% of its score. And nobody retrained it.</Text>
          <Text size="sm">In April, an independent referee tested the new open model and gave it 31.</Text>
        </Stack>
      </RecordingWindow>
    </Group>
  );
}
