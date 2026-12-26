"""Pieces for thumbnails: one strong picture of a clip, a person cut out of it and put on another picture, a darker side for the words, light on a face.

Used by:  a short script of your own in the film folder; docs/tools.md has examples. Not run by itself.
          Cards and stamps come from picture/cards_and_subtitles.py.
Reads:    the clips; edit.py must be finished, because the colours come from picture/render_film.py. Needs FILM.
Needs:    for cut_out macOS 14 and Apple's command line tools (xcode-select --install): cut_out.swift asks the Mac what is in front.
Limits:   at full size (not with ROUGH). You work on a page as large as the film, SIZE in film.py; save() makes it 1920x1080, or 1080x1920 for an upright film.
"""
import subprocess
import tempfile
from pathlib import Path

import cv2
import numpy as np

from agentic_studio.footage import clip_camera as camera
from agentic_studio.picture import render_film as render

W, H = render.W, render.H
FINE = min(W, H) / 1080  # lines and shadows are as wide as they look good on 1080


def frame(clip, second, x=0.5, y=0.5, zoom=1.0, sharp=0.9):
    """One picture of a clip, cut to the wanted part, enlarged and graded a little stronger than the film. x, y: the middle of the part, 0 to 1. zoom 1 just fills the thumbnail."""
    pic = next(camera.read(clip, round(second * camera.rate(clip)), 1))
    h, w = pic.shape[:2]
    k = max(W / w, H / h) * zoom
    x0, y0 = np.clip(x * w - W / k / 2, 0, w - W / k), np.clip(y * h - H / k / 2, 0, h - H / k)
    big = cv2.warpAffine(pic, np.array([[k, 0, -x0 * k], [0, k, -y0 * k]]), (W, H), flags=cv2.INTER_LANCZOS4)
    soft = cv2.GaussianBlur(big, (0, 0), 2.4 * FINE)
    big = np.clip(big.astype(np.float32) * (1 + sharp) - soft.astype(np.float32) * sharp, 0, 255).astype(np.uint8)
    return render.base(big, 1.16).astype(np.float32)


