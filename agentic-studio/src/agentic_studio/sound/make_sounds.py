"""Makes music, effects and background sound from a description, several takes of each to choose from (ACE-Step 1.5 and Stable Audio 3, on the owner's GPU server).

When:     the film needs music or a sound that nobody has recorded. First write what it should be into MUSIC and EFFECTS of film.py.
Run:      uv run python -m agentic_studio.sound.make_sounds [names]      without names: everything in the two lists that is not there yet
Reads:    MUSIC and EFFECTS of film.py (all options: docs/tools.md), and the recordings they change. Needs FILM.
Writes:   work/takes/<name>_<n>.flac, never over an older one, and work/takes.jpg, a picture of the new takes.
Needs:    the GPU server (project/gpu_server.py), and the "voices" and "music" extras to look at the takes (sound/sound_sheet.py).
Note:     can be stopped and started again at any time: nothing is lost and nothing is made twice.
          Every take has its order in its own tags, also after it was copied: ffprobe -v error -show_entries format_tags <file>
"""
import hashlib
import json
import os
import re
import subprocess
import sys
import threading
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, wait
from functools import partial
from pathlib import Path

from agentic_studio.project import gpu_server
from agentic_studio.project.film_folder import FILM, SOUNDS, WORK, setting

TAKES, PICTURE = WORK / "takes", WORK / "takes.jpg"
ACE, STABLE = "ace-step-1.5", "stable-audio-3"
LONGEST = {ACE: 600, STABLE: 380}  # seconds
ADDRESS = {
    ACE: dict(new="/v1/ace-step15/music/generate", redo="/v1/ace-step15/music/repaint"),  # its /cover is left out: it kept the tempo at best, never the tune
    STABLE: dict(new="/v1/stable-audio3/audio/generate", redo="/v1/stable-audio3/audio/inpaint", close="/v1/stable-audio3/audio/transform"),
}
BOTH = ["text", "seconds", "takes", "seed", "of", "redo", "close"]
OPTIONS = {"MUSIC": BOTH + ["bpm", "key", "beats", "lyrics", "model"], "EFFECTS": BOTH}
MADE_BY_THE_MIX = ["thump", "pop", "whoosh", "pen", "tear", "scratch", "stamp"]
KINDS = [".aac", ".flac", ".m4a", ".mp3", ".ogg", ".opus", ".wav"]  # of recordings, as the server takes them
naming = threading.Lock()  # one take after the other gets its number


# ---- the two lists ---------------------------------------------------------------------------------------------------------------


def need(right, problem):
    if not right:
        raise ValueError(problem)


def number(e, option, low, high, whole=False):
    v = e.get(option, low)
    need(type(v) in ((int,) if whole else (int, float)) and low <= v <= high, f"{option} must be a {'whole ' if whole else ''}number from {low} to {high}, not {v!r}")


def fact(file, what):
    """What ffprobe knows about a sound file: "=duration", or "_tags=" and the name of a tag."""
    return subprocess.run(["ffprobe", "-v", "error", "-show_entries", f"format{what}", "-of", "default=nw=1:nk=1", str(file)], capture_output=True, text=True).stdout.strip()


def order_of(file):
    """The order a take was made from."""
    return json.loads(fact(file, "_tags=order") or "null")


def recording(of):
    """The file that of= means: a take, a sound of the film, or a path."""
    near = [p for folder in (TAKES, SOUNDS) for p in sorted(folder.glob("*")) if of in (p.stem, p.name)]
    file = next((p for p in (*near, FILM / Path(of).expanduser()) if p.is_file()), None)
    need(file, f"of: there is no take, no sound in sounds/ and no file called {of}")
    need(file.suffix.lower() in KINDS, f"of: the server does not take {file.name}, only {' '.join(KINDS)}")
    return file


