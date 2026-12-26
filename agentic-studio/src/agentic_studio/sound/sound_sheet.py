"""Turns any sound into a picture and a short list of facts: beat and bars, where the music stops or changes, where somebody talks or sings and whether the music covers it, and how it ends.

When:     you cannot hear, and need to know a song, a clip or an effect, compare takes, or check the sound of a film.
Run:      uv run python -m agentic_studio.sound.sound_sheet <song, clip or film> <out.jpg> [from] [to]
          uv run python -m agentic_studio.sound.sound_sheet <take 1> <take 2> <take 3> <out.jpg>     compares them: same scale, one under the other
          uv run python -m agentic_studio.sound.sound_sheet [from] [to]                             no file: the mix of the film being worked on (needs FILM)
Reads:    sounds and videos of any format (full paths). Without one: edit.py, and work/sound.wav, voice_only.wav and rest_only.wav from sound/mix_sound.py.
Writes:   the picture, further pages as <out>_2.jpg, <out>_3.jpg; for the film work/sound_sheet.jpg. Prints the list.
Needs:    the "voices" and "music" extras. The first run downloads its models (about 0.5 GB).
Used by:  sound/make_sounds.py takes look(), tell() and draw() for its takes.
Note:     all times are seconds of the file, also when only a part of it is looked at.
"""
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from functools import cache
from pathlib import Path

import numpy as np
import scipy  # loads its parts only when they are used

SR, STEP = 44100, 441  # everything is measured 100 times a second
ROWS = np.geomspace(40, 14000, 97)  # Hz: where the 96 rows of tones begin and end
CLEAR = slice(33, 77)  # the rows from 300 to 4400 Hz, which make words clear
SHORT = 10  # seconds. Up to here a file is an effect: its hits are listed, and it is not taken apart into voice, drums and bass
AROUND = 12  # seconds before and after a part that are heard as well, because beat and voice are only clear with what is around them
LONGEST = 900  # seconds that are looked at in one go


def hear(path, a, b):
    """The sound of a file from second a to b, two channels."""
    from agentic_studio.speech.separate_voices import read

    try:
        return read(path, a, b)
    except subprocess.CalledProcessError:
        raise SystemExit(f"{path}: " + ("ffmpeg finds no sound in it" if Path(path).is_file() else "there is no such file")) from None


