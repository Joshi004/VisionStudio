"""Plays a tune that you write as notes, with the simple instruments of the Mac. sound/make_sounds.py can then turn it into a real-sounding orchestra or band.

When:     music has to do something at an exact second, such as stopping for a joke, hitting a cut or ending with the film. The music models do not follow times, but they keep
          the notes and the pauses of a recording. Also when the film needs a tune that everybody knows, such as an old carol.
Run:      write a short script in the film's folder that uses Tune (example in docs/tools.md). Later, to check takes that were made from the tune:
          uv run python -m agentic_studio.sound.play_tune <tune.json> <take> [<take> ...]
Writes:   the tune as a sound file, and its notes beside it (.json).
Needs:    Apple's command line tools (xcode-select --install): play_tune.swift plays the instruments.
"""
import json
import random
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

STEP = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
INSTRUMENTS = {  # their numbers in General MIDI; Tune.play also takes any other of these numbers, from 0
    "piano": 0, "celesta": 8, "glockenspiel": 9, "music box": 10, "vibraphone": 11, "marimba": 12, "xylophone": 13, "bells": 14, "organ": 19, "accordion": 21, "harmonica": 22,
    "guitar": 24, "electric guitar": 27, "bass": 32, "bass guitar": 33, "violin": 40, "cello": 42, "double bass": 43, "tremolo": 44, "plucked": 45, "harp": 46, "timpani": 47,
    "strings": 48, "choir": 52, "trumpet": 56, "trombone": 57, "tuba": 58, "muted trumpet": 59, "horn": 60, "brass": 61, "saxophone": 66, "oboe": 68, "bassoon": 70, "clarinet": 71,
    "piccolo": 72, "flute": 73, "recorder": 74, "whistle": 78, "sitar": 104, "banjo": 105, "bagpipe": 109, "fiddle": 110, "steel drum": 114}
DRUMS = {"kick": 36, "snare": 38, "clap": 39, "hat": 42, "tom": 45, "openhat": 46, "cymbal": 49, "ride": 51, "tambourine": 54, "cowbell": 56, "bongo": 60, "conga": 63, "shaker": 70,
         "woodblock": 76, "triangle": 81, "sleigh": 83}


def pitch(name):
    """The number of a note: C4 is the middle C, F#4 a half step above F4, Bb3 a half step below B3."""
    if name in DRUMS:
        return DRUMS[name]
    m = re.fullmatch(r"([A-G])([#b]?)(\d)", name)
    if not m:
        raise SystemExit(f"{name} is no note. Write C4, F#4, Bb3, - for a pause, or a drum: {', '.join(DRUMS)}")
    return 12 * (int(m[3]) + 1) + STEP[m[1]] + {"#": 1, "b": -1, "": 0}[m[2]]


class Tune:
    def __init__(self, bpm):
        self.beat, self.parts, self.lead, self.dice = 60 / bpm, {}, [], random.Random(1)

    def play(self, instrument, at, notes, loud=0.7, up=0, pan=0.0, short=0.93, lead=False):
        """One instrument, from beat `at` on. Gives back the beat after its last note.
        notes: "C5 D5/2 E5*2 - [C4 E4 G4]" = one beat, half a beat, two beats, a pause, three notes together. For "drums": "kick hat snare hat".
        loud: 0 to 1. up: half steps higher, 12 = an octave. pan: -1 left to 1 right. short: how much of its time a note is held. lead=True: this is the tune, for the check."""
        drums = instrument == "drums"
        program = 0 if drums else INSTRUMENTS.get(instrument, instrument)
        if not isinstance(program, int):
            raise SystemExit(f"there is no instrument {instrument}, only {', '.join(INSTRUMENTS)}, drums, or a number from 0 to 127")
        part = self.parts.setdefault((program, drums, pan), dict(program=program, drums=drums, pan=pan, notes=[]))
        for names, by, much in re.findall(r"(\[[^\]]+\]|[^\s*/]+)([*/]?)([\d.]*)", notes):
            beats = float(much or 1) if by != "/" else 1 / float(much)
            for name in names.strip("[]").split() if names != "-" else []:
                n, start = pitch(name) + (0 if drums else up), at * self.beat
                part["notes"].append(dict(at=max(start + self.dice.uniform(-0.006, 0.006), 0), long=beats * self.beat * short, pitch=n, loud=round(min(max(loud * 127 + self.dice.uniform(-5, 5), 1), 127))))
                if lead:
                    self.lead.append((start, beats * self.beat, n))
            at += beats
        return at

    def save(self, file, ring=1.5):
        """Writes the sound and its notes. ring: seconds after the last note."""
        file, parts = Path(file).expanduser(), list(self.parts.values())
        seconds = max(n["at"] + n["long"] for p in parts for n in p["notes"]) + ring
        notes = file.with_suffix(".json")
        notes.write_text(json.dumps(dict(seconds=seconds, lead=sorted(self.lead), parts=parts)))
        with tempfile.TemporaryDirectory() as folder:
            done = subprocess.run(["swift", str(Path(__file__).with_suffix(".swift")), str(notes), f"{folder}/tune.wav"], capture_output=True, text=True)
            if done.returncode:
                raise SystemExit(done.stderr[-1500:])
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{folder}/tune.wav", "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "44100", *(["-b:a", "224k"] if file.suffix == ".mp3" else []), str(file)], check=True)
        print(f"{file}: {seconds:.2f} s, {sum(len(p['notes']) for p in parts)} notes. A beat lasts {self.beat:.4f} s")


def heard(lead, take, rate=22050, size=8192):
    """How much of the lead is among the two strongest of the 12 pitches at its moment, and how many seconds late (or early, below 0) it is in the take."""
    x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(take), "-ac", "1", "-ar", str(rate), "-f", "f32le", "-"], capture_output=True, check=True).stdout, "<f4")
    low, high, tone = min(n for *_, n in lead), max(n for *_, n in lead) + 13, np.fft.rfftfreq(size, 1 / rate)
    rows = [(k % 12, np.abs(12 * np.log2(np.maximum(tone, 1) / 440) + 69 - k) < 0.35) for k in range(low, high)]

    def found(late):
        hits = 0
        for at, long, n in lead:
            a = max(int((at + late + 0.03) * rate), 0)
            part = x[a: a + min(int(long * rate), size)]
            if len(part) < 200:
                continue
            strong, sound = np.zeros(12), np.abs(np.fft.rfft(part * np.hanning(len(part)), size))
            for k, near in rows:
                strong[k] += sound[near].max(initial=0) ** 2
            hits += n % 12 in strong.argsort()[-2:]
        return hits / len(lead)

    return max((found(k / 50), -abs(k), k / 50) for k in range(-10, 11))[::2]


if __name__ == "__main__":
    if len(sys.argv) < 3:
        raise SystemExit("give the notes (.json) of a tune and the takes to check")
    tune = json.loads(Path(sys.argv[1]).read_text())["lead"]
    if not tune:
        raise SystemExit("no instrument was marked with lead=True, so there is no tune to look for")
    print(f"how much of the {len(tune)} notes of the lead can be heard (90 % and more is good, music without this tune has 20 to 40 %)")
    for file in sys.argv[2:]:
        share, late = heard(tune, file)
        print(f"{Path(file).stem:24s} {share:4.0%}" + (f"   {abs(late):.2f} s {'late' if late > 0 else 'early'}" if abs(late) > 0.03 else ""))
