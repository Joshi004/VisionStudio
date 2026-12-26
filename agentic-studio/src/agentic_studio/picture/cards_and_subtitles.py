"""Draws the cards and subtitles: price signs, stamps, swing tags, waiting dots, plain words. Also lays them on the picture and springs them in.

Used by:  picture/render_film.py for mark() and say() in edit.py, and scripts for thumbnails (picture/thumbnail_parts.py). Not run by itself.
Gives:    pictures as RGBA float arrays, 0 to 255, with the colour already multiplied by the alpha, at the output size.
          put() lays one on a frame, spring() and fade() give the timing.
Needs:    macOS fonts: Avenir Next, Charter, Super Clarendon.
"""
from functools import lru_cache

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from agentic_studio.footage.clip_camera import H, W
from agentic_studio.project.film_folder import FILM

U = min(W, H) / 1440  # everything below is laid out for a picture whose short side is 1440
RED, INK, PAPER = (190, 18, 38), (28, 28, 32), (247, 247, 244)
YOU, THEM = (255, 255, 255), (255, 219, 92)
AV, CH, WEST = "/System/Library/Fonts/Avenir Next.ttc", "/System/Library/Fonts/Supplemental/Charter.ttc", "/System/Library/Fonts/Supplemental/SuperClarendon.ttc"


@lru_cache(None)
def font(name, size):
    path, index = {"bold": (AV, 0), "demi": (AV, 2), "medium": (AV, 5), "heavy": (AV, 8), "charter": (CH, None), "west": (WEST, None)}[name]
    size = max(int(round(size)), 4)
    if index is not None:
        return ImageFont.truetype(path, size, index=index)
    want = "Black" if name == "west" else "Bold"
    faces = []
    for i in range(12):
        try:
            f = ImageFont.truetype(path, size, index=i)
        except OSError:
            break
        faces.append((f.getname()[1], f))
    return next((f for n, f in faces if n == want), next((f for n, f in faces if want in n and "Italic" not in n), faces[0][1]))


def width(text, f, track=0):
    return sum(f.getlength(c) for c in text) + track * (len(text) - 1) if track else f.getlength(text)


def write(d, x, y, text, f, fill, track=0, anchor="ls", **more):
    """Text with letter spacing. The anchor is l, m or r on the baseline."""
    if anchor[0] != "l":
        x -= width(text, f, track) * (0.5 if anchor[0] == "m" else 1)
    if not track:
        d.text((x, y), text, font=f, fill=fill, anchor="ls", **more)
        return
    for c in text:
        d.text((x, y), c, font=f, fill=fill, anchor="ls", **more)
        x += f.getlength(c) + track


def ready(im):
    a = np.asarray(im.convert("RGBA"), np.float32)
    a = a.copy()
    a[..., :3] *= a[..., 3:] / 255
    return a


def with_shadow(im, blur=22, drop=16, strength=0.42):
    pad = int((blur * 2.6 + drop) * U)
    big = Image.new("RGBA", (im.width + 2 * pad, im.height + 2 * pad))
    shade = Image.new("L", big.size, 0)
    shade.paste(im.getchannel("A").point(lambda v: int(v * strength)), (pad, pad + int(drop * U)))
    big.putalpha(shade.filter(ImageFilter.GaussianBlur(blur * U)))
    big.alpha_composite(im, (pad, pad))
    return big


def care(d, x, y, s, fill):
    """Three small care symbols, as on a clothing label."""
    t = max(int(s * 0.09), 2)
    d.line([(x, y), (x + s * 0.16, y + s * 0.8), (x + s * 0.84, y + s * 0.8), (x + s, y)], fill=fill, width=t)
    x += s * 1.7
    d.rectangle([x, y, x + s * 0.86, y + s * 0.82], outline=fill, width=t)
    d.ellipse([x + s * 0.2, y + s * 0.17, x + s * 0.66, y + s * 0.63], outline=fill, width=t)
    x += s * 1.55
    d.polygon([(x + s * 0.45, y), (x + s * 0.95, y + s * 0.82), (x, y + s * 0.82)], outline=fill, width=t)


