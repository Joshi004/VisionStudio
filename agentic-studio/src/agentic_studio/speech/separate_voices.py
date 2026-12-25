"""Separates the voices from the music and noise around them, for the stretches of live sound the film uses.

When:     somebody talks in a clip while music plays around them. Every say() in edit.py needs its stretch to be here first.
Run:      uv run python -m agentic_studio.speech.separate_voices [names]      without names: all WINDOWS of film.py
Reads:    WINDOWS of film.py ({name: (clip, from second, to second)}) and those clips. Needs FILM.
Writes:   work/live/<name>_voice.wav (used by sound/mix_sound.py) and work/live/<name>_rest.wav (everything else, for checking).
Needs:    the "voices" extra (Demucs, on the Mac's graphics chip).
"""
import subprocess
import sys

import numpy as np

from agentic_studio.footage.clip_camera import source
from agentic_studio.project.film_folder import WORK, setting

SR = 48000
WINDOWS = setting("WINDOWS", {})  # name: clip, from second, to second


def read(clip, a, b):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-ss", str(a), "-t", str(b - a), "-i", str(source(clip)), "-vn", "-ar", "44100", "-ac", "2", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").reshape(-1, 2).T.copy()


def save(path, x):
    subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "f32le", "-ar", "44100", "-ac", "2", "-i", "-", "-ar", str(SR), "-c:a", "pcm_s16le", str(path)], input=np.clip(x, -1, 1).T.astype("<f4").tobytes(), check=True)


if __name__ == "__main__":
    import torch
    from demucs.apply import apply_model
    from demucs.pretrained import get_model

    names = [n for n in (sys.argv[1:] or WINDOWS) if n in WINDOWS]
    (WORK / "live").mkdir(exist_ok=True)
    model = get_model("htdemucs").eval()
    for n in names:
        x = read(*WINDOWS[n])
        ref = x.mean(0)
        t = torch.from_numpy((x - ref.mean()) / (ref.std() + 1e-8))[None]
        with torch.no_grad():
            y = apply_model(model, t, device="mps", shifts=1, split=True, overlap=0.25)[0].cpu().numpy() * (ref.std() + 1e-8) + ref.mean()
        voice = y[model.sources.index("vocals")]
        save(WORK / f"live/{n}_voice.wav", voice)
        save(WORK / f"live/{n}_rest.wav", x - voice)
        db = lambda v: 10 * np.log10(np.mean(v**2) + 1e-12)
        print(f"{n:4s} {WINDOWS[n]}  voice {db(voice):6.1f} dB   rest {db(x - voice):6.1f} dB", flush=True)