def lyrics(text):
    """The words to sing, or what is in the text file they name."""
    if text.endswith(".txt"):
        need((FILM / text).is_file(), f"lyrics: there is no file {FILM / text}")
        text = (FILM / text).read_text()
    return "\n".join(line.strip() for line in text.strip().splitlines())


def check_change(e):
    """The options of an entry that changes a recording. Also finds the recording, and how long the result will be."""
    need("redo" in e or "close" in e, "of needs redo=(from, to) or close=0 to 1 with it")
    need(not ("redo" in e and "close" in e), "redo and close do not go together, choose one")
    e["source"], most = recording(str(e["of"])), LONGEST[e["model"]]
    long = fact(e["source"], "=duration")
    need(re.fullmatch(r"[\d.]+", long), f"of: {e['source']} cannot be read as a sound")
    long = float(long)
    need(long <= most, f"of: {e['of']} is {long:.1f} s long, {e['model']} takes at most {most}")
    if "redo" in e:
        r = e["redo"]
        need(type(r) in (tuple, list) and len(r) == 2 and all(type(v) in (int, float) for v in r) and 0 <= r[0] < r[1], f"redo must be (from, to) in seconds, such as (24, 31), not {r!r}")
        need(r[0] <= long + 0.1, f"redo starts at {r[0]} s, but the recording is only {long:.1f} s long")
        need(r[1] <= long + 0.1 or e["model"] == STABLE, f'redo ends at {r[1]} s, but the recording is only {long:.1f} s long. model="{STABLE}" can make it longer')
        need(r[1] <= most + 0.1, f"redo: {e['model']} makes at most {most} s")
        e["redo"] = (min(r[0], long), r[1] if r[1] > long + 0.1 else min(r[1], long))  # a length that was read off is rounded
        long = max(long, e["redo"][1])
    number(e, "close", 0, 1)
    number(e, "seconds", 0, 600)
    need(abs(e.get("seconds", long) - long) < 0.5, f"seconds is not needed with of, the result will be {long:.1f} s long")
    for option in ("key", "beats"):
        need(option not in e or e["model"] == STABLE, f"{option} has no effect when {ACE} changes a recording")
    e["seconds"] = long


def check(kind, name, entry):
    """An entry of film.py, with everything filled in that it leaves out. Stops at the first mistake and names the option."""
    need(isinstance(entry, dict), 'write it as dict(text="...", seconds=...)')
    need(re.fullmatch(r"[\w-]+", name), "the name becomes a file name, so only letters, digits, - and _")
    need(kind == "MUSIC" or name not in MADE_BY_THE_MIX, f'fx("{name}") always plays the sound that mix_sound makes itself, choose another name')
    given = {k: v for k, v in entry.items() if v not in (None, "")}
    for option in given:
        need(option in OPTIONS[kind], f"there is no option {option}, only {', '.join(OPTIONS[kind])}")
    e = dict(kind=kind, name=name, model=ACE if kind == "MUSIC" and "close" not in given else STABLE, takes=3, seed=1) | given
    need(e["model"] in ADDRESS, f'model must be "{ACE}" or "{STABLE}"')
    need("close" not in e or e["model"] == STABLE, f"close works only with {STABLE}, leave model out")
    need(str(e.get("text", "")).strip(), "text is missing: describe what should be heard")
    e["text"] = " ".join(str(e["text"]).split())
    number(e, "takes", 1, 50, whole=True)
    number(e, "seed", 0, 2_000_000_000, whole=True)
    number(e, "bpm", 30, 300, whole=True)
    need(re.fullmatch(r"[A-G][#b♭]? (major|minor)", str(e.get("key", "A minor")), re.I), 'key must look like "A minor" or "F# major"')
    need(e.get("beats", 4) in (2, 3, 4, 6), "beats must be 2, 3, 4 or 6")
    if "lyrics" in e:
        need(e["model"] == ACE, f"lyrics: {STABLE} cannot sing")
        e["lyrics"] = lyrics(str(e["lyrics"]))
    if "of" in e:
        check_change(e)
    else:
        need("redo" not in e and "close" not in e, "redo and close need of=, the recording to change")
        need("seconds" in e, "seconds is missing")
        number(e, "seconds", 10 if e["model"] == ACE else 0.5, LONGEST[e["model"]])
    return e