@lru_cache(256)
def sign(caps, big, small="", w=760, h=560, big_size=None, small_care=True, shadow=True, was=None, colour=RED, small_size=0.074):
    """A price sign: spaced capitals on top, two lines, one big red number or word between them, small print below."""
    s = U
    im = Image.new("RGBA", (int(w * s), int(h * s)))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, w * s - 1, h * s - 1], 10 * s, fill=PAPER + (255,))
    d.rounded_rectangle([9 * s, 9 * s, (w - 9) * s, (h - 9) * s], 7 * s, outline=(214, 215, 214, 255), width=max(int(2 * s), 1))
    m = 0.075 * w * s
    top, low = 0.215 * h * s, (0.775 if small else 0.83) * h * s
    cap = font("charter", 0.088 * h * s)
    track = 0.030 * h * s
    while width(caps, cap, track) > (w - 0.16 * w) * s and track > 1:
        track *= 0.88
        cap = font("charter", cap.size * 0.96)
    write(d, w * s / 2, top - 0.055 * h * s, caps, cap, INK, track, "ms")
    t = max(int(0.0055 * h * s), 2)
    d.line([(m, top), (w * s - m, top)], fill=INK, width=t)
    d.line([(m, low), (w * s - m, low)], fill=INK, width=t)
    size = (big_size or (0.46 * h if len(big) < 8 else 0.30 * h)) * s
    f = font("bold", size)
    while width(big, f) > (w - 0.14 * w) * s:
        f = font("bold", f.size * 0.97)
    room = low - top
    if was:
        f = font("bold", f.size * 0.90)
        g = font("bold", f.size * 0.44)
        yy = top + room * 0.215
        write(d, w * s / 2, yy + g.size * 0.26, was, g, INK, 0, "ms")
        half = width(was, g) / 2 + 12 * s
        d.line([(w * s / 2 - half, yy + 2 * s), (w * s / 2 + half, yy - 8 * s)], fill=RED, width=max(int(8 * s), 2))
        write(d, w * s / 2, top + room * 0.875, big, font("bold", f.size * 0.82), colour, 0, "ms")
    else:
        write(d, w * s / 2, top + room / 2 + f.size * 0.355, big, f, colour, 0, "ms")
    if small:
        g = font("charter", small_size * h * s)
        while width(small, g) > (w - 2 * m / s - ((4.2 * 0.058 * h + 0.04 * w) if small_care else 0)) * s:
            g = font("charter", g.size * 0.96)
        yy = low + (h * s - low) * 0.62
        if small_care:
            write(d, m, yy, small, g, INK)
            care(d, w * s - m - 4.2 * 0.058 * h * s, yy - 0.050 * h * s, 0.058 * h * s, INK)  # 4.2 = width of the three symbols
        else:
            write(d, w * s / 2, yy, small, g, INK, 0, "ms")
    # a clear sleeve: one soft diagonal shine
    shine = Image.new("L", im.size, 0)
    ImageDraw.Draw(shine).polygon([(w * s * 0.60, 0), (w * s * 0.78, 0), (w * s * 0.46, h * s), (w * s * 0.28, h * s)], fill=26)
    gloss = Image.new("RGBA", im.size, (255, 255, 255, 0))
    gloss.putalpha(Image.fromarray(np.minimum(np.asarray(shine.filter(ImageFilter.GaussianBlur(18 * s))), np.asarray(im.getchannel("A")))))
    im.alpha_composite(gloss)
    return ready(with_shadow(im) if shadow else im)


