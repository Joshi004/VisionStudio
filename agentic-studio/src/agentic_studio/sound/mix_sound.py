"""Builds the sound of the film from its edit.py: the narration in front, live voices just behind it, music and effects that make room for both.

When:     whenever the timeline's sound changed. The picture is not needed for it.
Run:      uv run python -m agentic_studio.sound.mix_sound
Reads:    edit.py, work/vo/ (speech/cut_narration.py), work/live/ (speech/separate_voices.py), music and sound files in sounds/. Needs FILM.
Writes:   work/sound.wav (-14 LUFS, peaks below -1.5 dB, right for YouTube), and work/voice_only.wav and work/rest_only.wav to check it.
Note:     needs about 6 GB of memory for a 5-minute film. Never run several at once.
          Effects made here, without a file: thump, pop, whoosh, pen, tear, scratch, stamp.
"""
import subprocess

import numpy as np
import pyloudnorm
from pedalboard import Compressor, HighpassFilter, LowShelfFilter, PeakFilter, Pedalboard, Reverb
from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d
from scipy.signal import butter, istft, resample_poly, sosfiltfilt, stft

from agentic_studio.project.film_folder import SOUNDS, WORK, plan, setting

edit, SR, WINDOWS = plan(), 48000, setting("WINDOWS", {})
LENGTH = round(edit.LENGTH * SR)
dice = np.random.default_rng(7)
meter = pyloudnorm.Meter(SR)
loud = lambda db: 10 ** (db / 20)


def find(name):
    file = next((p for p in sorted(SOUNDS.glob(f"{name}.*"))), None)
    if file is None:
        raise SystemExit(f"no sound called {name} in {SOUNDS}")
    return file


def level(x):
    return 20 * np.log10(np.sqrt(np.mean(x**2)) + 1e-9)


def read(path, start=0.0, length=None):
    cut = ["-t", f"{length:.4f}"] if length else []
    raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-ss", f"{max(start, 0):.4f}", *cut, "-i", str(path), "-vn", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").reshape(-1, 2).astype(np.float64)


def band(x, low, high, order=4):
    kind = [low, high] if low and high else (low or high)
    return sosfiltfilt(butter(order, kind, "band" if low and high else "high" if low else "low", fs=SR, output="sos"), x, axis=0)


def ends(x, a=0.01, b=0.01):
    x = x.copy()
    i, j = min(int(a * SR), len(x)), min(int(b * SR), len(x))
    ramp = lambda n: (np.linspace(0, 1, n) ** 1.5).reshape(-1, *[1] * (x.ndim - 1))
    x[:i] *= ramp(i)
    x[len(x) - j:] *= ramp(j)[::-1]
    return x


def add(track, x, t):
    a = round(t * SR)
    i, j = max(a, 0), min(a + len(x), len(track))
    if i < j:
        track[i:j] += x[i - a: j - a]


def active(x):
    """Loudness of the parts where something is said."""
    e = np.sqrt(uniform_filter1d(x**2, int(0.03 * SR)) + 1e-14)
    return 20 * np.log10(np.sqrt(np.mean(x[e > e.max() * 0.16] ** 2)) + 1e-9)


def ear(x):
    """Loudness of the spoken parts as people hear it (LUFS), for a sound that comes from both speakers."""
    y = x.astype(np.float64)
    for f in meter._filters.values():
        y = f.apply_filter(y)
    e = np.sqrt(uniform_filter1d(x**2, int(0.03 * SR)) + 1e-14)
    return -0.691 + 10 * np.log10(2 * np.mean(y[e > e.max() * 0.16] ** 2) + 1e-12)


def space(size, wet):
    """A little room around a sound. This reverb doubles what goes straight through, so 0.5 leaves it as loud as it was."""
    return Pedalboard([Reverb(room_size=size, wet_level=wet, dry_level=0.5, width=0.75)])


# ---- voices ----------------------------------------------------------------------------------------------------------------------

OWN, LIVE = -16.0, -16.6  # the recording leads, the live voices sit just behind it


def clean(x, strength):
    """Takes the steady hiss out of a quiet line."""
    f, t, z = stft(x, SR, nperseg=1024, noverlap=768)
    mag = np.abs(z)
    floor = np.percentile(mag, 18, axis=1, keepdims=True) * strength
    gain = np.clip((mag - floor) / (mag + 1e-12), 0.06, 1)
    gain = uniform_filter1d(uniform_filter1d(gain, 3, axis=0), 5, axis=1)
    _, y = istft(z * gain, SR, nperseg=1024, noverlap=768)
    return np.pad(y, (0, max(len(x) - len(y), 0)))[: len(x)]


