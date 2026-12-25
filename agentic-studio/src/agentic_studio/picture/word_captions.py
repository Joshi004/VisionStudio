"""Draws words that pop up one by one as they are spoken, as in a Short, and white place labels with a map pin.

Used by:  picture/render_film.py for pop() in edit.py. Not run by itself. label() is ready to use, but no word of edit.py draws it yet.
Gives:    pictures as RGBA float arrays from 0 to 1 (not 0 to 255 as in cards_and_subtitles.py), with the colour already multiplied by the alpha.
Needs:    the macOS font Avenir Next.
"""
from functools import lru_cache

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONT = "/System/Library/Fonts/Avenir Next.ttc"
BOLD, DEMI, MEDIUM, HEAVY = 0, 2, 5, 8
WHITE, AMBER, INK, RED = (255, 255, 255), (255, 200, 87), (20, 17, 15), (226, 59, 46)
PAD = 44


@lru_cache(None)
def font(size, weight):
    return ImageFont.truetype(FONT, size, index=weight)


def ready(image):
    """A PIL picture as numbers from 0 to 1, with colour already multiplied by how solid it is."""
    a = np.asarray(image, np.float32) / 255
    return np.dstack([a[..., :3] * a[..., 3:], a[..., 3]])


def shadow(shape, blur, strength, down):
    dark = Image.new("RGBA", shape.size, (*INK, 0))
    dark.putalpha(shape.getchannel("A").filter(ImageFilter.GaussianBlur(blur)).point(lambda v: min(255, int(v * strength))))
    under = Image.new("RGBA", shape.size, (0, 0, 0, 0))
    under.paste(dark, (0, down))
    return Image.alpha_composite(under, shape)


@lru_cache(None)
def word(text, size, colour, weight=HEAVY, line=0.115):
    """One word with a dark edge and a soft shadow, and how far its left end and baseline sit inside the picture."""
    f, edge = font(size, weight), round(size * line)
    wide = int(f.getlength(text)) + 2 * PAD
    rise = PAD + round(size * 1.02)
    pic = Image.new("RGBA", (wide, rise + round(size * 0.34) + PAD), (0, 0, 0, 0))
    d = ImageDraw.Draw(pic)
    d.text((PAD, rise), text, font=f, fill=(*INK, 255), anchor="ls", stroke_width=edge, stroke_fill=(*INK, 255))
    d.text((PAD, rise), text, font=f, fill=(*colour, 255), anchor="ls")
    return ready(shadow(pic, 11, 0.7, 7)), PAD, rise


def layout(say, size):
    """Places the words of one caption around its middle. '/' starts a new line, *word* is amber, ~word is spoken but not shown."""
    f, lines = font(size, HEAVY), [part.split() for part in say.split("/")]
    space, step, out = f.getlength(" "), size * 1.06, []
    for row, line in enumerate(lines):
        clean = [w.strip("*~") for w in line]
        shown = [w for w, raw in zip(clean, line) if not raw.startswith("~")]
        x = -(sum(f.getlength(w) for w in shown) + space * (len(shown) - 1)) / 2
        y = (row - (len(lines) - 1) / 2) * step + size * 0.36
        hot = False
        for w, raw in zip(clean, line):
            hot = hot or raw.startswith("*")
            if raw.startswith("~"):
                out.append(None)
                continue
            out.append((w, AMBER if hot else WHITE, x, y))
            x += f.getlength(w) + space
            if raw.endswith("*"):
                hot = False
    return out


def pop(p):
    """Size of something that appears: a little too big, then settled. p goes from 0 to 1."""
    if p >= 1:
        return 1.0
    q = p - 1
    return max(0.6 + 0.4 * (1 + 2.9 * q**3 + 1.9 * q**2), 0.05)


def put(frame, image, x, y, size=1.0, solid=1.0, turn=0.0):
    """Lays a picture on the frame with its top left corner at x, y. It grows and turns around its own middle."""
    if solid <= 0:
        return
    h, w = image.shape[:2]
    cx, cy = x + w / 2, y + h / 2
    if size != 1 or turn:
        r = int(np.ceil(max(w, h) * size * (1 if turn else 1))) + 4 if turn else 0
        nw, nh = (r, r) if turn else (int(np.ceil(w * size)) + 2, int(np.ceil(h * size)) + 2)
        m = cv2.getRotationMatrix2D((w / 2, h / 2), -turn, size)
        m[:, 2] += (nw / 2 - w / 2, nh / 2 - h / 2)
        image = cv2.warpAffine(image, m, (nw, nh), flags=cv2.INTER_AREA if size < 0.6 else cv2.INTER_LINEAR)
        h, w = image.shape[:2]
    left, top = cx - w / 2, cy - h / 2
    a, b = int(np.floor(left)), int(np.floor(top))
    if left != a or top != b:
        image = cv2.warpAffine(image, np.array([[1, 0, left - a], [0, 1, top - b]]), (w + 1, h + 1), flags=cv2.INTER_LINEAR)
        h, w = image.shape[:2]
    x0, y0, x1, y1 = max(a, 0), max(b, 0), min(a + w, frame.shape[1]), min(b + h, frame.shape[0])
    if x0 >= x1 or y0 >= y1:
        return
    part = image[y0 - b: y1 - b, x0 - a: x1 - a] * solid
    frame[y0:y1, x0:x1] = frame[y0:y1, x0:x1] * (1 - part[..., 3:]) + part[..., :3]


@lru_cache(None)
def label(text, small="", size=1.18):
    """A white label with a map pin, like a place name."""
    def s(v):
        return round(v * size)
    big, little = font(s(44), BOLD), font(s(30), DEMI)
    wide = s(84) + int(max(big.getlength(text), little.getlength(small) if small else 0)) + s(34)
    high = s(122 if small else 82)
    pic = Image.new("RGBA", (wide + 60, high + 60), (0, 0, 0, 0))
    d = ImageDraw.Draw(pic)
    d.rounded_rectangle([30, 30, 30 + wide, 30 + high], s(26), fill=(255, 255, 255, 250))
    x, y = 30 + s(44), 30 + s(52 if small else 36)
    d.polygon([(x - s(15), y + s(6)), (x + s(15), y + s(6)), (x, y + s(29))], fill=(*RED, 255))
    d.ellipse([x - s(17), y - s(18), x + s(17), y + s(16)], fill=(*RED, 255))
    d.ellipse([x - s(7), y - s(8), x + s(7), y + s(6)], fill=(255, 255, 255, 255))
    d.text((30 + s(84), 30 + s(54 if small else 57)), text, font=big, fill=(*INK, 255), anchor="ls")
    if small:
        d.text((30 + s(84), 30 + s(96)), small, font=little, fill=(96, 88, 82, 255), anchor="ls")
    return ready(shadow(pic, 12, 0.35, 6))
