"""Draws the film from its edit.py: shots, moves between them, colour styles, cards and subtitles. The picture only, no sound.

When:     single pictures while the timeline is being written, the small version to judge rhythm, the full version at the end.
Run:      uv run python -m agentic_studio.picture.render_film still 12.5 40 ...           single pictures at these seconds
          uv run python -m agentic_studio.picture.render_film film [out.mp4] [from] [to]  the whole film, or only the shots between two seconds
          uv run python -m agentic_studio.picture.render_film patch <out.mp4> <seconds>   draws only the pieces around these seconds again,
                                                                                          and joins the whole film; run film first
          ROUGH=1 draws small and quickly, WORKERS=6 sets how many pieces are drawn at once (5), OUT=<folder> is where stills go (work/),
          FREE=1 draws a red frame into the stills of a Short: what is outside can be covered by YouTube.
Reads:    film.py, edit.py, the clips, work/vo/lines.json. Needs FILM.
Writes:   work/picture.mp4 unless told otherwise, work/still_<second>.jpg, and the pieces in work/parts/ (work/rough/ with ROUGH=1).
Note:     a rough and a full film both go to work/picture.mp4: give the rough one its own name.
          patch is only right when no shot became longer or shorter.
"""
import os
import subprocess
import sys
import time
from functools import lru_cache
from multiprocessing import get_context
from pathlib import Path

import cv2
import numpy as np

from agentic_studio.footage.clip_camera import FPS, H, W, along, crisp, follow, live, plan, rate, read, size
from agentic_studio.picture import cards_and_subtitles as look
from agentic_studio.picture import stick_on
from agentic_studio.picture import word_captions as lettering
from agentic_studio.picture.cards_and_subtitles import U, fade, put, spring
from agentic_studio.project.film_folder import WORK, plan as timeline

edit = timeline()
MID, LOW = W / U / 2, H / U  # the middle and the lower edge, in the units of cards_and_subtitles.py

ROUGH = bool(os.environ.get("ROUGH"))
PARTS = WORK / ("rough" if ROUGH else "parts")

# ---- colour --------------------------------------------------------------------------------------------------------------------


def table(gains, bend, lift=0.0, gamma=1.0):
    x = np.arange(256) / 255
    out = []
    for g in gains:
        y = np.clip(x * g, 0, 1) ** gamma
        y = y * (1 - bend) + y * y * (3 - 2 * y) * bend
        out.append(np.clip((lift + y * (1 - lift)) * 255 + 0.5, 0, 255))
    return np.stack(out, 1).astype(np.uint8)[:, None].reshape(256, 1, 3)


def saturate(s, tint=(1, 1, 1)):
    grey = np.array([0.2126, 0.7152, 0.0722])
    m = np.eye(3) * s + (1 - s) * np.tile(grey, (3, 1))
    return (m * np.array(tint)[:, None]).astype(np.float32)


BASE, HOME = table((0.99, 1.0, 1.025), 0.30), table((1.05, 1.04, 1.02), 0.34, gamma=0.98)
WEST = table((1.10, 0.97, 0.84), 0.60)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
EDGE = np.clip(((xx / W - 0.5) ** 2 * 1.9 + (yy / H - 0.5) ** 2 * 1.6), 0, 1)
VIGNETTE = (1 - 0.95 * EDGE ** 1.15)[..., None].astype(np.float32)
GRAIN = np.random.default_rng(5).normal(0, 1, (H + 256, W + 256)).astype(np.float32)
del yy, xx


def base(pic, rich=1.07, look_=None):
    return cv2.LUT(cv2.transform(pic, saturate(rich)), HOME if look_ == "home" else BASE)


def west(pic, k):
    f = cv2.LUT(cv2.transform(pic, saturate(0.58, (1.09, 0.965, 0.80))), WEST).astype(np.float32) * VIGNETTE
    a, b = (k * 97) % 256, (k * 61) % 256
    f += GRAIN[a: a + H, b: b + W, None] * 5.0
    return f


