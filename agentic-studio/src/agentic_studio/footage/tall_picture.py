"""Joins the frames of a tilting shot into one tall picture.

When:     so that a wide clip can fill an upright screen, or for scene(..., "picture") to move over something higher than one frame.
Run:      uv run python -m agentic_studio.footage.tall_picture <clip> <from> <to> <second whose view it keeps> <out.png>
Reads:    the clip (any part of its name, from CLIPS of film.py). Needs FILM.
Writes:   the picture. Corners that no frame reached are filled in softly from what is beside them, so check them.
"""
import sys

import cv2
import numpy as np

from agentic_studio.footage.clip_camera import rate, read


def join(clip, start, end, keep):
    r = rate(clip)
    pics = [p.astype(np.uint16) * 257 for p in read(clip, round(start * r), round((end - start) * r))]
    grey = [cv2.cvtColor((p >> 8).astype(np.uint8), cv2.COLOR_RGB2GRAY) for p in pics]
    to_first = [np.eye(3)]
    for a, b in zip(grey, grey[1:]):
        p = cv2.goodFeaturesToTrack(a, 1500, 0.005, 9)
        q, ok, _ = cv2.calcOpticalFlowPyrLK(a, b, p, None, winSize=(31, 31), maxLevel=5)
        ok = ok.ravel() == 1
        to_first.append(to_first[-1] @ cv2.findHomography(q[ok], p[ok], cv2.RANSAC, 2.0)[0])
    back = np.linalg.inv(to_first[int((keep - start) * r)])
    to_first = [back @ m for m in to_first]
    ph, pw = pics[0].shape[:2]
    box = np.float32([[0, 0], [pw, 0], [pw, ph], [0, ph]]).reshape(-1, 1, 2)
    edge = np.concatenate([cv2.perspectiveTransform(box, m) for m in to_first]).reshape(-1, 2)
    low, high = np.maximum(edge.min(0), [-700, -1600]), np.minimum(edge.max(0), [pw + 780, ph + 2120])
    w, h = (high - low).astype(int)
    move = np.array([[1, 0, -low[0]], [0, 1, -low[1]], [0, 0, 1.0]])
    middle = np.minimum(np.arange(ph), np.arange(ph)[::-1]) / (ph / 2)
    side = np.clip(np.minimum(np.arange(pw), np.arange(pw)[::-1]) / 120, 0.004, 1)
    weight = (np.clip(middle, 0.002, 1)[:, None] * side[None]).astype(np.float32)
    clear = np.array([cv2.Laplacian(g, cv2.CV_32F).var() for g in grey])
    clear = clear / np.array([clear[max(i - 8, 0): i + 9].max() for i in range(len(clear))])
    total, share = np.zeros((h, w, 3), np.float32), np.zeros((h, w), np.float32)
    for i in range(0, len(pics), 1):
        if clear[i] < 0.75:
            continue
        m = move @ to_first[i]
        v = cv2.warpPerspective(weight * clear[i] ** 2, m, (w, h)) ** 40
        total += cv2.warpPerspective(pics[i], m, (w, h), flags=cv2.INTER_CUBIC).astype(np.float32) * v[..., None]
        share += v
    seen = share > 1e-38
    picture = np.where(seen[..., None], total / np.maximum(share, 1e-38)[..., None], 0)
    # The corners no frame reached carry on the wall and floor beside them.
    seen = cv2.erode(seen.astype(np.uint8), np.ones((9, 9))) > 0
    small = cv2.resize(picture, None, fx=0.125, fy=0.125, interpolation=cv2.INTER_AREA)
    hole = cv2.dilate((cv2.resize(seen.astype(np.float32), (small.shape[1], small.shape[0]), interpolation=cv2.INTER_AREA) < 0.99).astype(np.uint8), np.ones((3, 3)))
    filled = cv2.inpaint((small / 257).clip(0, 255).astype(np.uint8), hole, 5, cv2.INPAINT_TELEA).astype(np.float32) * 257
    filled = np.where(hole[..., None] > 0, cv2.GaussianBlur(filled, (0, 0), 5), filled)
    filled = cv2.resize(filled, (w, h), interpolation=cv2.INTER_CUBIC) + np.random.default_rng(1).normal(0, 500, (h, w, 1)).astype(np.float32)
    soft = cv2.GaussianBlur(cv2.erode(seen.astype(np.float32), np.ones((25, 25))), (0, 0), 8)[..., None]
    return (picture * soft + filled * (1 - soft)).clip(0, 65535).astype(np.uint16)


if __name__ == "__main__":
    clip, start, end, keep, out = sys.argv[1], *map(float, sys.argv[2:5]), sys.argv[5]
    pic = join(clip, start, end, keep)
    cv2.imwrite(out, pic[..., ::-1])
    print(out, pic.shape)
