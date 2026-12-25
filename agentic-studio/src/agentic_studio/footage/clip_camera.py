"""Reads clips, steadies them and moves a frame around inside the picture; slow motion, and following a flat sign while the camera moves.

Used by:  picture/render_film.py and the other footage tools. Not run by itself: a shot() in edit.py says what it should do.
Reads:    the clips in CLIPS of film.py, found by any part of their name; SIZE of film.py; ROUGH=1 makes everything small (short side 720).
Writes:   work/move/ (measured camera movement, kept because it does not depend on the output size) and work/hdr.cube.
Limits:   clips must be wide (16:9). An upright film is cut out of wide clips. Frame rates count as 60 (above 45) or 30.
          iPhone HDR (HLG) is turned into normal colour by itself. Reading uses the Mac's own video decoder.
"""
import os
import subprocess
import sys
from functools import lru_cache

import cv2
import numpy as np

from agentic_studio.project.film_folder import CLIPS, WORK, setting

FPS = 30
W, H = setting("SIZE", (2560, 1440))
if os.environ.get("ROUGH"):
    W, H = (round(v * 720 / min(W, H) / 2) * 2 for v in (W, H))
SW, SH = 1920, 1080  # every clip is read at this size
cv2.setNumThreads(2)


@lru_cache(None)
def source(clip):
    return next(p for p in sorted(CLIPS.iterdir()) if clip in p.name and p.suffix.lower() in (".mp4", ".mov"))


@lru_cache(None)
def rate(clip):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=avg_frame_rate", "-of", "csv=p=0", str(source(clip))], capture_output=True, text=True).stdout.strip().strip(",")
    a, b = out.split("/")
    return 60 if int(a) / int(b) > 45 else 30


@lru_cache(None)
def colours(clip):
    """What turns the clip into normal colour. HDR from an iPhone (HLG) goes through the table of hdr_to_normal_colour.py."""
    kind = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=color_transfer", "-of", "csv=p=0", str(source(clip))], capture_output=True, text=True).stdout
    if "arib-std-b67" not in kind:
        return "scale={}:{}:in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24"
    cube = WORK / "hdr.cube"
    if not cube.exists():
        subprocess.run([sys.executable, "-m", "agentic_studio.footage.hdr_to_normal_colour", str(cube)], check=True)
    return "scale={}:{}:in_color_matrix=bt2020nc:in_range=tv:out_range=pc,format=gbrp10le,lut3d='" + str(cube) + "':interp=tetrahedral,format=rgb24"