def grey(pic):
    g = cv2.LUT(cv2.cvtColor(pic, cv2.COLOR_RGB2GRAY), table((1, 1, 1), 0.35)[:, 0, 0])
    return cv2.cvtColor(g, cv2.COLOR_GRAY2RGB)


def only_colour(pic, want):
    """Everything turns grey except the largest thing of one colour (hue 0 to 360, yellow is 53), which glows a little."""
    small = cv2.resize(pic, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    hsv = cv2.cvtColor(small, cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    hue = hsv[..., 0] / 255 * 360
    m = np.clip(1 - np.abs((hue - want + 180) % 360 - 180) / 13, 0, 1) ** 0.5 * np.clip((hsv[..., 1] - 45) / 40, 0, 1) * np.clip((hsv[..., 2] - 80) / 60, 0, 1)
    m = (m > 0.4).astype(np.uint8)
    m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)), cv2.MORPH_CLOSE, np.ones((13, 13), np.uint8))
    n, lab, stat, _ = cv2.connectedComponentsWithStats(m)
    if n > 1:
        m = (lab == 1 + np.argmax(stat[1:, 4])).astype(np.uint8)
    m = cv2.GaussianBlur(cv2.dilate(m, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.6 * U + 0.4)
    m = cv2.resize(m, (W, H), interpolation=cv2.INTER_LINEAR)[..., None]
    glow = cv2.resize(cv2.GaussianBlur(small.astype(np.float32) * cv2.resize(m, (W // 4, H // 4))[..., None], (0, 0), 26 * U), (W, H), interpolation=cv2.INTER_LINEAR)
    return grey(pic).astype(np.float32) * (1 - m) * 0.74 + cv2.transform(pic, saturate(1.08)).astype(np.float32) * m + glow * 0.26


def dream(f):
    """Soft, warm and bright, like a memory."""
    small = cv2.resize(f, (W // 8, H // 8), interpolation=cv2.INTER_AREA).astype(np.float32)
    glow = cv2.resize(cv2.GaussianBlur(small, (0, 0), 9 * U + 0.5), (W, H), interpolation=cv2.INTER_LINEAR)
    x = f.astype(np.float32) * 0.80 + 22
    x = 255 - (255 - x) * (255 - glow * 0.52) / 255
    x = x * np.array([1.05, 0.985, 0.955], np.float32)
    white = np.clip((EDGE - 0.10) * 1.75, 0, 0.93)[..., None]
    return x * (1 - white) + np.array([255, 246, 238], np.float32) * white


# ---- moves between shots ----------------------------------------------------------------------------------------------------------


def whip(f, p, way):
    """p 0 to 1: how far the camera has already been thrown to the side."""
    n = max(int(p * p * 0.20 * W), 1)
    f = cv2.warpAffine(f, np.float32([[1, 0, way * p * p * 0.30 * W], [0, 1, 0]]), (W, H), borderMode=cv2.BORDER_REFLECT_101)
    return cv2.blur(f, (n | 1, 1), borderType=cv2.BORDER_REFLECT_101)


def push(f, p):
    s = 1 + 0.55 * p * p
    out = np.zeros_like(f, np.float32)
    for i in range(6):
        z = s * (1 + 0.035 * p * i)
        out += cv2.warpAffine(f, np.float32([[z, 0, W / 2 * (1 - z)], [0, z, H / 2 * (1 - z)]]), (W, H)) / 6
    return out


def kick(f, amount):
    z = 1 + amount
    return cv2.warpAffine(f, np.float32([[z, 0, W / 2 * (1 - z)], [0, z, H / 2 * (1 - z)]]), (W, H), flags=cv2.INTER_LINEAR)


def keyed(keys, t):
    if not isinstance(keys, (list, tuple)):
        return float(keys)
    return float(np.interp(t, [k[0] for k in keys], [k[1] for k in keys]))


# ---- pictures for the shots -------------------------------------------------------------------------------------------------------


def highlight(f, m, rows, t):
    """A yellow marker drawn over lines of a real sign, one after the other. Every row: when, left end, right end (pixels of the clip) and half its height."""
    lay = np.zeros((H, W), np.uint8)
    for on, (xa, ya), (xb, yb), half in rows:
        p = np.clip((t - on) / 0.26, 0, 1)
        if p > 0:
            x, y = xa + (xb - xa) * p, ya + (yb - ya) * p
            q = m @ np.array([[xa, ya - half, 1], [x, y - half - 3, 1], [x + 7, y + half - 4, 1], [xa - 5, ya + half, 1.0]]).T
            cv2.fillPoly(lay, [np.round((q[:2] / q[2]).T * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    a = lay[..., None].astype(np.float32) / 255 * 0.88
    return f.astype(np.float32) * (1 - a + a * np.array([1.0, 0.90, 0.22], np.float32))


def clip_frames(s, n):
    pen = s.get("marker")
    if pen:
        when = [int(round(v)) for v in plan(s, n)[0]]
        r = rate(s["clip"])
        where = follow(s["clip"], int(pen["ref"] * r), pen["box"], min(when), max(when))
    specs = s.get("stick", [])
    stuck = [stick_on.Stuck(s, spec, plan(s, n)[0]) for spec in ([specs] if isinstance(specs, dict) else specs)]
    for k, (pic, m) in enumerate(live(s, n)):
        f = base(pic, s.get("rich", 1.07), s.get("look"))
        for one_ in stuck:
            f = one_(f, m, k, (s["first"] + k) / FPS)
        if pen:
            f = highlight(f, m @ where[when[k] - min(when)], pen["rows"], (s["first"] + k) / FPS)
        yield k, f


@lru_cache(4)
def one(clip, second, part=1):
    pic = next(read(clip, int(round(second * rate(clip))), 1, part=part))
    return pic.copy()


def strip_frames(s, n):
    """Narrow windows next to each other, one after the other. The last one opens up to the whole screen."""
    m = len(s["strips"])
    w = W // m
    gens = [live({"clip": c, "in": at, "cam": [[0, x, 0.5, 1.02], [1, x, 0.5, 1.12]], "speed": 0.10, "calm": 20}, n, (w, H)) for c, at, x in s["strips"][:-1]]
    clip, at, x = s["strips"][-1]
    p = np.clip((s["open"] - s["a"]) / (s["b"] - s["a"]), 0, 1)
    blue = live({"clip": clip, "in": at, "cam": [[0, 0.5, 0.5, 1.0]], "speed": [[0, 0.0], [p, 0.0], [p + 0.001, 0.78], [1, 0.78]], "calm": 0}, n)
    c0, at0, cam0 = s["under"]
    under = live({"clip": c0, "in": at0, "cam": cam0, "speed": 0.8}, n)
    f = np.zeros((H, W, 3), np.uint8)
    for k in range(n):
        t = (s["first"] + k) / FPS
        f[:] = base(next(under)[0], 1.12)
        for i, g_ in enumerate(gens):
            pic, _ = next(g_)
            y = int((1 - spring(t - s["a"] - i * s["step"] + 1 / FPS, 14, 0.8)) * H) * (1 if i % 2 else -1)
            a, b = max(y, 0), min(H + y, H)
            if b > a:
                f[a:b, i * w: (i + 1) * w - int(6 * U)] = base(pic, 1.2)[a - y: b - y, : w - int(6 * U)]
        pic, _ = next(blue)
        y = int((1 - spring(t - s["a"] - (m - 1) * s["step"] + 1 / FPS, 14, 0.8)) * H)
        q = np.clip((t - s["open"]) / 0.42, 0, 1)
        q = q * q * (3 - 2 * q)
        x0, dx = int((m - 1) * w * (1 - q)), int(((m - 1) * w + w / 2 - x * W) * (1 - q))
        a, b = max(y, 0), min(H + y, H)
        if b > a:
            f[a:b, x0:] = base(pic, 1.07 + 0.13 * (1 - q))[a - y: b - y, x0 - dx: W - dx] if W - dx - (x0 - dx) == W - x0 else 0
        yield k, f


@lru_cache(2)
def picture(path):
    pic = cv2.cvtColor(cv2.imread(str(WORK.parent / path)), cv2.COLOR_BGR2RGB)
    return base(pic, 1.0)


def ring(f, m, spec, t, ph, pw):
    """A red marker line drawn by hand round a sign."""
    on, off, x, y, rx, ry = spec
    p = np.clip((t - on) / 0.32, 0, 1)
    if p <= 0 or t > off + 0.05:
        return f
    a = np.linspace(-2.2, -2.2 + 2 * np.pi * 1.12 * p, max(int(120 * p), 2))
    wob = 1 + 0.045 * np.sin(a * 1.7 + 0.6) + 0.03 * np.linspace(0, 1, len(a))
    pts = np.stack([(x + rx * wob * np.cos(a)) * pw, (y + ry * wob * np.sin(a)) * ph, np.ones(len(a))])
    scr = (m @ pts).T
    lay = np.zeros((H, W), np.uint8)
    cv2.polylines(lay, [np.round(scr * 16).astype(np.int32)], False, 255, max(int(13 * U), 2), cv2.LINE_AA, 4)
    al = lay[..., None].astype(np.float32) / 255 * 0.92
    return f * (1 - al) + np.array(look.RED, np.float32) * al


def picture_frames(s, n):
    """A move over a large still. file: its path in the film folder, path: [film second, x, y, zoom], rings: red circles [on, off, x, y, width, height]."""
    pic = picture(s["file"])
    ph, pw = pic.shape[:2]
    keys = s["path"]
    ts = [q[0] for q in keys]
    for k in range(n):
        t = (s["first"] + k) / FPS
        i = int(np.clip(np.searchsorted(ts, t) - 1, 0, len(keys) - 2))
        a, b = keys[i], keys[i + 1]
        e = np.clip((t - a[0]) / (b[0] - a[0]), 0, 1)
        far = np.hypot(b[1] - a[1], b[2] - a[2]) > 0.03
        e = e * e * e * (e * (e * 6 - 15) + 10) if far else e
        x, y = a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e
        z = np.exp(np.log(a[3]) + (np.log(b[3]) - np.log(a[3])) * e) * W / pw
        z = max(z, W / pw, H / ph)
        cx, cy = np.clip(x * pw, W / 2 / z, pw - W / 2 / z), np.clip(y * ph, H / 2 / z, ph - H / 2 / z)
        m = np.float32([[z, 0, W / 2 - z * cx], [0, z, H / 2 - z * cy]])
        f = cv2.warpAffine(pic, m, (W, H), flags=cv2.INTER_CUBIC if z > 0.9 else cv2.INTER_AREA).astype(np.float32)
        for r_ in s.get("rings", []):
            f = ring(f, m, r_, t, ph, pw)
        yield k, f


_y, _x = np.mgrid[0:H, 0:W].astype(np.float32)
SHADE = (0.50 * np.exp(-(((_x / W - 0.5) / 0.40) ** 2 + ((_y / H - 0.35) / 0.27) ** 2) ** 1.4))[..., None]  # darker behind the words
del _y, _x


def memory_frames(s, n):
    """A frozen moment, soft and bright like a memory, with up to three lines of words: top, name, dates, shown from the two times in lines."""
    pic = base(one(s["clip"], s["at"]), 1.05)
    SW, SH = size(s["clip"])
    for k in range(n):
        t = (s["first"] + k) / FPS
        x, y, z = along(s["cam"], k / max(n - 1, 1), "line")
        z *= max(W / SW, H / SH)
        cx, cy = np.clip(x * SW, W / 2 / z, SW - W / 2 / z), np.clip(y * SH, H / 2 / z, SH - H / 2 / z)
        f = crisp(cv2.warpAffine(pic, np.float32([[z, 0, W / 2 - z * cx], [0, z, H / 2 - z * cy]]), (W, H), flags=cv2.INTER_CUBIC), 0.3)
        f = dream(f)
        if s.get("name"):
            a, b = s["lines"]
            f *= 1 - SHADE * fade(t, a - 0.1, s["b"] + 9, 0.6)
            put(f, look.words(s["top"], (255, 255, 255), 82, "charter", 20, 0.55), MID, LOW * 0.21, alpha=fade(t, a, s["b"] + 9, 0.5))
            put(f, look.words(s["name"], (255, 255, 255), 230, "charter", 0, 0.55), MID, LOW * 0.355, alpha=fade(t, a + 0.15, s["b"] + 9, 0.5))
            put(f, look.words(s["dates"], (255, 255, 255), 96, "charter", 4, 0.55), MID, LOW * 0.50, alpha=fade(t, b, s["b"] + 9, 0.5))
        if s.get("black"):
            f = f * (np.clip((t - s["a"] - s["black"][0]) / 0.7, 0, 1) * np.clip((s["b"] - 0.25 - t) / s["black"][1], 0, 1))
        elif t - s["a"] < 0.25:
            q = 1 - (t - s["a"]) / 0.25
            f = f * (1 - q) + 255 * q
        yield k, f


MAKERS = {"clip": clip_frames, "strips": strip_frames, "picture": picture_frames, "memory": memory_frames}

# ---- cards and lettering over the picture -------------------------------------------------------------------------------------------


def art_of(m, big=None, was=None):
    return look.sign(m["caps"], big or m["big"], m.get("small", ""), m.get("w", 760), m.get("h", 560), was=was or m.get("was"), small_size=m.get("small_size", 0.074), small_care=m.get("care", True), colour=look.INK if m.get("ink") else look.RED)


def torn(m, t, f):
    art = art_of(m)
    p = t - m["tear"]
    if p < 0:
        shake = np.sin(p * 90) * 0.7 * np.clip(1 + p / 0.35, 0, 1)
        put(f, art, m["x"], m["y"], turn=m["turn"] + shake)
        return
    h, w = art.shape[:2]
    r_ = np.random.default_rng(11)
    ys = np.linspace(0, h, 26)
    xs = w * (0.56 - 0.10 * ys / h) + r_.normal(0, 0.011 * w, 26)
    line = np.interp(np.arange(h), ys, xs)
    x = np.arange(w)[None]
    left = np.clip(line[:, None] - x, 0, 1)
    rough = np.clip(line[:, None] + 9 * U - x, 0, 1) - left  # the white fibre of the paper
    a = art * left[..., None]
    a += np.array([255, 255, 255, 255], np.float32) * (rough * (art[..., 3] > 200))[..., None]
    b_ = art * (1 - left)[..., None]
    fall = 900 * p * p * 2.6
    put(f, a, m["x"] - 60 * p - 150 * p, m["y"] + fall * 0.9, turn=m["turn"] - 34 * p)
    put(f, b_, m["x"] + 70 * p + 190 * p, m["y"] + fall, turn=m["turn"] + 46 * p)


def draw_mark(m, t, f):
    kind, age, left = m["kind"], t - m["a"], m["b"] - t
    turn, x, y = m.get("turn", 0), m["x"], m["y"]
    if kind in ("sign", "price"):
        art = None
        size = m.get("scale", 1.0)
        if kind == "price":
            done = t >= m["at"]
            art = art_of(m, m["new"], m["old"]) if done else art_of({**m, "small": ""} if m.get("late") else m, m["old"])
            if done:
                size *= 1 + 0.16 * np.exp(-(t - m["at"]) * 16)
                turn += 3 * np.exp(-(t - m["at"]) * 7) * np.cos((t - m["at"]) * 26)
        else:
            art = art_of(m)
        if m.get("enter", "drop") == "slap":
            p = np.clip((age + 1 / FPS) / 0.10, 0, 1)
            put(f, art, x, y, size * (1.55 - 0.55 * p) * (1 + 0.025 * np.exp(-age * 9) * np.cos(age * 40) * (p == 1)), turn + (1 - p) * 5 + m.get("sway", 0) * np.sin(age * 2.2), alpha=min(p * 1.5, 1))
        else:
            p = spring(age + 1 / FPS, 13, 0.62)
            put(f, art, x, y - (1 - p) * (y + 520), size, turn + 7 * np.exp(-age * 4.2) * np.sin(age * 12 + 0.6))
    elif kind == "stamp":
        art = look.stamp(m["text"], m.get("sub", ""), m["size"])
        p = np.clip((age + 1 / FPS) / 0.08, 0, 1)
        put(f, art, x, y, 1.6 - 0.6 * p, turn + (1 - p) * 6, alpha=min(p * 1.4, 1))
    elif kind == "tag":
        p = spring(age + 1 / FPS, 13, 0.6)
        put(f, look.tag(m["text"], m["big"]), x, y - (1 - p) * 520, 1.0, 3 + 8 * np.exp(-age * 2.6) * np.sin(age * 9), alpha=np.clip(left / 0.12, 0, 1))
    elif kind == "torn":
        torn(m, t, f)
    elif kind == "dots":
        n = sum(t >= q - 1e-6 for q in m["steps"])
        if n:
            put(f, look.dots(n), x, y, 1 + 0.12 * np.exp(-(t - m["steps"][n - 1]) * 16), alpha=np.clip(left / 0.12, 0, 1))
    elif kind == "picture":  # any picture of the film's own
        size, enter = m.get("scale", 1.0), m.get("enter")
        if enter == "pop":
            size *= 0.6 + 0.4 * spring(age + 1 / FPS, 20, 0.6)
        if enter == "slap":
            p = np.clip((age + 1 / FPS) / 0.10, 0, 1)
            size, turn = size * (1.55 - 0.55 * p), turn + (1 - p) * 5
        up, down = m.get("fade", (0, 0))
        put(f, look.picture(m["file"], m.get("wide")), MID if x is None else x, LOW / 2 if y is None else y, size, turn, alpha=min((age + 1 / FPS) / max(up, 1e-3), left / max(down, 1e-3), 1))
    elif kind == "words":  # spoken words that pop up one by one
        size = int(m["size"] * U)
        size = int(size * min(1, 0.88 * W / lettering.font(size, lettering.HEAVY).getlength(m["say"])))
        for part, on in zip(lettering.layout(m["say"], size), m["steps"]):
            if part and t >= on - 1e-6:
                text, colour, dx, dy = part
                pic, left_, base_ = lettering.word(text, size, colour)
                lettering.put(f, pic * np.float32([255, 255, 255, 1]), (x or MID) * U + dx - left_, y * U + dy - base_, lettering.pop((t - on + 1 / FPS) / 0.16))


SUBS = sorted(edit.subs, key=lambda q: q["a"])


def draw_subs(t, f, bars):
    """Subtitles of the live lines. A line of the second row stands under the line it answers."""
    now = [q for q in SUBS if round(q["a"] * FPS) <= round(t * FPS) < round(q["b"] * FPS)]
    low = LOW - 56 if bars < 0.3 else LOW - bars * 184 - 16
    for q in now:
        art = look.subtitle(q["text"], look.YOU if q["who"] == "you" else look.THEM)
        y = low - art.shape[0] / U / 2
        if q["row"] == 0:
            y -= max([look.subtitle(o["text"], look.THEM if o["who"] == "them" else look.YOU).shape[0] / U - 8 for o in SUBS if o["row"] == 1 and o["a"] < q["b"] and o["b"] > q["a"]], default=0)
        put(f, art, q["x"] or MID, y, alpha=fade(t, q["a"], q["b"], 0.07, 0.05))


HITS = sorted([m["a"] for m in edit.marks if m.get("enter") == "slap" or m["kind"] == "stamp"])
WHIP, PUSH = 5, 5


def finish(s, k, pic):
    """Colour style, moves at the cut, cards and subtitles."""
    n, t = s["frames"], (s["first"] + k) / FPS
    since, left = k / FPS, (n - 1 - k) / FPS
    f = pic
    if s.get("lower"):  # the top edge of the clip goes just below the black bar, so no head is cut off
        f = cv2.warpAffine(f, np.float32([[1, 0, 0], [0, 1, 184 * U]]), (W, H), borderMode=cv2.BORDER_REPLICATE)
    style = s.get("style")
    if isinstance(style, str):
        style = [[style, -1, 1e9]]
    if style and f.dtype != np.uint8:  # the colour styles need whole numbers
        f = np.clip(f + 0.5, 0, 255).astype(np.uint8)
    for name, a, b in style or []:
        amount = float(np.clip((b - t) / 0.35, 0, 1))
        if amount > 0:
            done = {"west": lambda: west(f, k), "dusk": lambda: west(f, k) * 0.42 + f.astype(np.float32) * 0.58, "grey": lambda: grey(f), "only": lambda: only_colour(f, float(name.split(":")[1]))}[name.split(":")[0]]()
            f = done if amount >= 1 else done.astype(np.float32) * amount + f.astype(np.float32) * (1 - amount)
    if s.get("dim"):
        d = keyed(s["dim"], k / max(n - 1, 1))
        if d > 0:
            f = f.astype(np.float32) * (1 - d)
    hit = [h for h in HITS if 0 <= t - h < 0.2]
    if hit and s["kind"] != "memory":
        f = kick(f, 0.022 * np.exp(-(t - hit[-1]) * 18))
    if s.get("enter") == "jump" and k < 3:
        f = kick(f, 0.03 * (3 - k) / 3)
    f = f.astype(np.float32) if f.dtype != np.float32 else f
    bars = keyed(s["bars"], since) if "bars" in s else 0.0
    if bars > 0:
        h = int(round(184 * bars * U))
        f[:h] = 0
        f[H - h:] = 0
    late = s.get("exit") == "whip" and k >= n - WHIP
    at = s["first"] + k
    marks_now = [m for m in edit.marks if round(m["a"] * FPS) <= at < round(m["b"] * FPS)]
    if late:
        for m in marks_now:
            draw_mark(m, t, f)
        f = whip(f, (k - (n - WHIP) + 1) / WHIP, -1)
    if s.get("enter") == "whip" and k < WHIP:
        f = whip(f, 1 - (k + 0.5) / WHIP, 1)
    if s.get("enter") == "zoom" and k < PUSH:
        f = push(f, 1 - (k + 0.5) / PUSH)
    if s.get("enter") == "flash" and k < 7:
        q = (1 - k / 7) ** 1.6
        f = f * (1 - q) + 255 * q
    if not late:
        for m in marks_now:
            draw_mark(m, t, f)
    draw_subs(t, f, bars)
    if s.get("exit") == "black":
        f = f * np.clip(left / 0.45, 0, 1)
    return f


def frames(s, only=None):
    """All frames of one shot, or only some of them."""
    for k, pic in MAKERS[s["kind"]](s, s["frames"]):
        if only is None or k in only:
            yield k, np.clip(finish(s, k, pic) + 0.5, 0, 255).astype(np.uint8)
        if only is not None and k >= max(only):
            break


# ---- drawing the whole film ---------------------------------------------------------------------------------------------------------


def piece(job):
    number_, numbers = job
    cv2.setNumThreads(2)
    out = PARTS / f"{number_:03d}.mp4"
    quality = ["-preset", "veryfast", "-crf", "21"] if ROUGH else ["-preset", "medium", "-crf", "18", "-maxrate", "23M", "-bufsize", "46M"]
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709",
                            "-c:v", "libx264", *quality, "-profile:v", "high", "-g", "60", "-bf", "2", "-flags", "+cgop", "-threads", "3", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-video_track_timescale", "30000", str(out)], stdin=subprocess.PIPE)
    count, t0 = 0, time.time()
    for i in numbers:
        got = 0
        for k, f in frames(edit.shots[i]):
            enc.stdin.write(f.tobytes())
            got += 1
        if got != edit.shots[i]["frames"]:
            raise RuntimeError(f"shot {i} gave {got} of {edit.shots[i]['frames']} frames")
        count += got
    enc.stdin.close()
    if enc.wait():
        raise RuntimeError(f"piece {number_} failed")
    return number_, count, time.time() - t0


def heavy(i):
    return edit.shots[i]["frames"] * {"strips": 3}.get(edit.shots[i]["kind"], 1)


def split(pick):
    """Groups the shots into pieces that take about equally long to draw."""
    jobs, size = [[]], 0
    for i in pick:
        if jobs[-1] and size + heavy(i) > 330:
            jobs.append([])
            size = 0
        jobs[-1].append(i)
        size += heavy(i)
    return jobs


def draw(jobs, which, out, workers):
    order = sorted(which, key=lambda j: -sum(heavy(i) for i in jobs[j]))
    t0, done, total = time.time(), 0, sum(edit.shots[i]["frames"] for j in which for i in jobs[j])
    with get_context("spawn").Pool(min(workers, len(order))) as pool:
        for j, count, took in pool.imap_unordered(piece, [(j, jobs[j]) for j in order]):
            done += count
            print(f"piece {j:3d}: {count} frames in {took:.0f} s   ({done}/{total}, {time.time() - t0:.0f} s)", flush=True)
    (PARTS / "list.txt").write_text("".join(f"file '{j:03d}.mp4'\n" for j in range(len(jobs))))
    subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "concat", "-safe", "0", "-i", str(PARTS / "list.txt"), "-c", "copy",
                    "-bsf:v", "setts=pts=round(PTS/1000)*1000:dts=round(DTS/1000)*1000", "-video_track_timescale", "30000", str(out)], check=True)  # joining shifts the times a little, so every picture goes back to its exact 1/30 second
    print(out, f"{Path(out).stat().st_size / 1e6:.0f} MB")


def film(out, a=0.0, b=1e9, workers=5):
    PARTS.mkdir(parents=True, exist_ok=True)
    for old in PARTS.glob("*.mp4"):
        old.unlink()
    jobs = split([i for i, s in enumerate(edit.shots) if s["b"] > a and s["a"] < b])
    draw(jobs, range(len(jobs)), out, workers)


def patch(out, times, workers=5):
    """Draws only the pieces around the given seconds again. Only right when no shot became longer or shorter."""
    jobs = split(range(len(edit.shots)))
    if len(list(PARTS.glob("*.mp4"))) != len(jobs):
        raise SystemExit("the pieces on disk are not those of the whole film: run film first")
    draw(jobs, [j for j, shots in enumerate(jobs) if any(edit.shots[i]["a"] <= t < edit.shots[i]["b"] for i in shots for t in times)], out, workers)


def still(at):
    k = int(round(at * FPS))
    i = next(i for i, s in enumerate(edit.shots) if s["first"] <= k < s["first"] + s["frames"])
    s = edit.shots[i]
    return next(f for _, f in frames(s, {k - s["first"]}))


if __name__ == "__main__":
    if sys.argv[1] == "film":
        film(sys.argv[2] if len(sys.argv) > 2 else WORK / "picture.mp4", *(float(v) for v in sys.argv[3:5]), workers=int(os.environ.get("WORKERS", 5)))
    elif sys.argv[1] == "patch":
        patch(sys.argv[2], [float(v) for v in sys.argv[3:]], workers=int(os.environ.get("WORKERS", 5)))
    else:
        out = Path(os.environ.get("OUT", WORK))
        for v in sys.argv[2:]:
            pic = cv2.cvtColor(still(float(v)), cv2.COLOR_RGB2BGR)
            if os.environ.get("FREE") and W < H:  # the part of a Short that YouTube's buttons and text leave free, see docs/shorts.md
                cv2.rectangle(pic, (round(64 * U), round(384 * U)), (round(1183 * U), round(1663 * U)), (0, 0, 255), max(round(5 * U), 2))
            cv2.imwrite(str(out / f"still_{float(v):07.2f}.jpg"), pic, [cv2.IMWRITE_JPEG_QUALITY, 90])