def tones(x, size=2048):
    """How strong each row of tones is, 100 times a second, weighted the way loudness is measured."""
    import pyloudnorm
    import torch

    edges, k, window = ROWS * size / SR, np.arange(size // 2 + 1), torch.hann_window(size, device="mps")
    share = np.clip(np.minimum(edges[1:, None], k + 0.5) - np.maximum(edges[:-1, None], k - 0.5), 0, 1)  # what belongs to which row
    for f in pyloudnorm.Meter(SR)._filters.values():
        share = share * np.abs(scipy.signal.freqz(f.b, f.a, k * SR / size, fs=SR)[1]) ** 2
    s = torch.stft(torch.from_numpy(x).to("mps"), size, STEP, window=window, return_complex=True, pad_mode="constant")
    power = s.abs().square().sum(0)[:, : x.shape[1] // STEP] * 2 / (size * float(window.square().sum()))
    return (torch.from_numpy(share.astype(np.float32)).to("mps") @ power).cpu().numpy()


def smooth(v, seconds):
    return scipy.ndimage.uniform_filter1d(v, max(round(seconds * 100), 1), axis=-1)


def lufs(power):
    return 10 * np.log10(np.maximum(power, 1e-12)) - 0.691


def runs(on, shortest=0.0, gap=0.0):
    """Stretches in which something is true, as (from, to) in seconds. Gaps shorter than `gap` are closed first, then what is shorter than `shortest` is left out."""
    edges = np.flatnonzero(np.diff(np.r_[0, np.asarray(on, int), 0])).reshape(-1, 2) / 100
    new = np.r_[True, edges[1:, 0] - edges[:-1, 1] >= gap][: len(edges)]
    return [(a, b) for a, b in zip(edges[new, 0].tolist(), edges[np.roll(new, -1), 1].tolist()) if b - a >= shortest]


@cache
def once(load, *args, **more):
    """A model is loaded only once."""
    return load(*args, **more)


def mask(pairs, n):
    on = np.zeros(n, bool)
    for a, b in pairs:
        on[round(a * 100): round(b * 100)] = True
    return on


def different_letters(mono):
    """How many different letters a speech recogniser writes down in the 4 s around each moment: 8 to 20 for speech and singing in any language, up to 5 for instruments.
    Loudness alone is not enough: in 7 of 24 songs ordered without singing, an instrument ends up among the voices as loud as a singer."""
    import torch
    import torchaudio

    reader = once(torchaudio.pipelines.WAV2VEC2_ASR_BASE_960H.get_model).to("mps").eval()
    x = torchaudio.functional.resample(torch.from_numpy(mono).to("mps"), SR, 16000)
    x = torch.nn.functional.pad((x - x.mean()) / (x.std() + 1e-7), (0, 400))
    with torch.inference_mode():
        best = np.concatenate([reader(part[None])[0][0].argmax(-1).cpu().numpy() for part in x.split(20 * 16000) if len(part) >= 400])
    new = np.r_[True, best[1:] != best[:-1]]  # 50 a second; 0 is silence, 1 the gap between words
    kinds = sum(smooth(((best == c) & new).astype(float), 2.0) > 1e-9 for c in range(2, 29))  # 200 values are 4 s
    return np.interp(np.arange(len(mono) // STEP) / 2, np.arange(len(kinds)), kinds)


def talk(voice, rest=None, letters=None, sure=7):
    """Where somebody talks or sings loud enough to be noticed. Without letters, the sound is known to be nothing but voice."""
    level, clear = lufs(smooth(voice.sum(0), 0.05)), lambda p: lufs(smooth(p[CLEAR].sum(0), 0.4))
    on = level > max(np.percentile(level, 95) - 30, -58)
    if letters is None:
        return runs(on, 0.25, 0.7)
    ahead = clear(voice) - clear(rest)
    found = [(a, b, slice(round(a * 100), round(b * 100))) for a, b in runs(on & (ahead > -12) & (letters >= 4), 0.8, 0.7)]
    return [(a, b) for a, b, s in found if letters[s].max() >= sure and np.median(ahead[s]) > -6]


def covering(voice, rest, talking):
    """By how many dB the voice is louder than everything else in the tones that make words clear, in the second around every moment somebody talks."""
    v, r = (lufs(smooth(p[CLEAR].sum(0), 0.4)) for p in (voice, rest))
    on = mask(talking, len(v))
    on &= v > np.percentile(v[on], 95) - 22  # not in its pauses
    return np.where(on, smooth(np.where(on, np.clip(v - r, -20, 30), 0), 1) / np.maximum(smooth(on.astype(float), 1), 0.01), np.nan)


# ---- beat and bars ---------------------------------------------------------------------------------------------------------------


def beats_and_bars(mono, music, up):
    """The seconds of all beats in the music, and how sure the finder is that a bar begins on each. It sees 12 s at a time: with its usual 30 s it goes on counting after the tempo has changed."""
    import torch
    from beat_this.inference import Audio2Frames, split_predict_aggregate

    finder = once(Audio2Frames, "final0", device="mps")
    with torch.inference_mode():
        curves = split_predict_aggregate(finder.signal2spect(mono, SR), 600, 150, "keep_first", finder.model)
    beat, bar = (torch.sigmoid(curves[k].float()).cpu().numpy() for k in ("beat", "downbeat"))
    at = scipy.signal.find_peaks(beat, height=0.3, distance=7)[0]
    at = at[music[np.minimum(at * 2 + 3, len(music) - 1)]]
    near = np.clip(at[:, None] * 2 + np.arange(-8, 9), 0, len(up) - 1)  # to the strongest attack around it, because the finder is up to 80 ms early in some songs
    best = (up[near] * np.exp(-np.arange(-8, 9) ** 2 / 32)).argmax(1)
    return near[np.arange(len(at)), best] / 100 + 0.005, bar[np.clip(at[:, None] + [-1, 0, 1], 0, len(bar) - 1)].max(1)


def beside(t, p, t0):
    """How far each moment lies beside a line that beats every p seconds, counted from t0."""
    return (t - t0 + p / 2) % p - p / 2


def reach(points):
    """How many beats a line goes on: to where its points add up to most, but not across four beats in a row beside it."""
    total = np.r_[0, np.cumsum(points)]
    lost = np.maximum.accumulate(total) - total > 8
    return total[: lost.argmax() if lost.any() else None].argmax()


def straight(t, i):
    """A straight line through beat i and the next seven, carried on as long as beats lie on it: seconds from half beat to half beat, second of one of them, first and last beat, and what speaks for it.
    Half beats, because the finder slips to the off-beat now and then, counts twice as fast, or three beats as two."""
    steps = np.diff(t[i: i + 8])
    g, t0, a, b, before = steps[np.abs(steps / np.median(steps) - 1) < 0.1].mean(), t[i], i, i + 8, None
    g = g / 2 if g > 0.34 else g
    while before != (a, b):
        near = np.abs(beside(t[a:b], g, t0)) < 0.045
        if near.sum() < 7 or not 0.17 < g < 0.8:
            return None
        g, t0 = np.polyfit(np.round((t[a:b][near] - t0) / g), t[a:b][near], 1)
        points = np.where(np.abs(beside(t, g, t0)) < 0.045, 1, -2)
        before, a, b = (a, b), min(a, i - reach(points[:i][::-1])), max(b, i + reach(points[i:]))  # only grows, so that it comes to an end
    return g, t0, a, b, points[a:b].sum()


def in_bars(t, sure, g, t0):
    """A line of beats as the list and other tools use it, or nothing when too many of its beats are missing. sure: how sure a bar begins on each."""
    near = np.abs(beside(t, g, t0)) < 0.045
    n, sure = np.round((t[near] - t0) / g).astype(int), sure[near]
    fits = lambda m, q: 2 * np.sum(n % m == q) / (len(n) + (n[-1] - n[0]) / m + 1)  # how many half beats make a beat: few of the others left over, few of its own missing
    _, m, q = max((fits(m, q), m, q) for m in (1, 2, 3, 4) if 0.35 < m * g < 1.15 for q in range(m))  # 52 to 170 BPM, as people tap
    k = (n[n % m == q] - q) // m
    p, a, k = m * g, t0 + (q + k[0] * m) * g, k - k[0]
    if len(k) < 8 or len(k) < 0.35 * (k[-1] + 1):
        return []
    bar = np.bincount(k, sure[n % m == q])
    *_, (second, *_), (best, beats, first) = sorted((bar[q::m].mean() - np.delete(bar, np.s_[q::m]).mean(), m, q) for m in (3, 4) for q in range(m))
    return [{"from": a, "to": a + len(bar) * p, "bpm": 60 / p, "bar1": a + first * p, "bar": beats * p, "beats": beats, "sure": bool(best - second > 0.12 and len(bar) >= 16)}]


def steady_beat(t, sure):
    """Stretches of at least 8 beats on a straight line, never across a pause: the longest one, and then the same for what is left before and after it."""
    if np.max(np.diff(t), initial=0) > 2.5:
        k = np.argmax(np.diff(t)) + 1
        return steady_beat(t[:k], sure[:k]) + steady_beat(t[k:], sure[k:])
    lines = [line for i in range(len(t) - 7) if (line := straight(t, i))]
    if not lines:
        return []
    g, t0, a, b, _ = max(lines, key=lambda line: line[4])
    return steady_beat(t[:a], sure[:a]) + in_bars(t[a:b], sure[a:b], g, t0) + steady_beat(t[b:], sure[b:])


# ---- parts of a song, single hits, picture cuts, ending ---------------------------------------------------------------------------


def gaps(power, limit):
    """Where everything but the voice stops for a moment: at least 16 dB below what is usual in the 8 s before or after."""
    level = lufs(smooth(power, 0.1))[::10]
    usual = np.percentile(np.lib.stride_tricks.sliding_window_view(np.pad(level, 80, mode="edge"), 81), 75, axis=1)
    on = level > np.maximum(np.maximum(usual[: len(level)], usual[80:]) - 16, limit)
    return runs(~mask(runs(np.repeat(on, 10), 0.15, 0.3), len(power)), 0.6)


def true_stops(power, pairs):
    """Of these gaps, the ones that are quiet compared with both sides. The end of a loud stretch alone is no stop."""
    level = lufs(smooth(power, 0.1))
    usual = lambda a, b: np.percentile(level[max(a, 0): b], 75) if b > 100 and a < len(level) - 100 else np.inf
    return [(p, q) for p, q in pairs if np.median(level[round(p * 100): round(q * 100)]) < min(usual(round(p * 100) - 800, round(p * 100)), usual(round(q * 100), round(q * 100) + 800)) - 10]


def present(part, music, shortest):
    """Where drums or bass play: not far below the music around them, nor below their own loud moments."""
    level = lufs(smooth(part, 0.1))
    return runs(level > np.maximum(lufs(smooth(music, 6)) - 22, max(np.percentile(level, 97) - 30, -55)), shortest, shortest)


def cut_up(curves, price):
    """Cuts curves into stretches in which they stay the same: the cheapest way, when every cut has a price and no stretch is shorter than 8 values."""
    n, one, two = curves.shape[1], np.cumsum(np.pad(curves, ((0, 0), (1, 0))), 1), np.cumsum(np.r_[0, (curves**2).sum(0)])
    best, way = np.r_[-price, np.full(n, np.inf)], {0: [0]}
    for j in range(8, n + 1):
        i = np.arange(j - 7)
        total = best[i] + price + two[j] - two[i] - ((one[:, j, None] - one[:, i]) ** 2).sum(0) / (j - i)
        best[j], way[j] = total.min(), way[int(total.argmin())] + [j]
    return way[n]


def song_parts(power, drums, bass, up, talking, begin, end):
    """The music from begin to end in at most 12 stretches that differ from their neighbours in loudness, hits per second, drums or bass."""
    n, level, talks = len(power), lufs(smooth(power, 0.4)), mask(talking, len(power))
    hits = scipy.signal.find_peaks(up, height=0.3 * max(np.percentile(up, 98), 1), distance=8)[0]
    busy, on = smooth(np.bincount(hits, minlength=n) * 100.0, 2), {"drums": mask(drums, n), "bass": mask(bass, n)}
    even = np.maximum(level, np.percentile(level, 95) - 40)
    if 0 < talks.mean() < 1:  # music is made quieter under a voice, that is no new part
        even = even + talks * np.clip(np.median(even[~talks]) - np.median(even[talks]), 0, 15)
    i = np.minimum(np.arange(begin, max(end, begin + 2), 0.25) * 100, n - 1).astype(int)
    curves = np.stack([smooth(even, 1)[i] / 4, np.log(busy[i] + 1.5) / np.log(1.7), 1.3 * on["drums"][i], 1.3 * on["bass"][i]])  # 1 is a clear difference
    edges = next(begin + np.array(e) / 4 for k in range(40) if len(e := cut_up(curves, 18 * 1.3**k)) <= 13)
    sharp = np.array([v for pair in drums + bass for v in pair] or [-9.0])
    edges = [begin, *(sharp[np.abs(sharp - e).argmin()] if np.abs(sharp - e).min() < 0.6 else e for e in edges[1:-1]), end]
    some = [(a, b, slice(int(a * 100), int(b * 100) + 1)) for a, b in zip(edges, edges[1:]) if b > a]
    return [{"from": a, "to": b, "lufs": np.percentile(level[s], 60), "hits": np.sum((hits >= a * 100) & (hits < b * 100)) / (b - a)} | {k: bool(v[s].mean() > 0.5) for k, v in on.items()} for a, b, s in some]


def single_hits(x):
    """The single sounds in a short file: where each starts, where it hits (its attack, or its loudest moment when it swells) and where it is over."""
    level = lufs(smooth(tones(np.pad(x, ((0, 0), (5 * STEP, 0))), 1024).sum(0), 0.02))  # with 0.05 s of silence in front, so that a sound can hit at once
    wide, before, out = np.pad(level, 2, mode="edge"), 0, []
    hits = [k for k in scipy.signal.find_peaks(wide[4:] - wide[:-4], height=12, distance=10)[0] if level[k: k + 5].max() > level.max() - 25]  # 12 dB within 40 ms
    for k, after in zip(hits or [level.argmax()], [*hits[1:], len(level)]):
        peak = k + level[k:after].argmax()
        quiet, over = np.flatnonzero(level[before:k] < level[peak] - 50), np.flatnonzero(level[peak:after] < level[peak] - 40)
        start = before + quiet[-1] + 1 if len(quiet) else before + level[before:k].argmin()
        out.append({"start": max(start - 5, 0) / 100, "hit": max(k - 5, 0) / 100, "end": (peak + over[0] if len(over) else after) / 100 - 0.05, "lufs": level[peak]})
        before = k
    return out


def picture_cuts(path, a, b):
    """Where the picture of a video changes. A cover picture in a song file does not count."""
    small = "scale=320:-2:flags=fast_bilinear,select='gt(scene,0.25)',metadata=print:file=-"
    said = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-skip_loop_filter", "all", "-ss", str(a), "-t", str(b - a), "-i", str(path), "-map", "0:V:0", "-vf", small, "-f", "null", "-"], capture_output=True, text=True).stdout
    times = [a + float(t) for t in re.findall(r"pts_time:([\d.]+)", said)]
    return [t for t, before in zip(times, [-9, *times]) if t - before > 0.15]


def ending(level, limit, ends):
    """How the sound ends, from its loudness in the last seconds."""
    last = level[: max(round(ends * 100), 1)][-1200:]
    (usual, loud), now, very_last = np.percentile(last, (75, 95)), last[-12:-6].mean(), last[-3:-1].mean()
    if len(level) - ends * 100 < 8 and now > max(loud - 25, limit + 6) and very_last > now - 11:
        return "breaks off"
    return "dies away" if np.argmax(smooth(last, 0.1)[::-1] > usual - 10) > 60 else "stops"  # for how long it has been 10 dB quieter than usual


# ---- the facts, and the list -----------------------------------------------------------------------------------------------------


def take_apart(x, mix, voice, rest):
    """Where somebody talks, the tones of the voice, everything else as a sound, and its parts."""
    from agentic_studio.speech.separate_voices import parts_of

    if x.shape[1] <= SHORT * SR:
        return talk(mix, mix * 0, different_letters(x.mean(0)), 9), mix, x, {}
    parts = parts_of(x if rest is None else rest, shifts=0)
    if rest is not None:
        return talk(tones(voice)), tones(voice), rest, parts
    voice, spoken, n = parts["vocals"], tones(parts["vocals"]), mix.shape[1]
    talking = talk(spoken, tones(x - voice), different_letters(voice.mean(0)))
    here = np.interp(np.arange(x.shape[1]) / STEP, np.arange(n), smooth(mask(talking, n).astype(float), 0.05))  # what is among the voices while nobody talks belongs to the music
    return talking, spoken, x - voice * here.astype(np.float32), parts


def plain(v, digits=3):
    """The same facts in Python's own numbers, rounded, so that they print and store cleanly."""
    if isinstance(v, dict):
        return {k: plain(w, 5 if k == "bar" else 3) for k, w in v.items()}  # 0.001 s too much in every bar would be 0.1 s after 100 bars
    if isinstance(v, (list, tuple)):
        return type(v)(plain(w) for w in v)
    return round(float(v), digits) if isinstance(v, (float, np.floating)) else v


def look(path, a=0.0, b=None, voice=None, rest=None, cuts=None, songs=()):
    """The facts of one sound, or of its seconds a to b. voice and rest: files with nothing but the voice and nothing but everything else, when they exist."""
    import pyloudnorm

    zero, b = max(a - AROUND, 0), min(b or np.inf, a + LONGEST)
    with ThreadPoolExecutor() as aside:
        seen = aside.submit(picture_cuts, path, a, b) if cuts is None else None
        x, voice, rest = (p and hear(p, zero, max(a, b) + AROUND) for p in (path, voice, rest))
        n, i = x.shape[1] // STEP, round((a - zero) * 100)
        j = min(round((b - zero) * 100), n)  # what lies between i and j is told, the rest only heard
        if j <= i:
            raise SystemExit(f"{path}: there is nothing between second {a:g} and {b:g}")
        short, sound = n <= SHORT * 100, x[:, i * STEP: j * STEP]
        mix = tones(x, 1024 if short else 2048)
        talking, spoken, others, parts = take_apart(x, mix, voice, rest)
        cuts = seen.result() if seen else [c for c in cuts if a < c < zero + j / 100]
    told = lambda pairs: [(max(p, i / 100) + zero, min(q, j / 100) + zero) for p, q in pairs if min(q, j / 100) - max(p, i / 100) > 0.02]
    cut = lambda parts: [d | {"from": p, "to": q} for d in parts for p, q in told([(d["from"], d["to"])]) if q - p > 0.5]
    level = lufs(smooth(mix.sum(0), 0.03))
    limit = np.clip(np.percentile(level, 95) - 45, -65, -50)  # below it, nothing is heard
    heard = np.flatnonzero(level[i:j] > limit) / 100 + a
    found = {"file": str(path), "seconds": (j - i) / 100, "starts": None, "ends": None, "steady": [], "bpm": None, "holes": [], "voice": told(talking), "end": None, "hits": [], "lufs": -70.0,
             "from": a, "goes on": j < n, "short": short, "gaps": [], "parts": [], "strips": {}, "covered": [], "ahead": None, "cuts": cuts, "cuts on beats": [], "songs": [p[:3] for p in songs]}
    if not len(heard):
        return plain(found)
    found |= {"starts": heard[0], "ends": heard[-1] + 0.01, "lufs": pyloudnorm.Meter(SR, block_size=min(0.4, (j - i) / 100)).integrated_loudness(sound.T)}
    found["end"] = ending(level[i:j], limit, found["ends"] - a)
    found["holes"] = [(p, q) for p, q in told(runs(level <= limit, 0.6, 0.05)) if p > found["starts"] and q < found["ends"]]
    if short:
        found["hits"] = [h | {k: a + h[k] for k in ("start", "hit", "end")} for h in single_hits(sound)]
    music = tones(others)
    power, up = music.sum(0), 2 * np.maximum(np.gradient(10 * np.log10(music + music.max() * 1e-5 + 1e-12), axis=1), 0).mean(0)  # by how many dB the tones become louder at once: drums, plucked notes
    quiet = gaps(power, limit)
    t, sure = beats_and_bars(others.mean(0), (level > limit) & ~mask(quiet, n) & ~mask(talking if short else [], n), up)
    found["steady"] = cut(steady_beat(t, sure))
    for s, after in zip(found["steady"], [*found["steady"][1:], {"from": np.inf}]):
        line = s["bar1"] + zero
        s |= {"to": min(s["to"], after["from"]), "bar1": max(line + max(np.ceil((s["from"] - 0.05 - line) / s["bar"]), 0) * s["bar"], 0.0)}
    found["bpm"] = max(found["steady"], key=lambda s: s["to"] - s["from"])["bpm"] if found["steady"] else None
    known = [(c, beside(c, s["bar"] / s["beats"], s["bar1"]), s["bar"] / s["beats"]) for c in cuts for s in found["steady"] if s["from"] <= c + 0.05 < s["to"]]
    found["cuts on beats"] = [(c, late, 0.05 < abs(late) <= min(0.2, beat / 3), 0.1 / beat) for c, late, beat in known]  # second, how late after the nearest beat, does it just miss it, how likely by chance
    if parts:
        alone = {k: tones(parts[k]).sum(0) for k in ("drums", "bass", "other")}
        over = next((p for p, q in quiet if q > n / 100 - 0.2), found["ends"] - zero)  # the quiet after the last note is no part of the music
        found["gaps"] = told(true_stops(power, [p for p in quiet if np.argmax(level > limit) / 100 < p[0] < over]))
        found["parts"] = cut(song_parts(power, *(present(alone[k], power, 2.5) for k in ("drums", "bass")), up, talking, np.argmax(level > limit) / 100, over))
        for p in found["parts"]:
            p["still"] = sum(max(min(q, p["to"]) - max(o, p["from"]), 0) for o, q in found["gaps"]) > 0.5 * (p["to"] - p["from"])
        found["strips"] = {k: told(present(v, power, 1.0)) for k, v in alone.items()} | {"voice": found["voice"]}
    if parts and talking:
        ahead = covering(spoken, music, talking)
        found["covered"] = [(p, q, np.nanmean(ahead[round((p - zero) * 100): round((q - zero) * 100)])) for p, q in told(runs(ahead < 7, 0.7, 0.6))]  # halfway between music as loud as the voice, and the 14 dB below it that mix_sound aims at
        found["ahead"] = np.nanmean(ahead[i:j]) if np.isfinite(ahead[i:j]).any() else None
    curves = {"tones": lufs(mix), "hits": up[None] / max(np.percentile(up, 98), 1), "voice": mask(talking, n) * spoken.sum(0)[None] * bool(parts), "music": power[None]}
    return plain(found) | {"curves": {k: v[:, i:j].squeeze() for k, v in curves.items()}}  # for draw()


def changes(p, q):
    """What is different in part q of a song, compared with p, the part before it."""
    if not p:
        return "begins with " + " and ".join(k for k in ("drums", "bass") if q[k]) if q["drums"] or q["bass"] else "-"
    for u, v, text in ((p, q, "music stops"), (q, p, "music is back")):
        if v["still"] > u["still"] or v["lufs"] < u["lufs"] - 16 and not v["drums"] and not v["bass"]:
            return text
    louder, busier = q["lufs"] - p["lufs"], (q["hits"] + 1) / (p["hits"] + 1)
    out = [f"{k} {'in' if q[k] else 'out'}" for k in ("drums", "bass") if p[k] != q[k]] + [f"{louder:+.0f} dB"] * (abs(louder) >= 3)
    return ", ".join(out + ["busier"] * (busier > 1.5) + ["calmer"] * (busier < 0.67)) or (f"{louder:+.1f} dB" if louder else "-")


def title(f):
    long = f"second {f['from']:g} to {f['from'] + f['seconds']:g}" if f["from"] or f["goes on"] else f"{f['seconds']:.1f} s"
    beat = f"{f['bpm']:.1f} BPM" if f["bpm"] else "no steady beat"
    more = f"{f['lufs']:.1f} LUFS, {beat}, heard from {f['starts']:.1f} to {f['ends']:.1f}, " if f["starts"] is not None and not f["short"] else ""
    return f"{Path(f['file']).name}: {long}, {more}{'silent' if f['starts'] is None else 'goes on after it' if f['goes on'] else f['end']}"


def facts(f):
    """The lines of the list for one sound: a single one for a short effect, ready for edit.py."""
    some = lambda items, text, most=8: ", ".join(text(*v) for v in items[:most]) + f" and {len(items) - most} more" * (len(items) > most)
    if f["short"] and f["hits"] and not f["voice"]:
        h = max(f["hits"], key=lambda h: h["lufs"])
        start = max(h["start"] - 0.01, 0)
        more = f"{f['seconds']:.2f} s, {f['end']}, {f['lufs']:.0f} LUFS" + (", hits at " + some([(h["hit"],) for h in f["hits"]], "{:.2f}".format)) * (len(f["hits"]) > 1) + f", steady beat, {f['bpm'] or 0:.1f} BPM" * bool(f["bpm"])
        yield f'fx("{Path(f["file"]).stem}", <film second>, start={start:.2f}, long={min(h["end"] + 0.12, f["from"] + f["seconds"]) - start:.2f}, hit={h["hit"] - start:.2f})   # {more}'
        return
    yield title(f)
    for s in f["steady"]:
        yield f"  beat     {s['from']:.1f}-{s['to']:.1f}: {s['bpm']:.2f} BPM, bar n begins at {s['bar1']:.3f} + n * {s['bar']:.4f} ({s['beats']} beats)" + "; it is not certain which beat begins a bar" * (not s["sure"])
    spoken = runs(mask(f["voice"], round((f["from"] + f["seconds"]) * 100) + 1), gap=2)
    yield "  voice    " + (some(spoken, "{:.1f}-{:.1f}".format, 99) + " (pauses under 2 s left out)" * (len(spoken) < len(f["voice"])) or "nobody talks or sings")
    if f["ahead"] is not None:
        yield "  covered  " + (some(sorted(f["covered"], key=lambda c: c[2]), "{:.1f}-{:.1f} (voice {:+.0f} dB)".format) or "nowhere") + f"; on average the voice is {f['ahead']:+.0f} dB against everything else"
    if f["gaps"]:
        yield "  stops    " + some(f["gaps"], "{:.1f}-{:.1f}".format) + "; everything but the voice falls by 16 dB or more" * bool(f["voice"])
    if len(f["parts"]) > 1:
        yield "  parts      from      to   bar  LUFS  hits/s  what changes"
        for before, p in zip([None, *f["parts"]], f["parts"]):
            bar = [round((p["from"] - s["bar1"]) / s["bar"]) for s in f["steady"] if s["bar1"] - 0.3 <= p["from"] <= s["to"] and abs(beside(p["from"], s["bar"], s["bar1"])) < 0.3]
            yield f"           {p['from']:6.1f}  {p['to']:6.1f}  {bar[0] if bar else '':>4}  {max(p['lufs'], -99):4.0f}  {p['hits']:6.1f}  {changes(before, p)}"
    if f["cuts"]:
        on = [abs(late) <= 0.05 for _, late, *_ in f["cuts on beats"]]
        yield f"  cuts     {len(f['cuts'])}, {sum(on)} of the {len(on)} where the beat is steady are on it, by chance it would be {sum(p for *_, p in f['cuts on beats']):.0f}"
        if missed := [(c, abs(late), "late" if late > 0 else "early") for c, late, miss, _ in f["cuts on beats"] if miss]:
            yield "           just beside a beat: " + some(missed, "{:.2f} ({:.2f} {})".format, 12)
        if away := [(c,) for c, late, miss, _ in f["cuts on beats"] if not miss and abs(late) > 0.05]:
            yield "           far from any beat: " + some(away, "{:.2f}".format, 12)


def tell(found):
    """Prints the facts, for a list of looks."""
    print(*(row for f in found for row in facts(f)), sep="\n")


# ---- the picture -----------------------------------------------------------------------------------------------------------------

WIDE, HIGH, LEFT, LETTER = 1560, 1560, 76, 10  # pixels: a larger page is made smaller when a model looks at it
INK, GREY, PALE, VOICE, MUSIC, BAD = "#191919", "#666666", "#dddddd", "#f47230", "#257de0", "#dc3c3d"
TEXT = {"va": "center", "fontsize": 12, "zorder": 4, "bbox": {"facecolor": "white", "edgecolor": "none", "pad": 0.5}}


def labels(ax, items, heights, color=INK):
    """Writes texts right of their seconds, or left of them at the end of a line, each at the height that has been free for longest. One without room is left out: the list has it."""
    (a, b), free = ax.get_xlim(), [-np.inf] * len(heights)
    letter = (b - a) * LETTER / ax.bbox.width
    for t, text in items:
        long, k = (len(text) + 1) * letter, int(np.argmin(free))
        left = t + long > b
        if a - letter <= t < b and free[k] <= t - long * left:
            ax.text(t - letter * left, heights[k], text, color=color, ha="right" if left else "left", **TEXT)
            free[k] = t + long * (not left)


def line(ax, f, y, tall):
    """The seconds of a sound that ax shows, from y downwards, one row above the other with the same time axis. Gives back where it ends."""
    (a, b), end, curves, hits = ax.get_xlim(), f["from"] + f["seconds"], f.get("curves"), [h["hit"] for h in f["hits"]]
    second = ax.bbox.width / (b - a)  # its width in pixels
    name = lambda text, y: ax.text(a - 6 / second, y, text, color=GREY, ha="right", **TEXT)
    strip = lambda pairs, y, high, color, **more: ax.broken_barh([(p, q - p) for p, q, *_ in pairs], (y, high), color=color, lw=0, **more)
    if a == f["from"]:
        ax.text(a, y + 10, title(f | {"file": re.sub("(.{13}).{5,}(.{13})$", r"\1..\2", Path(f["file"]).name)}), color=INK, weight="bold", **TEXT)
        y += 26
    if not curves:
        return y + 20
    if f["songs"]:
        name("songs", y + 7)
        labels(ax, [(max(p, a), song) for song, p, q in f["songs"] if p < b and q > a], [y + 7], GREY)
        strip([s[1:] for s in f["songs"]], y + 16, 2, GREY)
        y += 22
    if f["cuts"]:
        name("cuts", y + 9)
        ax.vlines(f["cuts"], y + 1, y + 17, color="#aaaaaa", lw=2.4)
        ax.vlines([c for c, late, *_ in f["cuts on beats"] if abs(late) <= 0.05], y + 1, y + 17, color=INK, lw=2.4)
        ax.vlines([c for c, _, miss, _ in f["cuts on beats"] if miss], y + 1, y + 17, color=BAD, lw=2.4)
        y += 21
    top, borders = y, [p["from"] for p in f["parts"][1:]] + [h[k] for h in f["hits"] for k in ("start", "end")]
    if len(f["parts"]) > 1:
        labels(ax, [(p["from"] + 5 / second, changes(q, p)) for q, p in zip([None, *f["parts"]], f["parts"])], [y + 8, y + 26])
        y += 36
    if hits:
        labels(ax, [(max(t - 14 / second, a), f"{t:.2f}") for t in hits], [y + 8], BAD)
        top = y = y + 18
    strongest = np.percentile(curves["tones"], 99.7)
    ax.imshow(curves["tones"], extent=(f["from"], end, y + tall, y), origin="lower", aspect="auto", cmap="Greys", vmin=strongest - 62, vmax=strongest, interpolation="antialiased")
    for text, hz in (("10k", 10000), ("1k", 1000), ("100", 100)):
        name(text, y + tall * (1 - np.log(hz / 40) / np.log(350)))
    y, t = y + tall + 6, f["from"] + np.arange(len(curves["hits"])) / 100
    if not f["short"]:
        y, high = y + 14, 0.55 * tall
        name("hits", y + high / 2)
        ax.fill_between(t, y + high, y + high - np.minimum(curves["hits"], 1) * high, color="#9c9c9c", lw=0.8)
        for s in f["steady"]:
            beat = s["bar"] / s["beats"]
            n = np.arange(np.ceil((s["from"] - 0.05 - s["bar1"]) / beat), (s["to"] - 0.02 - s["bar1"]) / beat).astype(int)
            bars = n[n % s["beats"] == 0]
            ax.vlines(s["bar1"] + n * beat, y + high, y + high + 6, color=INK, lw=1.2)
            ax.vlines(s["bar1"] + bars * beat, y - 2, y + high + 6, color=INK, lw=2)
            labels(ax, [(s["bar1"] + k * beat, f"{k // s['beats']}") for k in bars], [y - 9])
        y += high + 10
    at = lambda v: y + np.clip(-v / 55, 0, 1) * tall  # 0 to -55 LUFS
    for v in (-20, -40):
        ax.axhline(at(v), color=PALE, lw=1, zorder=0)
        name(f"{v}", at(v))
    strip(f["covered"], y, tall, BAD, alpha=0.22)
    for curve, color in ((curves["music"], MUSIC), (curves["voice"], VOICE)):
        v = lufs(smooth(curve, max(0.03, 8 / second)))
        ax.plot(t, at(np.where(v > -55, v, np.nan)), color=color, lw=2)
    y += tall + 6
    for k, pairs in f["strips"].items():
        name(k, y + 6)
        ax.axhline(y + 6, color=PALE, lw=1, zorder=0)
        strip(pairs, y + 1, 10, VOICE if k == "voice" else MUSIC)
        y += 15
    ax.vlines(borders, top, y, color=INK, lw=1.2, ls=(0, (4, 3)), zorder=3)
    ax.vlines(hits, top, y, color=BAD, lw=2, zorder=3)
    step = next(v for v in (0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 60) if v * second > 55)
    for v in np.arange(np.ceil(a / step - 0.01), min(b, end) / step + 0.01) * step + 0.0:
        ax.plot([v, v], [y, y + 5], color=INK, lw=1, clip_on=False)
        ax.text(v, y + 14, f"{v:.0f}" if step >= 1 else f"{v:.1f}", color=INK, ha="center", **TEXT)
    return y + 24


def pages(found):
    """What stands on each page: rows of sounds, each with its first and last second. A long sound alone takes several rows, several long ones a row each with the same scale, short ones stand three in a row."""
    long, short = [f for f in found if not f["short"]], [f for f in found if f["short"]]
    per = max((f["seconds"] for f in long), default=1)
    least = min(per, 30) if per <= 125 else 60
    count = 1 if len(long) > 1 else int(np.ceil(per / least - 0.2))
    per = max(per / count, least)
    alone = [[(f, f["from"] + k * per, f["from"] + (k + 1) * per)] for f in long for k in range(count)]
    threes = [[(f, f["from"], f["from"] + max(g["seconds"] for g in short[k: k + 3])) for f in short[k: k + 3]] for k in range(0, len(short), 3)]
    return [alone[k: k + 4] for k in range(0, len(alone), 4)] + [threes[k: k + 6] for k in range(0, len(threes), 6)]


def draw(found, out):
    """Draws the page or pages for a list of looks, and gives back their paths: first songs, clips and films, then short effects."""
    from matplotlib.figure import Figure
    from matplotlib.transforms import Bbox

    paths = []
    for page in pages(found):
        fig, y, small = Figure((WIDE / 100, HIGH / 100), dpi=100), 28, page[0][0][0]["short"]
        tall = 84 if small else min((HIGH / len(page) - 225) / 2.55, 150)
        for row in page:
            top = y
            for k, (f, a, b) in enumerate(row):
                left, wide = (44 + k * WIDE / 3, WIDE / 3 - 60) if small else (LEFT, WIDE - LEFT - 26)
                ax = fig.add_axes((left / WIDE, 0, wide / WIDE, 1), xlim=(a, b), ylim=(HIGH, 0), frameon=False, xticks=[], yticks=[])
                y = max(y, line(ax, f, top, tall))
        legend = "red: the hit, dashed: where the sound starts and where it is over" if small else "cuts: black on a beat, red just beside one, grey neither; bars count from 0"
        fig.text(10 / WIDE, 1 - 14 / HIGH, "blue: loudness (LUFS) of everything but the voice, orange: the voice, red area: the voice is covered, " + legend, color=GREY, **TEXT)
        paths.append(Path(out).with_stem(f"{Path(out).stem}_{len(paths) + 1}") if paths else Path(out))
        fig.savefig(paths[-1], bbox_inches=Bbox.from_extents(0, (HIGH - y) / 100, WIDE / 100, HIGH / 100), pil_kwargs={"quality": 92})
    return paths


def film(a, b):
    """The mix of the film being worked on: voice and everything else are known exactly, and so are cuts and songs."""
    from agentic_studio.project.film_folder import FILM, WORK, plan

    mix, voice, rest = files = [WORK / f"{n}.wav" for n in ("sound", "voice_only", "rest_only")]
    if missing := [p.name for p in files if not p.exists()]:
        raise SystemExit(f"{WORK} has no {' and no '.join(missing)}: run sound/mix_sound first")
    edit = plan()
    if mix.stat().st_mtime < (FILM / "edit.py").stat().st_mtime:
        print("NOTE: edit.py is newer than work/sound.wav. This is still the old sound, until sound/mix_sound has run again.")
    return [look(mix, a, b, voice, rest, [round(s["a"] * edit.FPS) / edit.FPS for s in edit.shots[1:]], edit.songs)], WORK / "sound_sheet.jpg"


def main():
    said = sys.argv[1:]
    at = next((k for k, v in enumerate(said) if v.lower().endswith((".jpg", ".jpeg", ".png"))), -1)
    sounds, numbers = said[:max(at, 0)], said[at + 1:]
    if len(numbers) > 2 or (at >= 0 and not sounds) or not all(re.fullmatch(r"\d+\.?\d*", v) for v in numbers):
        raise SystemExit("Give one or more sounds, then the picture (.jpg or .png), then, if you like, from and to in seconds. Without a sound: only from and to, for the film being worked on.")
    a, b = [*map(float, numbers), *[0.0, None][len(numbers):]]
    found, out = ([look(p, a, b) for p in sounds], said[at]) if sounds else film(a, b)
    tell(found)
    print("picture:", *draw(found, out))


if __name__ == "__main__":
    main()
