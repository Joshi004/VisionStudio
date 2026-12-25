"""Checks a finished film: size, steady speed, black or frozen pictures, loudness.

When:     on every file before it is handed over, after picture and sound were joined.
Run:      uv run python -m agentic_studio.delivery.check_film <film.mp4>
Reads:    the film (full path). Works on any video; no film folder needed.
Writes:   nothing, it prints the result.
Note:     it does not hear words. Also run speech/transcribe.py on the finished film and compare it with the text.
"""
import json
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

FILE = sys.argv[1]
run = lambda *c: subprocess.run(c, capture_output=True, text=True)


def steps():
    t = sorted(int(x) for x in run("ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts", "-of", "csv=p=0", FILE).stdout.replace(",", "").split())
    return f"steps between pictures: {sorted({b - a for a, b in zip(t, t[1:])})} (one value = steady), {len(t)} pictures"


def pictures():
    log = run("ffmpeg", "-nostdin", "-v", "info", "-i", FILE, "-an", "-vf", "scale=640:-2,blackdetect=d=0.1:pix_th=0.06,freezedetect=n=0.0006:d=0.4", "-f", "null", "-").stderr
    return "\n".join(x.split("] ")[-1] for x in log.splitlines() if "black_start" in x or "freeze_" in x or "rror" in x) or "no black and no frozen pictures"


def sound():
    log = run("ffmpeg", "-nostdin", "-v", "info", "-i", FILE, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-").stderr
    return "sound: " + " ".join(re.findall(r"(?:I:|LRA:|Peak:)\s+[-\d.]+ \w+", log[log.rfind("Summary"):])) + "  (YouTube wants about -14 LUFS, peak below -1)"


info = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", FILE).stdout)
for s in info["streams"]:
    print({k: s[k] for k in ("codec_name", "width", "height", "pix_fmt", "avg_frame_rate", "duration", "color_space", "sample_rate", "channels") if k in s})
print(f"{int(info['format']['size']) / 1e6:.0f} MB, {info['format']['duration']} s")
with ThreadPoolExecutor(3) as pool:
    print(*pool.map(lambda f: f(), (steps, pictures, sound)), sep="\n")