def read(clip, first, count, small=False, part=1):
    """Frames of a clip from number `first` on (counted at the clip's own rate): small grey ones to measure movement, or full colour (part 2 = half the size)."""
    r = rate(clip)
    look = f"scale={SW // 2}:{SH // 2},format=gray" if small else colours(clip).format(SW // part, SH // part)
    pipe = subprocess.Popen(["ffmpeg", "-v", "fatal", "-nostdin", "-hwaccel", "videotoolbox", "-ss", f"{max(first, 0) / r:.4f}", "-i", str(source(clip)), "-an", "-vf", f"fps={r},{look}",
                             "-frames:v", str(count), "-f", "rawvideo", "-"], stdout=subprocess.PIPE)
    size, shape = (SW * SH // 4, (SH // 2, SW // 2)) if small else (SW * SH * 3 // part**2, (SH // part, SW // part, 3))
    try:
        while len(raw := pipe.stdout.read(size)) == size:
            yield np.frombuffer(raw, np.uint8).reshape(shape)
    finally:
        pipe.terminate()  # before closing, so ffmpeg does not complain about a reader that left early
        pipe.stdout.close()
        pipe.wait()


def movement(clip, first, count):
    """How the camera moved: shift, turn and size of every frame against the first. Kept on disk, because it does not depend on the output size."""
    store = WORK / f"move/{clip}_{first}_{count}.npy"
    if store.exists():
        return np.load(store)
    path, now, last = [np.zeros(4)], np.eye(3), None
    for grey in read(clip, first, count, small=True):
        if last is not None:
            p = cv2.goodFeaturesToTrack(last, 500, 0.01, 12)
            step = None
            if p is not None and len(p) > 12:
                q, ok, _ = cv2.calcOpticalFlowPyrLK(last, grey, p, None, winSize=(25, 25), maxLevel=4)
                ok = ok.ravel() == 1
                if ok.sum() > 8:
                    step, _ = cv2.estimateAffinePartial2D(q[ok] * 2, p[ok] * 2, ransacReprojThreshold=2.0)
            now = now @ (np.vstack([step, [0, 0, 1]]) if step is not None else np.eye(3))
            c = np.array([SW / 2, SH / 2, 1.0])
            moved = now @ c
            path.append([moved[0] - c[0], moved[1] - c[1], np.arctan2(now[1, 0], now[0, 0]), np.log(np.hypot(now[0, 0], now[1, 0]))])
        last = grey
    store.parent.mkdir(parents=True, exist_ok=True)
    np.save(store, np.array(path))
    return np.array(path)


def calm(path, sigma):
    if sigma <= 0:
        return path.copy()
    r = int(sigma * 3)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    pad = np.concatenate([2 * path[:1] - path[r:0:-1], path, 2 * path[-1:] - path[-2:-r - 2:-1]]) if len(path) > r + 1 else np.pad(path, ((r, r), (0, 0)), mode="edge")
    return np.stack([np.convolve(pad[:, i], k / k.sum(), "valid") for i in range(4)], 1)


def matrix(v):
    s, a = np.exp(v[3]), v[2]
    r = np.array([[s * np.cos(a), -s * np.sin(a)], [s * np.sin(a), s * np.cos(a)]])
    c = np.array([SW / 2, SH / 2])
    m = np.eye(3)
    m[:2, :2], m[:2, 2] = r, c + v[:2] - r @ c
    return m


def ease(p, kind):
    if kind == "in":
        return p**2.4
    if kind == "out":
        return 1 - (1 - p) ** 2.4
    return p * p * (3 - 2 * p) if kind == "both" else p


def along(keys, p, kind="both"):
    """Keyframes [when, x, y, zoom], when from 0 to 1, x and y from 0 to 1 in the clip, zoom 1 = the whole picture. Zoom changes evenly to the eye."""
    if p <= keys[0][0]:
        return np.array(keys[0][1:], float)
    for a, b in zip(keys, keys[1:]):
        if p <= b[0]:
            f = ease((p - a[0]) / max(b[0] - a[0], 1e-6), kind)
            return np.array([a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, np.exp(np.log(a[3]) + (np.log(b[3]) - np.log(a[3])) * f)])
    return np.array(keys[-1][1:], float)


def times(shot, n):
    """Which clip frame every film frame shows. Speed is a number or keyframes [when, speed]."""
    r, speed = rate(shot["clip"]), shot.get("speed", 1)
    s = np.interp(np.arange(n) / max(n - 1, 1), [k[0] for k in speed], [k[1] for k in speed]) if isinstance(speed, list) else np.full(n, float(speed))
    t = shot["in"] * r + np.concatenate([[0], np.cumsum(s)[:-1]]) * r / FPS
    if "hold" in shot:  # stops on one moment of the clip
        t = np.minimum(t, shot["hold"] * r)
    return t


def slow(shot, size=None):
    """Slow motion that asks for more pictures than the clip has: those in between are worked out from their neighbours."""
    speed = shot.get("speed", 1)
    least = min(k[1] for k in speed) if isinstance(speed, list) else speed
    return size is None and shot.get("flow", 0 < least * rate(shot["clip"]) / FPS < 0.9)


def plan(shot, n, size=None):
    """For each film frame: the clip frame, and the matrix from clip picture to screen."""
    W, H = size or (globals()["W"], globals()["H"])
    when = times(shot, n)
    r = rate(shot["clip"])
    smooth = slow(shot, size)
    spread = r // 30
    a, b = int(max(when.min() - 24 * spread, 0)), int(when.max() + 24 * spread)
    path = movement(shot["clip"], a, b - a + 1)
    b = min(b, a + len(path) - 1)
    keys = shot.get("cam", [[0, 0.5, 0.5, 1]])
    keys = [k if len(k) == 4 else [*k, 1.0] for k in keys]
    top, fit = shot.get("calm", 16), max(W / SW, H / SH)
    for sigma in [s for s in (top, 11, 7, 4, 2, 0) if s <= top]:
        soft = calm(path, sigma * spread)
        at = np.arange(len(soft))
        shaken = lambda t: np.array([np.interp(t - a, at, path[:, i]) for i in range(4)]) if smooth else path[min(max(int(round(t)) - a, 0), len(path) - 1)]
        turns = [np.linalg.inv(matrix(np.array([np.interp(t - a, at, soft[:, i]) for i in range(4)]))) @ matrix(shaken(t)) for t in when]
        cams, need = [], 1.0
        for k, turn in enumerate(turns):
            x, y, z = along(keys, k / max(n - 1, 1), shot.get("ease", "both"))
            z *= fit
            m = np.array([[z, 0, W / 2 - z * x * SW], [0, z, H / 2 - z * y * SH], [0, 0, 1.0]]) @ turn
            cams.append(m)
            c = np.linalg.inv(m) @ np.array([[0, W, W, 0], [0, 0, H, H], [1, 1, 1, 1.0]])
            over_x, over_y = max(-c[0].min(), c[0].max() - SW, 0), max(-c[1].min(), c[1].max() - SH, 0)
            wide, high = c[0].max() - c[0].min(), c[1].max() - c[1].min()
            slack_x, slack_y = max(SW - wide, 0), max(SH - high, 0)  # room that sliding the frame can still use
            need = max(need, wide / max(wide - 2 * max(over_x - slack_x, 0), 1), high / max(high - 2 * max(over_y - slack_y, 0), 1), wide / SW, high / SH)
        if need <= shot.get("most", 1.12):
            break
    out = []
    for m in cams:
        m = np.array([[need, 0, W / 2 * (1 - need)], [0, need, H / 2 * (1 - need)], [0, 0, 1.0]]) @ m
        for _ in range(4):  # never show anything beyond the edge of the clip
            c = np.linalg.inv(m) @ np.array([[0, W, W, 0], [0, 0, H, H], [1, 1, 1, 1.0]])
            dx = max(-c[0].min(), 0) - max(c[0].max() - SW, 0)
            dy = max(-c[1].min(), 0) - max(c[1].max() - SH, 0)
            if abs(dx) + abs(dy) < 0.05:
                break
            m = m @ np.array([[1, 0, -dx], [0, 1, -dy], [0, 0, 1.0]])
        out.append(m)
    return [min(max(float(t), a), b) if smooth else min(max(int(round(t)), a), b) for t in when], out, sigma, need


def crisp(pic, amount):
    return cv2.addWeighted(pic, 1 + amount, cv2.GaussianBlur(pic, (0, 0), 1.5 * min(W, H) / 1440), -amount, 0)


class Between:
    """Pictures in the middle of two neighbouring frames: both are pushed along the movement between them and then mixed."""

    def __init__(self):
        self.pair, self.dis = None, cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
        self.grid = np.stack(np.meshgrid(np.arange(SW), np.arange(SH)), -1).astype(np.float32)

    def __call__(self, a, b, f, name):
        if f < 0.03 or f > 0.97:
            return a if f < 0.5 else b
        if self.pair != name:
            ga, gb = (cv2.cvtColor(cv2.resize(p, (SW // 2, SH // 2), interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2GRAY) for p in (a, b))
            self.ab, self.ba = (cv2.resize(self.dis.calc(x, y, None), (SW, SH), interpolation=cv2.INTER_LINEAR) * 2 for x, y in ((ga, gb), (gb, ga)))
            self.pair = name
        to_a = self.grid - (1 - f) * f * self.ab + f * f * self.ba
        to_b = self.grid + (1 - f) ** 2 * self.ab - f * (1 - f) * self.ba
        pa, pb = (cv2.remap(p, m, None, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for p, m in ((a, to_a), (b, to_b)))
        return cv2.addWeighted(pa, 1 - f, pb, f, 0)


def follow(clip, ref, box, first, last):
    """Where a flat sign goes while the camera moves: for every clip frame the matrix from the sign in the picture `ref` to that frame."""
    store = WORK / f"move/sign_{clip}_{ref}_{first}_{last}.npy"
    if store.exists():
        return np.load(store)
    store.parent.mkdir(parents=True, exist_ok=True)
    sift, pairs = cv2.SIFT_create(3000), cv2.BFMatcher(cv2.NORM_L2)
    mask = np.zeros((SH, SW), np.uint8)
    mask[int(box[1] * SH): int(box[3] * SH), int(box[0] * SW): int(box[2] * SW)] = 255
    grey = lambda p: cv2.cvtColor(p, cv2.COLOR_RGB2GRAY)
    k0, d0 = sift.detectAndCompute(grey(next(read(clip, ref, 1))), mask)
    out = []
    for pic in read(clip, first, last - first + 1):
        k1, d1 = sift.detectAndCompute(grey(pic), None)
        good = [m for m, o in pairs.knnMatch(d0, d1, k=2) if m.distance < 0.72 * o.distance]
        h = None
        if len(good) > 12:
            h, ok = cv2.findHomography(np.float32([k0[m.queryIdx].pt for m in good]), np.float32([k1[m.trainIdx].pt for m in good]), cv2.RANSAC, 3.0)
            h = h if h is not None and ok.sum() > 12 else None
        out.append(h if h is not None else np.full((3, 3), np.nan))
    np.save(store, np.array(out))
    return np.array(out)


def live(shot, n, size=None):
    """The frames of one shot, steadied and framed. A tile asks for its own small size."""
    w, h = size or (W, H)
    want, cams, sigma, need = plan(shot, n, size)
    if slow(shot, size):
        first = int(min(want))
        frames, kept, middle = read(shot["clip"], first, int(max(want)) - first + 2), {}, Between()
        for t, m in zip(want, cams):
            i = int(t)
            while max(kept, default=first - 1) < i + 1:
                pic = next(frames, None)
                new = max(kept, default=first - 1) + 1
                kept[new] = pic if pic is not None else kept[new - 1]
            for old in [k for k in kept if k < i]:
                del kept[old]
            pic = middle(kept[i], kept[i + 1], t - i, i)
            done = cv2.warpAffine(pic, m[:2], (w, h), flags=cv2.INTER_CUBIC if m[0, 0] > 0.9 else cv2.INTER_AREA, borderMode=cv2.BORDER_REFLECT_101)
            yield crisp(done, shot.get("sharp", 0.5)) if shot.get("sharp", 0.5) else done, m
        frames.close()
        return
    part = 2 if cams[0][0, 0] < 0.55 else 1
    frames = read(shot["clip"], want[0], max(want) - want[0] + 1, part=part)
    source_frames = enumerate(frames, want[0])
    at, pic = next(source_frames)
    done, last = None, None
    for t, m in zip(want, cams):
        while at < t:
            try:
                at, pic = next(source_frames)
            except StopIteration:
                break
        key = (at, m.tobytes())
        if key != last:
            k = m[:2] @ np.diag([part, part, 1.0])
            done = cv2.warpAffine(pic, k, (w, h), flags=cv2.INTER_CUBIC if k[0, 0] > 0.9 else cv2.INTER_AREA, borderMode=cv2.BORDER_REFLECT_101)
            if shot.get("sharp", 0.5):
                done = crisp(done, shot.get("sharp", 0.5))
            last = key
        yield done, m
    frames.close()