def for_ace(e, way):
    """The fields for ACE-Step. Tempo and key have fields of their own and stay out of the text."""
    need(not re.search(r"\d ?(?i:bpm)|\b[A-G][#b♭]? (major|minor)\b", e["text"]), f"text: leave tempo and key out of it, {ACE} takes them from bpm= and key=")
    sung, start = e.get("lyrics"), "instrumental, no vocals"
    o = dict(caption=e["text"] if sung or e["text"].lower().startswith(start) else f"{start}, {e['text']}")
    o |= dict(lyrics=sung or "[Instrumental]", instrumental=not sung, num_inference_steps=50, guidance_scale=7)
    need(len(o["caption"]) <= 512, f"text is too long: {len(o['caption'])} characters with what the tool adds, {ACE} takes 512")
    need(len(o["lyrics"]) <= 4096, f"lyrics are too long: {len(o['lyrics'])} characters, {ACE} takes 4096")
    if way == "redo":
        return o | dict(repaint_start=e["redo"][0], repaint_end=e["redo"][1])
    o |= dict(duration=e["seconds"], thinking=not ("bpm" in e and "key" in e))  # thinking: it plans what is not given
    o |= dict(bpm=e["bpm"], time_signature="4") if "bpm" in e else {}
    o |= dict(keyscale=e["key"]) if "key" in e else {}
    return o | (dict(time_signature=f"{e['beats']:g}") if "beats" in e else {})


def for_stable(e, way):
    """The fields for Stable Audio 3. It has none for tempo and key, so they go into the text."""
    text, more = e["text"], {"bpm": f"{e.get('bpm')} BPM", "key": e.get("key"), "beats": f"{e.get('beats')} beats per bar"}
    if text.startswith("TrackType:"):
        for option in more:
            need(option not in e or str(e[option]).lower() in text.lower(), f'{option}: a text that starts with "TrackType:" is sent as it is, so it has to say {more[option]}')
    else:
        text = ("TrackType: SFX. " if e["kind"] == "EFFECTS" else "TrackType: Music, VocalType: Instrumental. ") + ", ".join([text, *(more[o] for o in more if o in e)])
    need(len(text) <= 2000, f"text is too long: {len(text)} characters with what the tool adds, {STABLE} takes 2000")
    o = dict(prompt=text, num_inference_steps=8)
    if way == "redo":
        return o | dict(mask_start=e["redo"][0], mask_end=e["redo"][1])
    if way == "close":
        return o | dict(init_noise_level=round(1 - e["close"], 3))
    return o | dict(duration=e["seconds"])


def takes_of(e):
    """Every take of an entry with its order and its file. New ones get the next free numbers, or their old ones when a run was stopped halfway."""
    way = next((w for w in ("redo", "close") if w in e), "new")
    order = dict(address=ADDRESS[e["model"]][way]) | (for_ace if e["model"] == ACE else for_stable)(e, way)
    if "source" in e:
        order["source"] = hashlib.sha256(e["source"].read_bytes()).hexdigest()
    orders = [order | dict(seed=e["seed"] + k) for k in range(e["takes"])]
    there = {int(m[1]): order_of(p) for p in TAKES.glob("*.flac") if (m := re.fullmatch(rf"{e['name']}_(\d+)", p.stem))}
    have = {orders.index(o): n for n, o in sorted(there.items()) if o in orders}
    firsts = sorted({n - k for k, n in have.items() if n > k})  # the number that take 1 of this order has
    for k, o in enumerate(orders):
        n = have.get(k) or next((f + k for f in firsts if f + k not in there), max(there, default=0) + 1)
        there[n] = o
        yield dict(e=e, order=o, file=TAKES / f"{e['name']}_{n}.flac", new=k not in have)


