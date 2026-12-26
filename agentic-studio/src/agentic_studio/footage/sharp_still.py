"""Makes a sharp still of something small, such as a sign, by lining up 40 neighbouring frames and averaging them on a finer grid.

When:     something in the picture must be readable but one frame is too soft. The detail is real: nothing is drawn or guessed.
Run:      uv run python -m agentic_studio.footage.sharp_still <clip> <second> <x0> <y0> <x1> <y1> <out.png>
          The box is in 1920x1080 pixels, or 1080x1920 for a clip filmed upright; the 40 frames start at that second.
Reads:    the clip (any part of its name, from CLIPS of film.py). Needs FILM.
Writes:   the picture, three times the size of the box.
Note:     the box needs a flat thing with visible texture. Too few matching frames and it stops with an error: move the second or enlarge the box.
"""
import sys

import cv2
import numpy as np

from agentic_studio.footage import clip_camera as camera

UP, COUNT, REF = 3, 40, 20
CLIP, OUT = sys.argv[1], sys.argv[7]
FIRST = int(float(sys.argv[2]) * camera.rate(CLIP))
frames = [f.copy() for f in camera.read(CLIP, FIRST, COUNT)]
ref = frames[REF]
box = np.array([int(v) for v in sys.argv[3:7]])
part = lambda im: im[box[1]:box[3], box[0]:box[2]]
grey = lambda im: cv2.cvtColor(part(im), cv2.COLOR_RGB2GRAY)
sharp = [cv2.Laplacian(grey(f), cv2.CV_64F).var() for f in frames]
g0 = grey(ref)
p0 = cv2.goodFeaturesToTrack(g0, 900, 0.005, 6)
w, h = (box[2] - box[0]) * UP, (box[3] - box[1]) * UP
total, weight, used = np.zeros((h, w, 3), np.float64), np.zeros((h, w, 1), np.float64), 0
big = np.array([[UP, 0, (UP - 1) / 2], [0, UP, (UP - 1) / 2], [0, 0, 1.0]])
stack = []
for f, s in zip(frames, sharp):
    if s < 0.55 * max(sharp):
        continue
    g = grey(f)
    p1, ok, _ = cv2.calcOpticalFlowPyrLK(g0, g, p0, None, winSize=(21, 21), maxLevel=4, criteria=(3, 60, 0.001))
    ok = ok.ravel() == 1
    m, good = cv2.findHomography(p1[ok], p0[ok], cv2.RANSAC, 0.6)
    if m is None or good.sum() < 120:
        continue
    warp = cv2.warpPerspective(part(f), big @ m, (w, h), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    stack.append((s / max(sharp), warp))
    used += 1
mean = sum(s * x for s, x in stack) / sum(s for s, _ in stack)
for s, x in stack:  # a second pass ignores pixels where something moved
    k = s * np.exp(-((np.abs(x - mean).max(2, keepdims=True) / 28) ** 2))
    total += k * x
    weight += k
out = total / np.maximum(weight, 1e-3)
out = np.where(weight > 0.4, out, mean).astype(np.float32)
soft = cv2.GaussianBlur(out, (0, 0), 2.2)
out = out + 1.5 * (out - soft)
out = out + 0.35 * (out - cv2.GaussianBlur(out, (0, 0), 9))
cv2.imwrite(OUT, cv2.cvtColor(np.clip(out, 0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR))
print("frames used:", used, "of", COUNT, " picture:", (w, h))
