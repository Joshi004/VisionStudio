"""Finds the exact start and end of every word the narration uses, by lining the text up with the sound letter by letter.

When:     always, once LINES in film.py is set. The recogniser's times are up to 0.3 s off, which gives doubled or half words at the cuts.
Run:      uv run python -m agentic_studio.speech.align_words        then run speech/cut_narration.py again
Reads:    work/words.json, and RECORDING, LINES and SAY of film.py. SAY: {"150": "one hundred fifty"} says how a number is spoken. Needs FILM.
Writes:   work/words_fine.json (word number: [start, end] in seconds of the recording).
Needs:    the "voices" extra. Downloads its model (over 1 GB) the first time. English only.
Note:     only for the narration, not for live lines. "before 9.00 s" or "after 9.00 s" means there is no neighbouring word.
"""
import json
import re

import numpy as np
import torch
import torchaudio
from scipy.signal import resample_poly

from agentic_studio.project.film_folder import WORK, setting
from agentic_studio.speech import cut_narration as voice

SAY = {"1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine", "10": "ten", "100": "one hundred", "200": "two hundred", "1000": "one thousand", **setting("SAY", {})}  # numbers as they are spoken
bundle = torchaudio.pipelines.WAV2VEC2_ASR_LARGE_LV60K_960H
model, labels = bundle.get_model().eval(), bundle.get_labels()
number = {c: i for i, c in enumerate(labels)}
sound = resample_poly(voice.wet, 1, 3).astype(np.float32)
W, out = voice.WORDS, {}


def letters(word):
    w = re.sub(r"[^\w']", "", word)
    return re.sub(r"[^A-Z' ]", "", SAY.get(w, w).upper()).replace(" ", "|")


for name, (first, last, _) in voice.LINES.items():
    a_, b_ = max(first - 3, 0), min(last + 3, len(W) - 1)  # a few words more on both sides, so the edges are right
    t0, t1 = max(W[a_]["start"] - 0.25, 0), W[b_]["end"] + 0.35
    x = torch.tensor(sound[int(t0 * 16000): int(t1 * 16000)])[None]
    with torch.inference_mode():
        e = torch.log_softmax(model(x / x.abs().max() * 0.8)[0], -1)
    ids, owner = [], []
    for n in range(a_, b_ + 1):
        if ids:
            ids.append(number["|"])
            owner.append(None)
        for c in letters(W[n]["word"]) or "|":
            ids.append(number[c])
            owner.append(n)
    path, score = torchaudio.functional.forced_align(e, torch.tensor([ids]), blank=0)
    spans = torchaudio.functional.merge_tokens(path[0], score[0].exp())
    step = x.shape[1] / e.shape[1] / 16000
    for n in range(max(first - 1, a_), min(last + 1, b_) + 1):
        mine = [s for s, o in zip(spans, owner) if o == n]
        if mine:
            out[n] = [round(t0 + mine[0].start * step, 3), round(t0 + mine[-1].end * step, 3)]
    gap = lambda i, j: out[j][0] - out[i][1] if i in out and j in out else 9
    print(f"{name:10s} before {gap(first - 1, first):5.2f} s   after {gap(last, last + 1):5.2f} s   next word: {W[last + 1]['word'] if last + 1 < len(W) else '-':10s} old start {W[first]['start']:.2f} new {out[first][0]:.2f}   old end {W[last]['end']:.2f} new {out[last][1]:.2f}")
(WORK / "words_fine.json").write_text(json.dumps(out))