def read_lists(names):
    """All takes of these entries, or of every entry. Ends here when anything is wrong, before something is sent."""
    lists = {kind: setting(kind, {}) for kind in OPTIONS}
    known = [name for entries in lists.values() for name in entries]
    if not known:
        raise SystemExit('MUSIC and EFFECTS in film.py are empty. An example: MUSIC = {"market": dict(text="playful 1970s Thai funk, warm round bass", seconds=60, bpm=108)}')
    wrong = [f"{n}: there is no such name in MUSIC or EFFECTS, only {', '.join(known)}" for n in names if n not in known]
    wrong += [f"{n}: this name is there twice, but every name needs takes of its own" for n, count in Counter(n.lower() for n in known).items() if count > 1]
    takes = []
    for kind, entries in lists.items():
        for name in entries:
            if name in (names or known):
                try:
                    takes += takes_of(check(kind, name, entries[name]))
                except ValueError as problem:
                    wrong.append(f"{kind} {name}: {problem}")
    if wrong:
        raise SystemExit("\n".join(["film.py is not right yet, nothing was sent:", *wrong]))
    return takes


# ---- making them -----------------------------------------------------------------------------------------------------------------


def save(sound, take):
    """Writes a take with its order in its tags. Under another name first, so that half a file is never taken for a take."""
    e, order = take["e"], take["order"]
    with naming:
        while take["file"].exists() and order_of(take["file"]) != order:  # another run took this number in the meantime
            take["file"] = take["file"].with_stem(re.sub(r"\d+$", lambda n: str(int(n[0]) + 1), take["file"].stem))
        if take["file"].exists():
            return
        tags = dict(take=take["file"].stem, text=e["text"], model=e["model"], seed=order["seed"], of=e.get("of", ""), order=json.dumps(order, ensure_ascii=False))
        part = take["file"].with_suffix(f".{os.getpid()}.part")
        ran = subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "-", "-c", "copy", *(x for k, v in tags.items() for x in ("-metadata", f"{k}={v}")), "-f", "flac", str(part)], input=sound, capture_output=True)
        if ran.returncode:
            raise RuntimeError(f"it could not be saved: {ran.stderr.decode().strip()}")
        part.rename(take["file"])


def make(take):
    """Orders one take, waits for it and saves it."""
    tell, fields = partial(take.__setitem__, "state"), dict(take["order"])
    address = fields.pop("address")
    if fields.pop("source", None):
        fields["source_audio_asset_id"] = gpu_server.upload(take["e"]["source"], tell)
    save(gpu_server.order(address, fields, tell), take)
    tell("ready")


def standing(takes):
    """How far the takes are, in one line."""
    line = []
    for model in ADDRESS:
        count = Counter(t.get("state", "waiting for a turn") for t in takes if t["e"]["model"] == model)
        line += [f"{model}: " + ", ".join(f"{n} {state}" for state, n in count.items())] if count else []
    return ".  ".join(line)


def run(takes):
    """Makes the takes side by side, at most 8 at a time per model. One that fails does not stop the others, but gets the reason."""
    pools = {model: ThreadPoolExecutor(8) for model in ADDRESS}
    jobs = {pools[t["e"]["model"]].submit(make, t): t for t in takes}
    began, said, last, left = time.time(), 0, "", set(jobs)
    while left:
        done, left = wait(left, timeout=15)
        for job in done:
            if isinstance(job.exception(), ConnectionError):
                raise job.exception()
            if job.exception():
                jobs[job].update(state="failed", why=str(job.exception()))
        now, line = int(time.time() - began), standing(takes)
        if line != last or now - said >= 60:
            print(f"{now // 60}:{now % 60:02d}  {line}")
            said, last = now, line


# ---- looking at them -------------------------------------------------------------------------------------------------------------


