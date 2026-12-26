"""Puts many small pictures of a clip or film on one sheet, each with its time.

When:     to get to know footage without watching it, or to look through a finished film.
Run:      uv run python -m agentic_studio.footage.contact_sheet <video> <out.jpg> [from] [to] [seconds between pictures] [columns] [width of one picture]
          Without the last five: the whole video, one picture every 2 s, 6 columns, 320 pixels wide.
Reads:    the video (full path). Works on any file; no film folder needed.
Writes:   the sheet.
Note:     HDR clips are not colour corrected here, only in the film.
"""
import subprocess
import sys

import cv2
import numpy as np

video, out = sys.argv[1:3]
about = ["ffprobe", "-v", "error", "-select_streams", "V:0", "-show_entries", "format=duration", "-of", "csv=p=0", video]
long = float(subprocess.run(about, capture_output=True, text=True, check=True).stdout)
a, b, step, cols, w = (float(v) for v in (sys.argv[3:8] + ["0", str(long), "2", "6", "320"][len(sys.argv) - 3:]))
cols, w, times = int(cols), int(w), np.arange(a, min(b, long), step)
clip = cv2.VideoCapture(video)
h = int(w * clip.get(cv2.CAP_PROP_FRAME_HEIGHT) / clip.get(cv2.CAP_PROP_FRAME_WIDTH))
sheet = np.full((-(-len(times) // cols) * (h + 4), cols * (w + 4), 3), 18, np.uint8)
# ffmpeg picks the pictures by their real time. Counting them is wrong by half a second in phone clips that change between 24 and 30 pictures a second.
pick = f"fps=1000/{round(step * 1000)}:start_time=0:round=up,scale={w}:{h}:flags=area"
ran = subprocess.Popen(["ffmpeg", "-v", "error", "-nostdin", "-ss", str(a), "-i", video, "-map", "0:V:0", "-vf", pick, "-frames:v", str(len(times)), "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE)
for k, t in enumerate(times):
    raw = ran.stdout.read(w * h * 3)
    if len(raw) < w * h * 3:  # the picture ends before the sound
        break
    pic = np.frombuffer(raw, np.uint8).reshape(h, w, 3).copy()
    cv2.rectangle(pic, (0, 0), (62, 17), (0, 0, 0), -1)
    cv2.putText(pic, f"{int(t // 60)}:{t % 60:04.1f}", (4, 13), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (0, 255, 255), 1, cv2.LINE_AA)
    y, x = k // cols * (h + 4), k % cols * (w + 4)
    sheet[y: y + h, x: x + w] = pic
cv2.imwrite(out, sheet, [cv2.IMWRITE_JPEG_QUALITY, 90])
print(out, len(times), "pictures")
