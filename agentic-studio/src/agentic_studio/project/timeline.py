"""The words a film's edit.py is written in: every shot, spoken line, card, subtitle, effect and song with its time in seconds.

docs/timeline.md explains every word with its options and examples.

Used by:  edit.py, which starts with `from agentic_studio.project.timeline import *` and ends with done(<length>).
          picture/render_film.py draws the result, sound/mix_sound.py builds the sound, delivery/write_subtitles.py writes the subtitles.
Reads:    work/vo/lines.json (the narration lines, made by speech/cut_narration.py).
Places:   counted on a picture whose short side is 1440: 2560x1440 for a wide film, 1440x2560 for an upright one, whatever size is drawn.
"""
import json

from agentic_studio.project.film_folder import WORK, setting

FPS = 30
STORE = WORK / "vo/lines.json"
LINES = json.loads(STORE.read_text()) if STORE.exists() else {}  # made by speech/cut_narration.py
TEXT = setting("TEXT", {})
shots, marks, subs, voice, live, effects, songs, dulls, captions = [], [], [], [], [], [], [], [], []
unseen = set()  # start times of live lines that are not lettered into the picture
YOU, THEM = "you", "them"
LENGTH = FRAMES = None


class Shot(dict):
    def at(self, second):
        """When a moment of the clip is on the screen (shots at normal speed)."""
        return self["a"] + second - self["in"]


def shot(a, b, clip, start, cam=None, **more):
    """Film seconds a to b show the clip (any part of its file name) from `start` on. cam: keyframes [when 0-1, x 0-1, y 0-1, zoom].
    More: speed (number or [[when, speed]]), calm (steadying, 0 = off), hold (freeze on this second of the clip), sharp, style ("west", "dusk", "grey", "only:<hue>"), look="home",
    dim, stops (brightness before the highlights are lost, -1 = half the light), bars (black bars 0-1), lower, up (upright films: moves the picture up), enter ("whip", "zoom", "flash", "jump"), exit ("whip", "black"),
    marker (over lines of a real sign), stick (a picture on something that moves, or hides something on it)."""
    s = Shot(kind="clip", a=a, b=b, clip=clip, **{"in": start}, **more)
    s["cam"] = [[*k, 1.0] if len(k) == 3 else list(k) for k in (cam or [[0, 0.5, 0.5, 1.0]])]
    shots.append(s)
    return s


def scene(a, b, which, **more):
    """A shot that is not one clip: "strips", "picture" or "memory" (options in docs/timeline.md)."""
    s = Shot(kind=which, a=a, b=b, **more)
    shots.append(s)
    return s


def vo(name, t, db=0.0):
    """A line of the recording. Gives back when it ends."""
    if name not in LINES:
        raise SystemExit(f"no line called {name}: put it in LINES of film.py and run speech/cut_narration.py")
    voice.append(dict(name=name, t=t, a=0.0, b=LINES[name]["long"], db=db))
    captions.append([t, t + LINES[name]["long"], TEXT.get(name) or " ".join(w[0] for w in LINES[name]["words"]), "voice"])
    return t + LINES[name]["long"]


def word(name, n, t):
    """When word number n of a line that starts at t is heard."""
    return t + LINES[name]["words"][n][1]


def pop(name, t, y=1700, size=96):
    """Letters a line of the recording into the picture word by word, as in a Short. At most four words stand together."""
    said = LINES[name]["words"]
    for i in range(0, len(said), 4):
        group = said[i: i + 4]
        end = t + (said[i + 4][1] if i + 4 < len(said) else LINES[name]["long"] + 0.2)
        marks.append(dict(kind="words", a=t + group[0][1], b=end, x=None, y=y, size=size, say=" ".join(w[0] for w in group), steps=[t + w[1] for w in group]))


def say(t, window, a, b, who, text, row=0, show=True, until=None, db=0.0, pan=0.0, caption=True, x=None, ride=()):
    """A line of live sound, a to b in seconds of its clip, heard from t on. A line break in the text breaks the subtitle there. Row 1 puts the subtitle under the line before. ride lifts soft words: from, to, dB."""
    live.append(dict(t=t, window=window, a=a, b=b, db=db, pan=pan, ride=ride))
    if show:
        subs.append(dict(a=max(t - 0.04, 0), b=until or t + b - a + 0.25, text=text, who=who, row=row, x=x))
    if caption:
        captions.append([t, t + b - a, text.replace("\n", " "), who])
        if not show:
            unseen.add(t)
    return t + b - a


def mark(kind, a, b, x=None, y=None, **more):
    """Something laid over the picture: "sign", "price" (old, new, at), "stamp" (text, size), "tag" (text, big), "torn" (a sign that tears at `tear`), "dots" (steps), "words" (say, steps, size), "picture" (file, wide)."""
    marks.append(dict(kind=kind, a=a, b=b, x=x, y=y, **more))


def fx(name, t, db=-16, **more):
    """An effect: thump, pop, whoosh, pen, tear, scratch and stamp are made by sound/mix_sound.py, any other name is a file in the film's sounds/ folder (start, long, hit in seconds)."""
    effects.append(dict(name=name, t=t, db=db, **more))


def song(name, a, b, at=0.0, db=0.0, up=0.02, down=0.3, stop=0.0):
    """Music from sounds/<name>.*, film seconds a to b, from second `at` of the song. stop: the tape slows down to nothing in that many seconds."""
    songs.append((name, a, b, at, db, up, down, stop))


def dull(a, b, above=900, db=2.0, glide=(0.15, 0.05)):
    """From film second a to b the music sounds as if somebody stood in front of it: the tones above this many Hz go. glide: seconds until it is dull, seconds until it is clear again at b."""
    dulls.append((a, b, above, db, glide))


def clock(t):
    return f"{int(t // 60)}:{t % 60:05.2f}"


def done(length):
    """Last line of every edit.py: fixes the length and says what does not fit."""
    global LENGTH, FRAMES
    LENGTH, FRAMES, at = length, round(length * FPS), 0
    for s in shots:
        s["first"], s["frames"] = round(s["a"] * FPS), round(s["b"] * FPS) - round(s["a"] * FPS)
        if s["first"] != at:
            print("GAP or overlap before", s.get("clip", s["kind"]), "at", clock(s["a"]))
        at = s["first"] + s["frames"]
    if at != FRAMES:
        print("the last shot ends at", clock(at / FPS), "but the film at", clock(length))
    talk = sorted([(x["t"], x["t"] + x["b"] - x["a"], x["name"]) for x in voice] + [(x["t"], x["t"] + x["b"] - x["a"], f"{x['window']} {x['a']}") for x in live if x["db"] > -6])
    for p, q in zip(talk, talk[1:]):
        if q[0] < p[1] - 0.12:
            print(f"talking over each other: {p[2]} ends {clock(p[1])}, {q[2]} starts {clock(q[0])}")
    for q in subs:  # a subtitle belongs to one shot, and two never share a row
        if any(q["a"] + 0.08 < x["a"] < q["b"] - 0.03 for x in shots):
            print("subtitle over a cut:", clock(q["a"]), q["text"])
        for o in subs:
            if o is not q and o["row"] == q["row"] and q["a"] < o["a"] < q["b"] - 0.04:
                print("two subtitles in one row:", clock(o["a"]), q["text"], "/", o["text"])
    print(f"{clock(length)}, {len(shots)} shots, {len(voice)} recorded lines, {len(live)} live lines, {len(marks)} cards, {len(effects)} effects, {len(songs)} pieces of music")