@lru_cache(64)
def stamp(text, sub="", size=150, colour=RED, seed=3):
    """A rubber stamp on a strip of paper, so it can be read on any picture."""
    s = U
    f, g = font("heavy", size * s), font("bold", size * 0.27 * s)
    pw = max(width(text, f, 4 * s), width(sub, g, 6 * s) if sub else 0)
    w, h = int(pw + size * 0.75 * s), int(size * (1.62 if sub else 1.36) * s)
    a = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(a)
    t = max(int(size * 0.062 * s), 3)
    d.rounded_rectangle([t, t, w - t, h - t], size * 0.16 * s, outline=255, width=t)
    write(d, w / 2, size * 1.03 * s, text, f, 255, 4 * s, "ms")
    if sub:
        write(d, w / 2, size * 1.40 * s, sub, g, 255, 6 * s, "ms")
    r = np.random.default_rng(seed)
    n = cv2.resize(r.random((h // 5 + 2, w // 5 + 2)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    n2 = cv2.resize(r.random((h // 40 + 2, w // 40 + 2)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    ink = np.asarray(a, np.float32) / 255 * np.clip((n * 0.5 + n2 * 0.7 - 0.24) * 5.5, 0.45, 1)
    m = int(size * 0.17 * s)  # paper edge around the stamp
    pic = np.zeros((h + 2 * m, w + 2 * m, 3), np.float32) + np.array(PAPER, np.float32)
    pic[m: m + h, m: m + w] = pic[m: m + h, m: m + w] * (1 - ink[..., None]) + np.array(colour, np.float32) * ink[..., None]
    im = Image.fromarray(np.clip(pic, 0, 255).astype(np.uint8)).convert("RGBA")
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, im.width - 1, im.height - 1], 7 * s, fill=255)
    im.putalpha(mask)
    return ready(with_shadow(im, 18, 12, 0.45))


@lru_cache(512)
def words(text, colour, size=64, name="demi", track=0, shadow=0.75):
    """One line of lettering with a soft dark edge, for small captions."""
    s = U
    f = font(name, size * s)
    pad = int(size * 0.9 * s)
    w, h = int(width(text, f, track * s) + 2 * pad), int(size * 1.35 * s + 2 * pad)
    im = Image.new("RGBA", (w, h))
    base = pad + size * 0.98 * s
    shade = Image.new("L", (w, h), 0)
    write(ImageDraw.Draw(shade), pad, base + 2 * s, text, f, 255, track * s, stroke_width=int(5 * s))
    wide = np.asarray(shade.filter(ImageFilter.GaussianBlur(13 * s)), np.float32) * 1.15
    near = np.asarray(shade.filter(ImageFilter.GaussianBlur(4 * s)), np.float32) * 0.85
    im.putalpha(Image.fromarray(np.clip(np.maximum(wide, near) * shadow, 0, 255).astype(np.uint8)))
    write(ImageDraw.Draw(im), pad, base, text, f, tuple(colour) + (255,), track * s)
    return ready(im)


SUB, LEAD, ROOM = 92, 112, (34, 14)  # subtitles: size, from line to line, and the dark space around the words


def lines_of(text, widest=min(2060, int(W / U) - 200)):
    """Long subtitles go onto two lines of about the same length, broken after a comma or full stop when there is one near the middle."""
    f = font("demi", SUB * U)
    if "\n" in text:
        return text.split("\n")
    if width(text, f) <= widest * U:
        return [text]
    parts = text.split(" ")
    cost = lambda i: abs(width(" ".join(parts[:i]), f) - width(" ".join(parts[i:]), f)) - (420 * U if parts[i - 1][-1] in ".,?" else 0)
    i = min(range(1, len(parts)), key=cost)
    return [" ".join(parts[:i]), " ".join(parts[i:])]


@lru_cache(256)
def subtitle(text, colour):
    """A subtitle on a soft dark strip, readable on any picture and on a phone."""
    s, f, rows = U, font("demi", SUB * U), lines_of(text)
    soft = 10 * s
    w = int(max(width(r, f) for r in rows) + 2 * (ROOM[0] * s + soft))
    h = int((LEAD * len(rows) + 2 * ROOM[1]) * s + 2 * soft)
    im = Image.new("RGBA", (w, h))
    shade = Image.new("L", (w, h), 0)
    ImageDraw.Draw(shade).rounded_rectangle([soft, soft, w - soft, h - soft], 20 * s, fill=172)
    im.putalpha(shade.filter(ImageFilter.GaussianBlur(3 * s)))
    d = ImageDraw.Draw(im)
    for i, r in enumerate(rows):
        write(d, w / 2, soft + (ROOM[1] + LEAD * i + LEAD * 0.80) * s, r, f, tuple(colour) + (255,), 0, "ms")
    return ready(im)


@lru_cache(4)
def dots(n):
    """The first n of three dots on a subtitle strip: somebody is about to say something."""
    s = U
    im = Image.new("RGBA", (int(250 * s), int(130 * s)))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, im.width - 1, im.height - 1], 34 * s, fill=(0, 0, 0, 165))
    for i in range(n):
        x, y, r = (59 + 66 * i) * s, 65 * s, 16 * s
        d.ellipse([x - r, y - r, x + r, y + r], fill=THEM + (255,))
    return ready(im)


