"""Pieces for thumbnails: one strong frame of a clip, a darker side for the words, light on a face, saving at 1920x1080.

Used by:  a short script of your own in the film folder; docs/tools.md has an example. Not run by itself.
          Cards and stamps come from picture/cards_and_subtitles.py.
Reads:    the clips; edit.py must be finished, because the colours come from picture/render_film.py. Needs FILM.
Limits:   wide films, at full size (not with ROUGH). frame() takes only 1920x1080 clips and does not correct HDR.
"""
import subprocess

import cv2
import numpy as np

from agentic_studio.footage import clip_camera as camera
from agentic_studio.picture import render_film as render

W, H = 2560, 1440


def frame(clip, second, x, y, zoom, sharp=0.9):
    """One frame of a clip, cut to the wanted part, enlarged and graded a little stronger than the film."""
    r = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-ss", str(second), "-i", str(camera.source(clip)), "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
    pic = np.frombuffer(r, np.uint8).reshape(1080, 1920, 3)
    w, h = 1920 / zoom, 1080 / zoom
    x0, y0 = np.clip(x * 1920 - w / 2, 0, 1920 - w), np.clip(y * 1080 - h / 2, 0, 1080 - h)
    m = np.array([[W / w, 0, -x0 * W / w], [0, H / h, -y0 * H / h]])
    big = cv2.warpAffine(pic, m, (W, H), flags=cv2.INTER_LANCZOS4)
    soft = cv2.GaussianBlur(big, (0, 0), 3.2)
    big = np.clip(big.astype(np.float32) * (1 + sharp) - soft.astype(np.float32) * sharp, 0, 255).astype(np.uint8)
    return render.base(big, 1.16).astype(np.float32)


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
    cv2.imwrite(str(path), cv2.cvtColor(cv2.resize(np.clip(f, 0, 255).astype(np.uint8), (1920, 1080), interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 92])