def ride(x, most=6.0):
    """Lifts the words at the end of a sentence, where the voice drops, a little towards the rest of the line."""
    now = 20 * np.log10(np.sqrt(uniform_filter1d(x**2, int(0.16 * SR))) + 1e-7)
    usual = np.percentile(now, 85)
    lift = np.where(now > usual - 24, np.clip((usual - 3 - now) * 0.75, 0, most), 0)
    return x * loud(uniform_filter1d(lift, int(0.12 * SR)))


def recording():
    track = np.zeros(LENGTH)
    for v in edit.voice:
        x = ride(read(WORK / f"vo/{v['name']}.wav").mean(1))
        add(track, ends(x, 0.002, 0.01) * loud(OWN - ear(x) + v["db"]), v["t"] - edit.LINES[v["name"]]["lead"])
    return track


def spoken():
    """The live lines, taken from the separated voices, so no music from the place comes along."""
    front, crowd = np.zeros((LENGTH, 2)), np.zeros((LENGTH, 2))
    tone = Pedalboard([HighpassFilter(95), PeakFilter(320, -2.0, 0.9), PeakFilter(2800, 2.0, 0.8), Compressor(-24, 3.0, 4, 110)])
    room = space(0.16, 0.026)
    report = []
    for q in edit.live:
        _, w0, w1 = WINDOWS[q["window"]]
        pad = 0.25
        x = read(WORK / f"live/{q['window']}_voice.wav", q["a"] - w0 - pad, q["b"] - q["a"] + 2 * pad).mean(1)
        for a, b, up in q["ride"]:
            x = x * loud(np.interp(q["a"] - pad + np.arange(len(x)) / SR, [a - 0.05, a, b, b + 0.05], [0, up, up, 0]))
        before = active(x[int(pad * SR): len(x) - int(pad * SR)])
        if before < -38:
            x = clean(x, 2.2)
        x = tone((x * loud(-22 - active(x[int(pad * SR): len(x) - int(pad * SR)]))).astype(np.float32), SR).astype(np.float64)
        lift = LIVE - ear(x[int(pad * SR): len(x) - int(pad * SR)])
        x = ends(x[int((pad - 0.02) * SR): len(x) - int((pad - 0.05) * SR)] * loud(lift + q["db"]), 0.015, 0.05)
        side = q["pan"]
        st = np.stack([x * np.cos((side + 1) * np.pi / 4), x * np.sin((side + 1) * np.pi / 4)], 1) * np.sqrt(2)
        add(crowd if q["db"] <= -6 else front, st, q["t"] - 0.02)
        if before < -38:
            report.append(f"{q['window']} {q['a']:.1f}: {before:.0f} dB")
    print("very quiet lines that were cleaned and lifted:", ", ".join(report))
    return room(front.T.astype(np.float32), SR).T.astype(np.float64), room(crowd.T.astype(np.float32), SR).T.astype(np.float64)


# ---- music -----------------------------------------------------------------------------------------------------------------------


def played(x, start, rate):
    where = start * SR + np.concatenate([[0], np.cumsum(rate)[:-1]])
    i = np.clip(where.astype(int), 0, len(x) - 2)
    f = (where - i)[:, None]
    return x[i] * (1 - f) + x[i + 1] * f


def music():
    bed, songs = np.zeros((LENGTH, 2)), {}
    for song, a, b, at, db, up, down, stop in edit.songs:
        if song not in songs:
            x = read(find(song))
            songs[song] = x * loud(-19 - meter.integrated_loudness(x))
        x = songs[song]
        n = int((b - a) * SR)
        if stop:  # the tape slows down to nothing
            left = np.arange(n)[::-1] / SR
            rate = np.clip(left / stop, 0, 1) ** 0.8
            piece = played(np.pad(x, ((0, SR), (0, 0))), at, rate) * (np.clip(rate, 0, 1) ** 0.3)[:, None]
        else:
            i = int(at * SR)
            piece = np.pad(x, ((0, max(i + n - len(x), 0)), (0, 0)))[i: i + n]
        add(bed, ends(piece, up, down) * loud(db), a)
        print(f"   {song:9s} {a:7.2f} to {b:7.2f}  from {at:6.2f} s of the song")
    tone = Pedalboard([HighpassFilter(36), LowShelfFilter(110, 1.0), PeakFilter(2300, -3.0, 0.7)])
    bed = tone(bed.T.astype(np.float32), SR).T.astype(np.float64)
    for a, b, above, db, (into, back) in edit.dulls:  # as if somebody stood in front of the music
        t = np.arange(LENGTH) / SR
        much = np.clip(np.minimum((t - a) / max(into, 1e-3), (b - t) / max(back, 1e-3)), 0, 1)[:, None]
        bed = bed * (1 - much) + band(bed, None, above, 2) * loud(db) * much
    return bed


# ---- effects ---------------------------------------------------------------------------------------------------------------------


def two(x):
    return np.repeat(x[:, None], 2, 1) if x.ndim == 1 else x