@lru_cache(64)
def picture(file, wide=None):
    """A picture file from the film's folder: lettering of its own, a drawing, a photo. wide: its width, counted like all places here; without it, it fills the width of the screen."""
    im = Image.open(FILM / file).convert("RGBA")
    w = max(round((wide or W / U) * U), 1)
    return ready(im.convert("RGBa").resize((w, max(round(im.height * w / im.width), 1)), Image.LANCZOS).convert("RGBA"))


@lru_cache(128)
def tag(text, big):
    """The small counter in the corner: a swing tag with a hole."""
    s = U
    w, h = 250, 300
    im = Image.new("RGBA", (int(w * s), int(h * s)))
    d = ImageDraw.Draw(im)
    d.polygon([(46 * s, 0), ((w - 46) * s, 0), ((w - 1) * s, 52 * s), ((w - 1) * s, (h - 1) * s), (0, (h - 1) * s), (0, 52 * s)], fill=PAPER + (255,))
    d.ellipse([(w / 2 - 13) * s, 20 * s, (w / 2 + 13) * s, 46 * s], fill=(0, 0, 0, 0), outline=(170, 168, 160, 255), width=max(int(3 * s), 1))
    write(d, w * s / 2, 96 * s, text, font("charter", 31 * s), INK, 5 * s, "ms")
    d.line([(24 * s, 113 * s), ((w - 24) * s, 113 * s)], fill=INK, width=max(int(3 * s), 1))
    f = font("bold", 150 * s)
    write(d, w * s / 2, 252 * s, big, f, RED, 0, "ms")
    return ready(with_shadow(im, 14, 9, 0.45))


def put(frame, art, x, y, scale=1.0, turn=0.0, alpha=1.0, anchor=(0.5, 0.5), squash=(1.0, 1.0)):
    """Lays a picture onto the frame (float RGB, changed in place). x and y are counted on a picture whose short side is 1440."""
    if alpha <= 0.003 or scale <= 0.003:
        return frame
    h, w = art.shape[:2]
    a = np.deg2rad(turn)
    sx, sy = scale * squash[0], scale * squash[1]
    m = np.array([[sx * np.cos(a), -sy * np.sin(a)], [sx * np.sin(a), sy * np.cos(a)]])
    t = np.array([x * U, y * U]) - m @ np.array([w * anchor[0], h * anchor[1]])
    c = np.array([m @ np.array(p) + t for p in ((0, 0), (w, 0), (0, h), (w, h))])
    x0, y0 = np.maximum(np.floor(c.min(0)).astype(int) - 1, 0)
    x1, y1 = np.minimum(np.ceil(c.max(0)).astype(int) + 2, (W, H))
    if x1 <= x0 or y1 <= y0:
        return frame
    src = art
    if min(abs(sx), abs(sy)) < 0.5:  # clean edges when something is small
        k = max(min(abs(sx), abs(sy)), 0.08)
        src = cv2.GaussianBlur(art, (0, 0), 0.42 / k)
    lay = cv2.warpAffine(src, np.column_stack([m, t - [x0, y0]]), (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR if scale <= 1.02 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
    if alpha < 1:
        lay = lay * alpha
    part = frame[y0:y1, x0:x1]
    part *= 1 - np.clip(lay[..., 3:], 0, 255) / 255
    part += lay[..., :3]
    return frame


def spring(t, stiff=15.0, damp=0.55):
    """0 before the start, then a quick arrival with a small overshoot, settling at 1."""
    if t <= 0:
        return 0.0
    w = stiff
    d = w * np.sqrt(1 - damp**2)
    return float(1 - np.exp(-damp * w * t) * (np.cos(d * t) + damp * w / d * np.sin(d * t)))


def fade(t, start, end, up=0.12, down=0.12):
    return float(np.clip(min((t - start) / max(up, 1e-3), (end - t) / max(down, 1e-3)), 0, 1))