def clear(clip, second, beside=2, alike=5.0):
    """A whole picture of a clip in its own size, with this many neighbours before and after laid over it, wherever they show the same: less noise in the dark, and nothing is made up."""
    first = round(second * camera.rate(clip)) - beside
    near = [f.copy() for f in camera.read(clip, first, 2 * beside + 1)]
    mine = near.pop(beside)
    grey, flow = lambda f: cv2.cvtColor(f, cv2.COLOR_RGB2GRAY), cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    yy, xx = np.mgrid[0:mine.shape[0], 0:mine.shape[1]].astype(np.float32)
    total, weight = mine.astype(np.float32), 1.0
    for f in near:
        move = flow.calc(grey(mine), grey(f), None)
        f = cv2.remap(f.astype(np.float32), xx + move[..., 0], yy + move[..., 1], cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
        same = np.exp(-(cv2.GaussianBlur(np.abs(f - mine).mean(2), (0, 0), 2) / alike) ** 2)[..., None]
        total, weight = total + f * same, weight + same
    return total / weight


def cut_out(pic):
    """Finds what is in front in a picture, usually a person: how much of every point belongs to it, 0 to 1."""
    with tempfile.TemporaryDirectory() as folder:
        cv2.imwrite(f"{folder}/picture.png", cv2.cvtColor(np.clip(pic, 0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR))
        done = subprocess.run(["swift", str(Path(__file__).with_name("cut_out.swift")), f"{folder}/picture.png", f"{folder}/mask.png"], capture_output=True, text=True)
        if done.returncode:
            raise SystemExit(done.stderr[-1500:])
        mask = cv2.imread(f"{folder}/mask.png", 0).astype(np.float32) / 255
    return np.clip((mask - 0.12) / 0.8, 0, 1)


def paste(page, pic, mask, scale, x, y, line=11, colour=(242, 235, 219), sharp=1.0):
    """Puts somebody who was cut out onto a page like a sticker, with a line around them (0: none) and a soft shadow. x, y: where the upper left corner of pic lands.
    A body that the lower edge of the clip cuts off goes on below it and gets dark."""
    h = pic.shape[0]
    more = max(int(np.ceil((H - y) / scale)) - h + 14, 0) if mask[-20:].max() > 0.5 else 0  # the last rows of a clip are often not clean
    pic, mask = (np.pad(v[: h - 14 if more else h], ((0, more), *[(0, 0)] * (v.ndim - 1)), mode="edge") for v in (pic.astype(np.float32), mask))
    # near the edge the colours come from further inside, or the old background shines through
    deep = cv2.distanceTransform(np.pad((mask > 0.6).astype(np.uint8), ((0, 12), (0, 0)), mode="edge"), cv2.DIST_L2, 5)[:-12]
    inside, near = (deep > 3).astype(np.float32), pic
    for wide in (12, 2.5):  # the wide one fills what the narrow one does not reach
        w = cv2.GaussianBlur(inside, (0, 0), wide)[..., None]
        near = np.where(w > (0.02 if wide < 5 else 1e-4), cv2.GaussianBlur(pic * inside[..., None], (0, 0), wide) / np.maximum(w, 1e-4), near)
    t = np.clip((deep - 3) / 3.5, 0, 1)[..., None]
    m = np.float32([[scale, 0, x], [0, scale, y]])
    big = cv2.warpAffine(pic * t + near * (1 - t), m, (W, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
    much = (sharp * np.clip((cv2.warpAffine(deep, m, (W, H)) - 3.5) / 4, 0, 1))[..., None]
    big = np.clip(big * (1 + much) - cv2.GaussianBlur(big, (0, 0), 2.7 * FINE) * much, 0, 255)
    if more:
        big *= 1 - 0.75 * np.clip((np.arange(H) - (y + (h - 14) * scale - 110 * FINE)) / (240 * FINE), 0, 1)[:, None, None]
    wider = lambda v: np.pad(v, 60, mode="edge")  # so that the line does not bend at the edge of the page
    form = cv2.GaussianBlur(wider(np.clip(cv2.warpAffine(mask, m, (W, H), flags=cv2.INTER_CUBIC), 0, 1)), (0, 0), 8 * FINE)
    body = (form > 0.5).astype(np.uint8)
    around = cv2.dilate(body, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * round(line * FINE) + 1,) * 2)).astype(np.float32) if line else body * 0.0
    around = np.clip((cv2.GaussianBlur(around, (0, 0), 5 * FINE) - 0.5) * 6 + 0.5, 0, 1)
    shadow = cv2.GaussianBlur(cv2.dilate(body, np.ones((round(20 * FINE) + 1,) * 2)).astype(np.float32), (0, 0), 26 * FINE) * 0.7
    shadow, around, body = (v[60:-60, 60:-60, None] for v in (shadow, around, np.clip((form - 0.5) * 6 + 0.5, 0, 1)))
    page = page * (1 - shadow)
    page = page * (1 - around) + np.float32(colour) * around
    return page * (1 - body) + big * body


def dim(f, side, amount=0.55, reach=0.5):
    """Darkens one side so that cards and words stand out."""
    ramp = {"left": 1 - np.arange(W) / W / reach, "right": 1 - (W - np.arange(W)) / W / reach}.get(side)
    if ramp is None:
        ramp = {"top": 1 - np.arange(H) / H / reach, "bottom": 1 - (H - np.arange(H)) / H / reach}[side]
        f *= (1 - amount * np.clip(ramp, 0, 1) ** 1.3)[:, None, None]
    else:
        f *= (1 - amount * np.clip(ramp, 0, 1) ** 1.3)[None, :, None]
    return f


def glow(f, x, y, rx, ry, amount=0.22):
    """Lifts the light a little around the face."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    g = np.exp(-(((xx - x) / rx) ** 2 + ((yy - y) / ry) ** 2))[..., None]
    f += (255 - f) * g * amount * (f / 255)
    return f


def save(f, path):
    """Writes the thumbnail, its short side 1080."""
    f = np.clip(f + 0.5, 0, 255).astype(np.uint8)
    if FINE > 1:
        f = cv2.resize(f, (round(W / FINE), round(H / FINE)), interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(path), cv2.cvtColor(f, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 92])
