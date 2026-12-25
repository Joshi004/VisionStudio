"""Puts many small pictures of a clip or film on one sheet, each with its time.

When:     to get to know footage without watching it, or to look for something that must not be seen in the finished film.
Run:      uv run python -m agentic_studio.footage.contact_sheet <video> <out.jpg> [from] [to] [seconds between pictures] [columns] [width of one picture]
          Without the last five: the whole video, one picture every 2 s, 6 columns, 320 pixels wide.
Reads:    the video (full path). Works on any file; no film folder needed.
Writes:   the sheet.
Note:     HDR clips are not colour corrected here, only in the film.
"""
import sys

import cv2
import numpy as np

video, out = sys.argv[1:3]
clip = cv2.VideoCapture(video)
fps, count = clip.get(cv2.CAP_PROP_FPS), int(clip.get(cv2.CAP_PROP_FRAME_COUNT))
a, b, step, cols, w = (float(v) for v in (sys.argv[3:8] + ["0", str(count / fps), "2", "6", "320"][len(sys.argv) - 3:]))
cols, w = int(cols), int(w)
h = int(w * clip.get(cv2.CAP_PROP_FRAME_HEIGHT) / clip.get(cv2.CAP_PROP_FRAME_WIDTH))
want = {int(round(t * fps)): k for k, t in enumerate(np.arange(a, b, step)) if round(t * fps) < count}
sheet = np.full((-(-len(want) // cols) * (h + 4), cols * (w + 4), 3), 18, np.uint8)
at = min(want)
clip.set(cv2.CAP_PROP_POS_FRAMES, at)
while at <= max(want) and clip.grab():
    if at in want:
        pic, t = cv2.resize(clip.retrieve()[1], (w, h), interpolation=cv2.INTER_AREA), at / fps
        cv2.rectangle(pic, (0, 0), (62, 17), (0, 0, 0), -1)
        cv2.putText(pic, f"{int(t // 60)}:{t % 60:04.1f}", (4, 13), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (0, 255, 255), 1, cv2.LINE_AA)
        y, x = want[at] // cols * (h + 4), want[at] % cols * (w + 4)
        sheet[y: y + h, x: x + w] = pic
    at += 1
cv2.imwrite(out, sheet, [cv2.IMWRITE_JPEG_QUALITY, 90])
print(out, len(want), "pictures")
