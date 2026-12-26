"""Separates the voices from the music and noise around them, for the stretches of live sound the film uses.

When:     somebody talks in a clip while music plays around them. Every say() in edit.py needs its stretch to be here first.
Run:      uv run python -m agentic_studio.speech.separate_voices [names]      without names: all WINDOWS of film.py
Reads:    WINDOWS of film.py ({name: (clip, from second, to second)}) and those clips. Needs FILM.
Writes:   work/live/<name>_voice.wav (used by sound/mix_sound.py) and work/live/<name>_rest.wav (everything else, for checking).
Needs:    the "voices" extra (Demucs, on the Mac's graphics chip).
Used by:  sound/sound_sheet.py takes parts_of() for any sound; that needs no film.
"""
import subprocess
import sys
from functools import cache

import numpy as np

SR = 48000


def read(path, a, b):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-ss", str(a), "-t", str(b - a), "-i", str(path), "-vn", "-ar", "44100", "-ac", "2", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").reshape(-1, 2).T.copy()


def save(path, x):
    subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "f32le", "-ar", "44100", "-ac", "2", "-i", "-", "-ar", str(SR), "-c:a", "pcm_s16le", str(path)], input=np.clip(x, -1, 1).T.astype("<f4").tobytes(), check=True)


@cache
def model():
    from demucs.pretrained import get_model
    return get_model("htdemucs").eval()


def parts_of(x, shifts=1):
    """A sound (two channels at 44100 Hz, as read() gives it) taken apart: {"vocals", "drums", "bass", "other"}. shifts=0 gives the same result every time."""
    import torch
    from demucs.apply import apply_model

    ref = x.mean(0)
    t = torch.from_numpy((x - ref.mean()) / (ref.std() + 1e-8))[None]
    with torch.no_grad():
        y = apply_model(model(), t, device="mps", shifts=shifts, split=True, overlap=0.25)[0].cpu().numpy() * (ref.std() + 1e-8) + ref.mean()
    return dict(zip(model().sources, y))


if __name__ == "__main__":
    from agentic_studio.footage.clip_camera import source
    from agentic_studio.project.film_folder import WORK, setting

    WINDOWS = setting("WINDOWS", {})  # name: clip, from second, to second
    (WORK / "live").mkdir(exist_ok=True)
    for n in (n for n in (sys.argv[1:] or WINDOWS) if n in WINDOWS):
        clip, a, b = WINDOWS[n]
        x = read(source(clip), a, b)
        voice = parts_of(x)["vocals"]
        save(WORK / f"live/{n}_voice.wav", voice)
        save(WORK / f"live/{n}_rest.wav", x - voice)
        db = lambda v: 10 * np.log10(np.mean(v**2) + 1e-12)
        print(f"{n:4s} {WINDOWS[n]}  voice {db(voice):6.1f} dB   rest {db(x - voice):6.1f} dB", flush=True)
