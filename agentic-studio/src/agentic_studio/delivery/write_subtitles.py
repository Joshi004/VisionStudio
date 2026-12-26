"""Writes the subtitle file for the CC button and, for checking, a readable timeline of every line, card and shot.

When:     at the end, or whenever you want to read the film from top to bottom.
Run:      uv run python -m agentic_studio.delivery.write_subtitles <film.srt> [timeline.txt]
Reads:    edit.py, work/vo/lines.json, TEXT of film.py (how a line is written, if not as the recogniser heard it). Needs FILM.
Writes:   the two files. Also prints the captions that are too short to read.
Note:     live lines are already lettered into the picture, so the file has only those that are not: otherwise they would show twice.
"""
import contextlib, io, sys, textwrap

from agentic_studio.project.film_folder import plan

with contextlib.redirect_stdout(io.StringIO()):
    edit = plan()

LEAST, GAP, PER_LINE = 0.9, 0.04, 42


def stamp(t):
    ms = int(round(t * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def pieces(a, b, text):
    """Splits a long line into captions of at most two lines, timed by the number of letters."""
    lines = textwrap.wrap(text, PER_LINE)
    parts = [" ".join(lines[i:i + 2]) for i in range(0, len(lines), 2)]
    total, t = sum(map(len, parts)), a
    for p in parts:
        e = t + (b - a) * len(p) / total
        yield [t, e, p]
        t = e


def captions():
    out = []
    for a, b, text, who in sorted(c for c in edit.captions if c[3] == "voice" or c[0] in edit.unseen):
        out += [c + [who] for c in pieces(a, b, text)]
    for i, c in enumerate(out):
        after = min([q[0] for q in out[i + 1: i + 2]] + [q["a"] for q in edit.subs if q["a"] > c[0] + 0.5], default=edit.LENGTH)  # gone before the next line, or before lettering in the picture
        c[1] = min(max(c[1] + 0.15, c[0] + LEAST), max(after - GAP, c[0] + 0.3))
    return out


def clock(t):
    return f"{int(t // 60)}:{t % 60:05.2f}"


if __name__ == "__main__":
    caps = captions()
    with open(sys.argv[1], "w") as f:
        for i, (a, b, text, _) in enumerate(caps, 1):
            f.write(f"{i}\n{stamp(a)} --> {stamp(b)}\n" + "\n".join(textwrap.wrap(text, PER_LINE)) + "\n\n")
    short = [c for c in caps if len(c[2]) / (c[1] - c[0]) > 24]
    print(len(caps), "captions,", len(short), "shown for less time than it takes to read them:", *[f"{clock(c[0])} {c[2]}" for c in short], sep="\n  ")
    if len(sys.argv) > 2:
        rows = [(a, f"{clock(a)}-{clock(b)}  {dict(voice='NARRATOR (recorded later)', you='LIVE, you', them='LIVE, somebody else')[w]}: {t}") for a, b, t, w in sorted(edit.captions)]
        for m in edit.marks:
            words = " | ".join(str(m[k]) for k in ("caps", "big", "old", "new", "text", "sub", "small", "left", "right", "say", "file") if m.get(k))
            rows.append((m["a"], f"{clock(m['a'])}-{clock(m['b'])}  CARD ON SCREEN ({m['kind']}): {words}"))
        for s in edit.shots:
            rows.append((s["a"], f"{clock(s['a'])}-{clock(s['b'])}  PICTURE: " + (f"clip {s['clip']} from {s['in']:.2f} s" if "in" in s else f"{s.get('kind', 'drawn')} scene")))
        open(sys.argv[2], "w").write("\n".join(r for _, r in sorted(rows, key=lambda r: r[0])) + "\n")
