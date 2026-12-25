"""Cuts the narration recording into the lines the film uses, restores a natural tone and tightens the pauses.

When:     after speech/transcribe.py, once LINES in film.py names the lines. Run it again after speech/align_words.py, and after every change of LINES.
Run:      uv run python -m agentic_studio.speech.cut_narration
Reads:    RECORDING, LINES, JOIN and REPAIR of film.py; work/words.json; work/words_fine.json when it exists. Needs FILM.
Writes:   work/vo/<line>.wav (one file for every line, all equally loud) and work/vo/lines.json
          (length of each line, what is kept before it, and when every word is heard).
Note:     only the first channel of the recording is used. JOIN: {word number: second} fixes a cut between two words that touch.
          REPAIR: {line: [(from, to, dB)]} lifts soft sounds, in seconds of the line's own file.
"""
import json
import subprocess

import numpy as np
from pedalboard import Compressor, HighpassFilter, Pedalboard, PeakFilter
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter, fftconvolve, firwin2, sosfiltfilt, welch

from agentic_studio.project.film_folder import WORK, film, setting

SR = 48000
WORDS = json.loads((WORK / "words.json").read_text())  # from speech/transcribe.py
FINE = WORK / "words_fine.json"  # exact word times from speech/align_words.py: those of the recogniser are up to 0.3 s off, which lets the next word in
if FINE.exists():
    for number, (start, end) in json.loads(FINE.read_text()).items():
        WORDS[int(number)].update(start=start, end=end)
LINES = film.LINES  # name: first word, last word, longest pause left inside the line (None keeps the pauses as spoken)
raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", str(film.RECORDING), "-af", "pan=mono|c0=c0", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
dry = np.frombuffer(raw, "<f4").astype(np.float64)