def faults(e, found):
    """What is wrong with a take, compared with what was ordered."""
    if found["starts"] is None:
        return ["silent"]
    out = []
    if abs(found["seconds"] - e["seconds"]) > 0.5:
        out.append(f"{found['seconds']:.1f} s long instead of {e['seconds']:.1f}")
    if "bpm" in e and not found["steady"]:
        out.append("no steady beat")
    elif "bpm" in e and min(abs(found["bpm"] * f / e["bpm"] - 1) for f in (0.5, 1, 2, 3)) > 0.04:  # the models are often 2 % off, and a fast waltz is heard as one beat a bar
        out.append(f"{found['bpm']:.0f} BPM instead of {e['bpm']}")
    out += [f"a hole from {a:.1f} to {b:.1f} s" for a, b in found["holes"]]
    if e["kind"] == "MUSIC" or e["seconds"] > 10:  # music normally ends 2 to 4 s before the ordered length, a short effect may end at any time
        out += [f"nothing before {found['starts']:.1f} s"] if found["starts"] > 3 else []
        out += [f"nothing after {found['ends']:.1f} s"] if found["seconds"] - found["ends"] > 5 else []
    if e["kind"] == "MUSIC":
        out += ["breaks off at the end"] if found["end"] == "breaks off" else []
        out += ["nobody sings"] if "lyrics" in e and not found["voice"] else []
        out += [f"somebody sings from {a:.1f} to {b:.1f} s" for a, b in found["voice"] if "lyrics" not in e]
    return out


def look_at(takes):
    """Prints what is in the takes and which are faulty, and draws them."""
    from agentic_studio.sound import sound_sheet

    found = [sound_sheet.look(t["file"]) for t in takes]
    sound_sheet.tell(found)
    for t, f in zip(takes, found):
        t["faults"] = faults(t["e"], f)
        print(f"{t['file'].stem}: " + ("FAULTY, " + ", ".join(t["faults"]) if t["faults"] else "nothing wrong"))
    print("picture:", *sound_sheet.draw(found, PICTURE))


def main():
    sys.stdout.reconfigure(line_buffering=True)  # so that progress is seen at once, also through a pipe
    TAKES.mkdir(exist_ok=True)
    for part in TAKES.glob("*.part"):
        if time.time() - part.stat().st_mtime > 600:  # left behind by a run that was killed while it saved
            part.unlink()
    takes = read_lists(sys.argv[1:])
    new = [t for t in takes if t["new"]]
    print("to make:", ", ".join(t["file"].stem for t in new) or "nothing, all takes are there")
    run(new)
    drawn = PICTURE.stat().st_mtime if PICTURE.exists() else 0
    there = [t for t in takes if t["file"].exists()]
    fresh = [t for t in there if t["new"] or t["file"].stat().st_mtime > drawn]  # also those of a run that was stopped before it got here
    if fresh:
        try:
            look_at(fresh)
        except ImportError as missing:
            print(f"The takes are there, but could not be looked at: {missing}. This installs what is missing: uv sync --all-extras")
    if there:
        best = next((t for t in fresh + there if not t.get("faults")), there[0])
        print(f'Now listen, and copy the take you choose. For example:\n   cp "$FILM/work/takes/{best["file"].name}" "$FILM/sounds/{best["e"]["name"]}.flac"')
    failed = {}
    for t in new:
        if "why" in t:
            failed.setdefault(t["why"], []).append(t["file"].stem)
    if failed:
        raise SystemExit("\n".join(f"FAILED {', '.join(names)}: {why}" for why, names in failed.items()))


if __name__ == "__main__":
    try:
        main()
    except (KeyboardInterrupt, ConnectionError) as stop:
        print(str(stop) or "Stopped.", "Nothing is lost: run make_sounds again, and it goes on where it was.", sep="\n", flush=True)
        os._exit(1)  # without waiting for the orders that are still under way