def tone(length, f0, f1, fall, shape=1.0):
    t = np.arange(int(length * SR)) / SR
    f = f1 + (f0 - f1) * np.exp(-t / (length * 0.22 * shape))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / fall)
    x[:96] *= np.linspace(0, 1, 96)
    return two(x)


def click(pitch):
    t = np.arange(int(0.05 * SR)) / SR
    x = np.sin(2 * np.pi * pitch * t) * np.exp(-t / 0.0045) + 0.6 * np.sin(2 * np.pi * pitch * 2.31 * t) * np.exp(-t / 0.002)
    x += band(dice.normal(0, 1, len(t)), 1800, 7000, 2) * np.exp(-t / 0.0016) * 0.5
    x[:24] *= np.linspace(0, 1, 24)
    return two(x) / np.abs(x).max()


def sweep(length, f0, f1, top=0.6, wide=0.6):
    n, size = int(length * SR), 2048
    noise, out, win = dice.normal(0, 1, (n + size, 2)), np.zeros((n + size, 2)), np.hanning(size)[:, None]
    fr = np.fft.rfftfreq(size, 1 / SR)
    for a in range(0, n, size // 4):
        p = min(a / n, 1)
        centre = f0 * (f1 / f0) ** p
        shape = np.exp(-0.5 * (np.log2((fr + 1) / centre) / wide) ** 2)[:, None]
        out[a: a + size] += np.fft.irfft(np.fft.rfft(noise[a: a + size] * win, axis=0) * shape, size, axis=0) * win
    out, p = out[:n], np.arange(n) / n
    env = np.where(p < top, (p / top) ** 2.0, ((1 - p) / (1 - top)) ** 1.8)
    out *= env[:, None]
    return out / np.abs(out).max()


def pen():
    n = int(0.34 * SR)
    t = np.arange(n) / n
    x = band(dice.normal(0, 1, n), 1800, 6500, 2) * (0.35 + 0.65 * np.abs(np.sin(t * 9.5))) * np.sin(np.pi * np.clip(t * 1.02, 0, 1)) ** 0.5
    return two(x / np.abs(x).max())


def tear():
    n = int(0.55 * SR)
    t = np.arange(n) / SR
    x = band(dice.normal(0, 1, n), 900, 9500, 2)
    rough = np.interp(np.arange(n), np.arange(0, n, 240), dice.random(len(range(0, n, 240))) ** 2)
    x = x * (0.25 + rough) * np.exp(-((t - 0.20) / 0.19) ** 2)
    return two(x / np.abs(x).max())


def scratch():
    n = int(0.36 * SR)
    t = np.arange(n) / SR
    speed = np.sin(2 * np.pi * t / 0.36 * 1.5) * np.exp(-t * 2)
    ph = np.cumsum(420 + 2600 * np.abs(speed)) / SR
    x = (np.sign(np.sin(2 * np.pi * ph)) * 0.35 + band(dice.normal(0, 1, n), 700, 5200, 2) * 1.6) * np.abs(speed) ** 0.6
    x = band(x, 300, 7000, 2)
    return two(ends(x / np.abs(x).max(), 0.004, 0.05))


EFFECTS = 3.5


def effects():
    track, kept = np.zeros((LENGTH, 2)), {}
    make = {
        "thump": lambda e: tone(0.4, 135, 46, 0.11) + 0.10 * np.pad(click(1500), ((0, int(0.4 * SR) - int(0.05 * SR)), (0, 0))), "pop": lambda e: tone(0.14, 420 * e.get("pitch", 1), 820 * e.get("pitch", 1), 0.032),
        "whoosh": lambda e: sweep(0.55, 350, 2600), "pen": lambda e: pen(), "tear": lambda e: tear(), "stamp": lambda e: tone(0.4, 190, 70, 0.05) + 0.5 * np.pad(click(900), ((0, int(0.4 * SR) - int(0.05 * SR)), (0, 0))), "scratch": lambda e: scratch(),
    }
    for e in edit.effects:
        n, t = e["name"], e["t"]
        if n in make:
            x, hit = make[n](e), 0.33 if n == "whoosh" else 0.0
        else:
            hit = e.get("hit", 0.0)
            key = (n, e.get("start", 0.0), e.get("long"))
            if key not in kept:
                kept[key] = ends(read(find(n), key[1], key[2]), 0.002, 0.12)
            x = kept[key]
        x = x / (np.abs(x).max() + 1e-9)
        if n == "stamp":  # a little weight under the stamp
            low = tone(0.3, 120, 50, 0.08) * 0.8
            x = x.copy()
            x[: min(len(low), len(x))] += low[: min(len(low), len(x))]
        add(track, x * loud(e["db"]), t - hit)
    return space(0.15, 0.036)(track.T.astype(np.float32), SR).T.astype(np.float64) * loud(EFFECTS)


# ---- the mix ----------------------------------------------------------------------------------------------------------------------


def speaking(voice, hold):
    if not voice.any():
        return np.zeros(len(voice))
    env = np.sqrt(np.maximum(uniform_filter1d(voice**2, int(0.03 * SR)), 0))
    on = (env > loud(-20) * np.sqrt(np.mean(voice[env > env.max() * 0.05] ** 2))).astype(float)
    on = maximum_filter1d(on, int(hold * SR))
    return uniform_filter1d(on, int(0.16 * SR))


def make_way(rest, voice, ahead, most, hold, glide):
    """While somebody talks, everything else gives up the tones the words need, only as far as needed. What lies below and above speech stays, so a stamp keeps its weight.
    ahead: how far the words must be in front in every tone. most: the most that is taken away. hold and glide: seconds it stays down, and takes to change."""
    if not voice.any():
        return rest
    size, hop = 2048, 512
    frames = lambda seconds: max(int(seconds * SR / hop), 1) | 1
    grid = dict(nperseg=size, noverlap=size - hop)
    f, _, v = stft(voice.astype(np.float32), SR, **grid)
    sides = [stft(rest[:, c].astype(np.float32), SR, **grid)[2] for c in (0, 1)]
    centres = np.geomspace(260, 7600, 15)  # a third of an octave apart
    wide = np.exp(-0.5 * (np.log2((f[None, :] + 1) / centres[:, None]) / 0.17) ** 2)
    says = maximum_filter1d(wide @ np.abs(v) ** 2, frames(0.09), axis=1)  # held for a moment, so one sound of a word does not pull the next one down
    plays = maximum_filter1d(wide @ (np.abs(sides[0]) ** 2 + np.abs(sides[1]) ** 2) / 2, 3, axis=1)
    whole = maximum_filter1d((np.abs(v) ** 2)[(f > 300) & (f < 5000)].sum(0), frames(0.09))
    says = np.maximum(says, whole * loud(-22) ** 2)
    need = np.clip(10 * np.log10((says * loud(-ahead) ** 2 + 1e-20) / (plays + 1e-20)), -most, 0)
    talks = whole > loud(-30) ** 2 * np.percentile(whole[whole > whole.max() * 1e-4], 80)
    need = uniform_filter1d(minimum_filter1d(need * talks, frames(hold), axis=1), frames(glide), axis=1)
    shape = np.stack([np.interp(np.log2(f + 1), np.log2(np.r_[170, centres, 11500]), np.r_[0, need[:, i], 0]) for i in range(need.shape[1])], 1).astype(np.float32)
    out = np.stack([istft(z * 10 ** (shape / 20), SR, **grid)[1] for z in sides], 1)
    return np.pad(out, ((0, max(len(rest) - len(out), 0)), (0, 0)))[: len(rest)]


def limit(x, top):
    big = np.abs(resample_poly(x, 4, 1, axis=0)).max(1)
    big = big[: len(x) * 4].reshape(-1, 4).max(1)
    need = np.minimum(1, top / np.maximum(big, 1e-9))
    slow = np.minimum(uniform_filter1d(minimum_filter1d(need, int(0.006 * SR)), int(0.004 * SR)), need)
    return x * slow[:, None], 20 * np.log10(need.min())


def main():
    own = recording()
    front, crowd = spoken()
    talk = speaking(own + front.mean(1), 0.60)
    bed = music()
    bed *= loud(-6.5 * talk)[:, None]  # the music steps back while somebody talks
    calls = speaking(crowd.mean(1), 0.5)
    bed *= loud(-5.0 * calls * (1 - talk))[:, None]
    crowd *= loud(-15.0 * talk)[:, None]
    extra = effects()
    voices = two(own) + front
    words = voices.mean(1)
    rest = make_way(bed + crowd, words, ahead=14, most=12, hold=0.30, glide=0.20) + make_way(extra, words, ahead=14, most=16, hold=0.07, glide=0.05)
    mix = voices + rest
    gain = -14 - meter.integrated_loudness(mix)
    for _ in range(4):
        done, held = limit(mix * loud(gain), loud(-1.5))
        gain += -14 - meter.integrated_loudness(done)
    done[-int(0.05 * SR):] *= np.linspace(1, 0, int(0.05 * SR))[:, None]
    for name, x in (("sound", done), ("voice_only", voices * loud(gain)), ("rest_only", rest * loud(gain))):
        subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "pcm_s24le", str(WORK / f"{name}.wav")], input=np.clip(x, -1, 1).astype("<f4").tobytes(), check=True)
    print(f"{len(done) / SR:.2f} s, {meter.integrated_loudness(done):.1f} LUFS, peaks held back by at most {-held:.1f} dB")


if __name__ == "__main__":
    main()
