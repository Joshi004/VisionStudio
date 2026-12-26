"""Sticks a picture onto something that moves in a clip: a print on somebody's back, a label on a box, a word on an umbrella. It moves, bends and blurs with it and takes its light and folds.

When:     lettering should be a part of the scene instead of lying on top of it. For lines of a real flat sign, use the marker of shot().
          With hide=True instead of a file it does the opposite: the cloth around it grows over a small thing, for example a logo that disturbs.
Used by:  picture/render_film.py for shot(..., stick=...) in edit.py; docs/timeline.md has the options. Not run by itself: look at the
          result with `render_film still`.
Reads:    the clip, and a picture with a see-through background from the film's folder.
Writes:   work/move/stick_*.npy (where the thing goes), kept until the clip, the outline or the seconds change.
How:      the pattern of the cloth inside the outline is followed from one picture of the clip to the next, and every step is corrected
          against the first one, so that the print does not slide away. It works for a few seconds in which the thing stays in view and
          nobody passes in front of it: the print would lie on top of that person.
"""
import hashlib

import cv2
import numpy as np
from PIL import Image

from agentic_studio.footage.clip_camera import H, W, rate, read, size
from agentic_studio.project.film_folder import FILM, WORK

S = min(W, H) / 1080  # the sizes of blurs below are meant for a short side of 1080


def moved(points, m):
    return cv2.perspectiveTransform(np.float32(points)[None], np.float64(m))[0]