# ---- tone: the recording loses its top end, so it is brought back towards the balance of normal speech, never above what the noise allows
f, frames = np.fft.rfftfreq(4096, 1 / SR), dry[: len(dry) // 480 * 480].reshape(-1, 480)
e = 10 * np.log10((frames**2).mean(1) + 1e-14)
speech = dry[: len(e) * 480][np.repeat(e > np.percentile(e, 60), 480)]
_, have = welch(speech, SR, nperseg=4096)
mid = [100, 220, 450, 800, 1260, 2000, 2800, 3550, 4470, 5600, 7100, 8900, 11200, 14100]
want = np.array([-4, -1, 0, -6, -11.5, -16, -18.5, -21.5, -24.5, -27.5, -31, -34.5, -39, -46], float)
edge = [80, 160, 315, 630, 1000, 1600, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000]
got = np.array([10 * np.log10(have[(f >= a) & (f < b)].mean()) for a, b in zip(edge, edge[1:])])
got -= got[2]
lift = np.clip((want - got) * 0.85, -5, 17)
curve = np.interp(np.log(np.maximum(f, 1)), np.log(mid), lift)
curve[f < 60] = -30
taps = firwin2(2049, f / (SR / 2), 10 ** (curve / 20))
wet = fftconvolve(dry, taps, "same")


def deess(x):
    """Holds back only the sharp s and t sounds."""
    high = sosfiltfilt(butter(4, [4800, 11000], "band", fs=SR, output="sos"), x)
    body = sosfiltfilt(butter(4, [200, 3500], "band", fs=SR, output="sos"), x)
    eh, eb = (np.sqrt(uniform_filter1d(v**2, int(0.006 * SR)) + 1e-14) for v in (high, body))
    limit = np.maximum(np.sqrt(uniform_filter1d(body**2, int(0.35 * SR))) * 0.30, 1e-5)
    cut = np.minimum(1, (limit / np.maximum(eh, 1e-9)) ** 0.75)
    return x - high * (1 - uniform_filter1d(cut, int(0.004 * SR)))


wet = deess(wet)
wet *= 10 ** ((-20 - 10 * np.log10(np.mean(wet[: len(e) * 480][np.repeat(e > np.percentile(e, 60), 480)] ** 2))) / 20)
board = Pedalboard([HighpassFilter(72), PeakFilter(260, -1.5, 0.9), Compressor(-21, 2.6, 6, 130), PeakFilter(3100, 1.2, 0.8)])
wet = board(wet.astype(np.float32), SR).astype(np.float64)

HOP = 96
level = 10 * np.log10(np.convolve(wet**2, np.ones(480) / 480, "same")[::HOP] + 1e-12)
top = np.percentile(level, 90)
VOICED, HISS = top - 17, top - 33
at = lambda t: int(t * SR / HOP)


JOIN = setting("JOIN", {})  # word number: second of the cut after it, where two words touch and the quietest point is the wrong one


def quiet(n):
    """The quietest point between word n and the next one. No cut ever goes past it."""
    if n < 0:
        return 0
    if n in JOIN:
        return at(JOIN[n])
    if n + 1 >= len(WORDS):
        return at(WORDS[n]["end"] + 0.4)
    i, j = at(WORDS[n]["end"]), max(at(WORDS[n + 1]["start"]), at(WORDS[n]["end"]) + 1)
    soft = np.convolve(level[max(i - 5, 0): j + 5], np.ones(7) / 7, "same")[min(i, 5): min(i, 5) + j - i]
    return i + int(np.argmin(soft))


def word_end(n):
    if n in JOIN:
        return JOIN[n]
    i, stop = at(WORDS[n]["end"]), quiet(n)
    loud = np.flatnonzero(level[i: min(stop, i + at(0.16))] > VOICED)
    i += loud[-1] if len(loud) else 0
    while i < stop and level[i] > HISS and i * HOP / SR < WORDS[n]["end"] + 0.3:
        i += 1
    return i * HOP / SR


def word_start(n):
    if n - 1 in JOIN:
        return JOIN[n - 1]
    i, low = at(WORDS[n]["start"]), quiet(n - 1)
    while i > low and level[i] > HISS and i * HOP / SR > WORDS[n]["start"] - 0.16:
        i -= 1
    return i * HOP / SR


LEAD, TAIL = 0.12, 0.15  # soft first and last letters lie below the hiss: this much is kept around a line, as far as no other word is there


def free_before(n):
    """The pause before word n: back to the quietest point, or further if the word before ended long ago."""
    a = word_start(n)
    return 0.0 if n - 1 in JOIN else float(np.clip(max(a - quiet(n - 1) * HOP / SR, a - word_end(n - 1) - 0.06 if n else a), 0, LEAD))


def free_after(n, b):
    far = word_start(n + 1) - 0.06 if n + 1 < len(WORDS) else b + TAIL
    return 0.0 if n in JOIN else float(np.clip(max(quiet(n) * HOP / SR, far) - b, 0, TAIL))


def cut(first, last, pause):
    """The line as pieces of sound, when each word is heard, and how much is kept before the first and after the last word."""
    parts, words, now, a = [], [], 0.0, word_start(first)
    lead, tail_end = free_before(first), 0.0
    for n in range(first, last + 1):
        words.append([WORDS[n]["word"], round(now + max(WORDS[n]["start"] - a, 0), 3), round(now + WORDS[n]["end"] - a, 3)])
        if n == last:
            b = min(word_end(n) + 0.05, max(quiet(n) * HOP / SR, word_end(n)))
            tail_end = free_after(n, b)
        else:
            done, begins = word_end(n), word_start(n + 1)
            if pause is None or begins - done <= pause + 0.03:
                continue
            tail = min(pause * 0.6, begins - done)
            b = done + tail
        before, after = lead if not parts else 0.0, tail_end if n == last else 0.0
        seg = wet[int((a - before) * SR): int((b + after) * SR)].copy()
        tight = n == last and n + 1 < len(WORDS) and WORDS[n + 1]["start"] - WORDS[n]["end"] < 0.12
        i, o = int(max(0.004, before * 0.6) * SR), int(max(min(0.025 if tight else 0.06, b - a), after * 0.8) * SR)
        seg[:i] *= np.linspace(0, 1, i)
        seg[-o:] *= np.linspace(1, 0, o) ** 1.4
        parts.append(seg)
        now += len(seg) / SR - before - after
        if n < last:
            a = begins - (pause - tail)
    return np.concatenate(parts), words, lead, now


def raised(x, a, b, db, soft=0.012):
    return x * 10 ** (np.interp(np.arange(len(x)) / SR, [a - soft, a, b, b + soft], [0, db, db, 0]) / 20)


REPAIR = setting("REPAIR", {})  # soft sounds to lift, times inside the line's own file. name: [(from, to, dB), ...]


if __name__ == "__main__":
    print("tone lift dB:", dict(zip(mid, lift.round(1))))
    (WORK / "vo").mkdir(exist_ok=True)
    out, total = {}, 0
    for name, (first, last, pause) in LINES.items():
        x, words, lead, core = cut(first, last, pause)
        x *= 10 ** ((-18.5 - 10 * np.log10(np.mean(x[np.abs(x) > 0.02] ** 2) + 1e-12)) / 20)  # every line equally loud
        for a, b, db in REPAIR.get(name, []):
            x = raised(x, a, b, db)
        subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "pcm_s24le", str(WORK / f"vo/{name}.wav")], input=np.clip(x, -0.98, 0.98).astype("<f4").tobytes(), check=True)
        out[name] = {"long": round(core, 3), "lead": round(lead, 4), "words": words}  # times count from the first word, the file starts "lead" earlier
        total += core
        print(f"{name:10s} {core:5.2f}  +{lead:.2f} +{len(x) / SR - core - lead:.2f}  {' '.join(w[0] for w in words)}")
    (WORK / "vo/lines.json").write_text(json.dumps(out, indent=0))
    print(f"all lines together: {total:.1f} s")