def follow(clip, ref, outline, place, first, last):
    """For every picture of the clip from `first` to `last`: where the four corners of the print are, in pixels of the clip."""
    a, b = min(first, ref), max(last, ref)
    key = hashlib.sha256(repr((ref, outline, place, first, last)).encode()).hexdigest()[:12]
    store = WORK / f"move/stick_{clip}_{key}.npy"
    if store.exists():
        return np.load(store)
    w, h = size(clip)
    even = cv2.createCLAHE(4.0, (12, 8))  # brings out the pattern of dark cloth
    grey = [even.apply(cv2.GaussianBlur(cv2.cvtColor(p, cv2.COLOR_RGB2GRAY), (0, 0), 1.4)) for p in read(clip, a, b - a + 1)]
    outline, place, r = np.float32(outline), np.float32(place), min(ref - a, len(grey) - 1)
    x0, y0 = np.maximum(np.floor(outline.min(0)).astype(int), 0)
    x1, y1 = np.minimum(np.ceil(outline.max(0)).astype(int), (w, h))
    to_part = np.array([[1, 0, x0], [0, 1, y0], [0, 0, 1]], np.float64)
    model, inside = grey[r][y0:y1, x0:x1], np.zeros((y1 - y0, x1 - x0), np.uint8)
    cv2.fillPoly(inside, [np.round(outline - [x0, y0]).astype(np.int32)], 255)

    def alike(m, k):
        """How well the thing in picture k, moved back, looks like the thing in the first one (1 = the same)."""
        back = cv2.warpAffine(grey[k], (m @ to_part)[:2], model.shape[::-1], flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
        return float(np.corrcoef(model[inside > 0].astype(float), back[inside > 0].astype(float))[0, 1])

    way, match = {r: np.eye(3)}, {r: 1.0}
    for step in (1, -1):
        k = r
        while 0 <= k + step < len(grey):
            n, seen = k + step, np.zeros((h, w), np.uint8)
            cv2.fillPoly(seen, [np.round(moved(outline, way[k])).astype(np.int32)], 255)
            guess = way[k]
            p = cv2.goodFeaturesToTrack(grey[k], 260, 0.002, 7, mask=seen)
            if p is not None and len(p) > 8:
                q, ok, _ = cv2.calcOpticalFlowPyrLK(grey[k], grey[n], p, None, winSize=(31, 31), maxLevel=4)
                ok = ok.ravel() == 1
                m, _ = cv2.estimateAffinePartial2D(p[ok], q[ok], method=cv2.RANSAC, ransacReprojThreshold=1.5) if ok.sum() > 8 else (None, None)
                guess = np.vstack([m, [0, 0, 1]]) @ way[k] if m is not None else guess
            good = alike(guess, n)
            try:  # against the first picture, so that small errors do not add up
                _, m = cv2.findTransformECC(model, grey[n], np.float32((guess @ to_part)[:2]), cv2.MOTION_AFFINE, (3, 60, 1e-5), inside, 5)
                m, _ = cv2.estimateAffinePartial2D(place, moved(place, np.vstack([m, [0, 0, 1]]) @ np.linalg.inv(to_part)), method=cv2.LMEDS)
                fine = np.vstack([m, [0, 0, 1]])
                better = alike(fine, n)
                if better >= good - 0.003 and np.abs(moved(place, fine) - moved(place, guess)).max() < 14:
                    guess, good = fine, better
            except cv2.error:
                pass
            way[n], match[n], k = guess, good, n
    weak = [round((a + k) / rate(clip), 2) for k in sorted(match) if match[k] < 0.5 and first <= a + k <= last]
    if weak:
        print(f"stick on {clip}: hard to follow from {weak[0]} to {weak[-1]} s of the clip ({len(weak)} pictures), look at these")
    out = np.array([moved(place, way[min(k - a, len(grey) - 1)]) for k in range(first, last + 1)])
    store.parent.mkdir(parents=True, exist_ok=True)
    np.save(store, out)
    return out


class Stuck:
    """One picture on one moving thing, for all pictures of a shot. when: the picture of the clip that each picture of the film shows."""

    def __init__(self, shot, spec, when):
        clip, r = shot["clip"], rate(shot["clip"])
        self.spec, first, last = spec, int(min(when)), int(np.ceil(max(when)))
        path = follow(clip, round(spec["ref"] * r), spec["on"], spec["place"], first, last)
        at = np.arange(first, last + 1)
        between = lambda v: np.stack([np.interp(when, at, v[:, i]) for i in range(v.shape[1])], 1)
        self.corners = between(path.reshape(len(path), 8)).reshape(-1, 4, 2)
        middle = path.mean(1)
        self.speed = between(np.gradient(middle, axis=0) if len(path) > 1 else middle * 0)
        self.art = None
        if not spec.get("hide"):
            art = np.asarray(Image.open(FILM / spec["file"]).convert("RGBA"), np.float32) / 255
            art[..., :3] *= art[..., 3:]
            self.art = art

    def __call__(self, f, m, k, t):
        """f: a picture of the film, m: from the clip to the screen, k: its number in the shot, t: film second."""
        spec = self.spec
        if t < spec.get("since", -1):
            return f
        quad = moved(self.corners[k], m)
        smear = self.speed[k] * np.sqrt(abs(np.linalg.det(m[:2, :2]))) * 0.45  # as far as a thing moves while a phone takes one picture
        edge = int(120 * S)
        x0, y0 = np.maximum(np.floor(quad.min(0)).astype(int) - edge, 0)
        x1, y1 = np.minimum(np.ceil(quad.max(0)).astype(int) + edge, (W, H))
        if x1 - x0 < 8 or y1 - y0 < 8:
            return f
        part = f[y0:y1, x0:x1].astype(np.float32) / 255
        h, w = part.shape[:2]
        if self.art is None:
            spot = np.zeros((h, w), np.uint8)
            cv2.fillConvexPoly(spot, np.round(quad - [x0, y0]).astype(np.int32), 255)
            wider = lambda by: cv2.dilate(spot, np.ones((2 * round(by * S) + 1,) * 2, np.uint8))
            cloth = cv2.GaussianBlur(cv2.inpaint(np.clip(part * 255 + 0.5, 0, 255).astype(np.uint8), wider(9), 4, cv2.INPAINT_TELEA), (0, 0), 2.5 * S).astype(np.float32) / 255
            soft = cv2.GaussianBlur(wider(4), (0, 0), 2.0 * S)[..., None].astype(np.float32) / 255
            return self.back(f, part * (1 - soft) + cloth * soft, x0, y0)
        grey = cv2.cvtColor(part, cv2.COLOR_RGB2GRAY)
        # folds: where the cloth is darker or brighter than around it, the print is too
        folds = np.clip((cv2.GaussianBlur(grey, (0, 0), 2.2 * S) + 0.02) / (cv2.GaussianBlur(grey, (0, 0), 38 * S) + 0.02), 0.45, 1.22) ** spec.get("folds", 0.5)
        art, wide = self.art, max(np.hypot(*(quad[1] - quad[0])), np.hypot(*(quad[2] - quad[3])), 4)
        if wide < 0.8 * art.shape[1]:
            art = cv2.resize(art, None, fx=wide / art.shape[1], fy=wide / art.shape[1], interpolation=cv2.INTER_AREA)
        ah, aw = art.shape[:2]
        lay = cv2.warpPerspective(art, cv2.getPerspectiveTransform(np.float32([[0, 0], [aw, 0], [aw, ah], [0, ah]]), np.float32(quad - [x0, y0])), (w, h), flags=cv2.INTER_CUBIC)
        # bend: the lines of the print run a little uphill and downhill over the folds
        calm = cv2.GaussianBlur(grey, (0, 0), 5 * S)
        xx, yy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
        far = 20 * S * spec.get("bend", 1.2)
        lay = cv2.remap(lay, xx + cv2.Sobel(calm, cv2.CV_32F, 1, 0) * far, yy + cv2.Sobel(calm, cv2.CV_32F, 0, 1) * far, cv2.INTER_LINEAR)
        lay = np.clip(cv2.GaussianBlur(lay, (0, 0), 0.8 * S), 0, 1) * 0.95
        n = int(np.ceil(np.hypot(*smear)))
        if n >= 3:  # the thing is blurred by its movement, so the print is too
            n |= 1
            line, c, u = np.zeros((n, n), np.float32), (n - 1) / 2, smear / np.hypot(*smear)
            cv2.line(line, tuple(int(round(c - v * c)) for v in u), tuple(int(round(c + v * c)) for v in u), 1.0, 1)
            lay = cv2.filter2D(lay, -1, line / line.sum())
        ink, cover = lay[..., :3] * np.float32(spec.get("light", (0.88, 0.88, 0.88))) * folds[..., None], lay[..., 3:]
        dark = 0.10 * np.clip(1 - lay[..., :3].max(2, keepdims=True) / np.maximum(cover, 1e-3), 0, 1) * cover  # dark ink lets a little of the cloth through
        return self.back(f, part * (1 - cover + dark) + ink, x0, y0)

    @staticmethod
    def back(f, part, x0, y0):
        out, done = f.copy(), np.clip(part, 0, 1) * 255
        out[y0: y0 + part.shape[0], x0: x0 + part.shape[1]] = done if f.dtype != np.uint8 else done + 0.5
        return out
