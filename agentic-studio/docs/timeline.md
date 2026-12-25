# The words of edit.py

`edit.py` is the whole film. It starts with the import and ends with `done(<length in seconds>)`:

```python
from agentic_studio.project.timeline import *

vo("hello", 0.3)
shot(0, 3, "IMG_0001", 4.0, [[0, 0.5, 0.5, 1.0], [1, 0.6, 0.5, 1.2]])
done(3)
```

**Times** are seconds of the film, unless this page says otherwise. **Places** of cards (`x`, `y`) are counted from the top left on a picture whose short side is 1440: 2560x1440 for a wide film, 1440x2560 for an upright one. That stays so in the rough version.

| Word | What it adds |
|---|---|
| [`shot`](#shot) | A piece of a clip |
| [`scene`](#scene) | A picture that is not one clip: strips, a move over a still, a memory |
| [`vo`, `word`, `pop`](#narration) | A narration line; when one of its words is heard; its words lettered into the picture |
| [`say`](#say) | A line of live sound, with its subtitle |
| [`mark`](#mark) | A card on top: sign, price, stamp, tag, torn sign, dots |
| [`fx`, `song`](#sound) | An effect; music |
| [`done`](#done) | The end; also checks everything |

## shot

```python
shot(a, b, clip, start, cam=None, **more)
```

Film seconds `a` to `b` show `clip` (any part of its file name) from its second `start` on. Every shot must begin where the last one ended.

`cam` moves the frame inside the clip, as steps of `[when, x, y, zoom]`. `when` goes from 0 (start of the shot) to 1 (end), `x` and `y` are the middle of the frame inside the clip from 0 to 1, zoom 1 shows as much as fits.

```python
shot(0, 4, "IMG_0001", 12.0, [[0, 0.5, 0.5, 1.0], [1, 0.65, 0.4, 1.3]])      # slow push towards the upper right
shot(4, 6, "IMG_0002", 3.0, speed=0.5, enter="whip")                         # half speed, thrown in from the side
s = shot(6, 9, "IMG_0003", 20.0); fx("pop", s.at(21.4))                      # s.at(): when second 21.4 of the clip is on screen
```

`s.at()` is right only for shots at normal speed.

| Option | Meaning | Without it |
|---|---|---|
| `speed` | A number, or steps `[[when 0 to 1, speed], ...]`. Slow motion is calculated when the clip has too few pictures | 1 |
| `hold` | Freezes when this second of the clip is reached | |
| `calm` | How strongly the shot is steadied; 0 is off | 16 |
| `most` | How far steadying may zoom in to hide the edges. It is steadied less rather than going past this | 1.12 |
| `ease` | How the frame starts and stops: `"both"` soft on both ends, `"in"`, `"out"`, `"line"` even | `"both"` |
| `sharp` | Sharpening | 0.5 |
| `flow` | `True` or `False`: forces calculated in-between pictures on or off | by itself |
| `rich` | Strength of colour | 1.07 |
| `look="home"` | A little warmer and brighter, for rooms | |
| `style` | Colour style, see below | |
| `dim` | Darker, 0 to 1. A number or steps `[[when 0 to 1, amount], ...]` | 0 |
| `bars` | Black bars, 0 to 1. A number or steps `[[seconds since the start of the shot, amount], ...]` | 0 |
| `lower=True` | Moves the picture down below the upper bar, so no head is cut off | |
| `enter` | `"whip"` thrown in, `"zoom"` rushes in, `"flash"` white flash, `"jump"` small kick | hard cut |
| `exit` | `"whip"` thrown out, `"black"` fades to black | hard cut |
| `marker` | A yellow marker over lines of a real sign, see below | |

**Styles:** `"west"` (old western), `"dusk"` (a mild version of it), `"grey"`, `"only:53"` (all grey except the largest thing of one colour; the number is the hue from 0 to 360, 53 is yellow). To let a style fade out during the shot, give a list: `style=[["west", 6.0, 7.2]]` is on from the start of the shot and is gone at film second 7.2 (the first number is not used).

**Marker:** follows the sign while the camera moves.

```python
shot(10, 14, "IMG_0004", 5.0, marker=dict(
    ref=6.0,                                        # a second of the clip in which the sign is seen well
    box=[0.3, 0.2, 0.7, 0.8],                       # where the sign is then: left, top, right, bottom, 0 to 1
    rows=[[11.0, [620, 410], [1240, 405], 28]]))    # film second, left end, right end, half height; pixels of the clip at 1920x1080
```

## scene

```python
scene(a, b, which, **options)
```

**`"strips"`**: narrow windows drop in next to each other; the last one opens up to the whole screen.

```python
scene(9, 12, "strips",
      strips=[["IMG_0001", 1.0, 0.3], ["IMG_0002", 2.0, 0.5], ["IMG_0003", 3.0, 0.6]],   # clip, second, x of the middle
      step=0.15,                                                 # seconds between one strip and the next
      open=11.0,                                                 # when the last one opens
      under=["IMG_0005", 5.0, [[0, 0.5, 0.5, 1.0]]])             # behind them: clip, second, cam
```

**`"picture"`**: a move over a large still, such as one made by `tall_picture`.

```python
scene(12, 16, "picture", file="wall.png",                         # path inside the film folder
      path=[[12, 0.3, 0.4, 1.2], [15.5, 0.6, 0.5, 2.0]],          # film second, x, y, zoom (1 = as wide as the screen)
      rings=[[13, 15.5, 0.5, 0.5, 0.1, 0.06]])                    # red circles: on, off, x, y, half width, half height, 0 to 1
```

**`"memory"`**: a frozen moment, soft and bright, with up to three lines of words.

```python
scene(16, 20, "memory", clip="IMG_0001", at=3.0, cam=[[0, 0.5, 0.5, 1.0], [1, 0.5, 0.5, 1.1]],
      top="In memory of", name="Anna", dates="1950 - 2020",       # leave out name for no words at all
      lines=[16.5, 17.5],                                         # when top and name appear, when dates appears
      black=[0.5, 1.0])                                           # leave out for a white flash; else: seconds of black first, seconds of fade at the end
```

## Narration

```python
end = vo("hello", 0.3)                      # the line from LINES in film.py, at 0.3 s. Gives back when it ends
vo("next", end + 0.4, db=-2)                # db: louder or softer
fx("pop", word("hello", 2, 0.3))            # when word number 2 (counted from 0) of the line that starts at 0.3 is heard
pop("hello", 0.3, y=1200, size=96)          # letters the line into the picture word by word, as in a Short
```

`pop` draws at height `y`, which is 1700 without it. In a Short use about 1550, so that YouTube's own text does not cover it ([shorts.md](shorts.md)). In a wide film 1700 is below the edge: use about 1200.

## say

```python
say(t, window, a, b, who, text, **options)
```

Plays seconds `a` to `b` of a clip's sound at film second `t`, with only the voices, and letters `text` below. `window` is the entry of `WINDOWS` in `film.py` that contains `a` to `b`; run [`separate_voices`](tools.md#separate_voices) first; it also shows how to find `a` and `b` exactly. `who` is `YOU` (white) or `THEM` (yellow). Gives back when it ends.

```python
s = shot(3, 7, "IMG_0002", 12.0)
say(s.at(12.5), "shop", 12.5, 14.0, YOU, "Any discount?")       # lips and sound together
```

| Option | Meaning |
|---|---|
| `row=1` | Puts the subtitle under the one that is already there (an answer) |
| `until` | Keeps the subtitle up to this second. Without it: 0.25 s after the line ends, so the shot should last at least that long |
| `show=False` | No lettering; the line goes into the subtitle file instead |
| `caption=False` | Not in the caption list (the printed timeline and the subtitle file) |
| `x` | Middle of the subtitle, if not the middle of the screen |
| `db` | Louder or softer (0). At -6 or below the line counts as background and steps back for others |
| `pan` | -1 left to 1 right (0) |
| `ride` | Lifts soft words: `[(from, to, dB), ...]` in seconds of the clip |

A line break in `text` breaks the subtitle there.

## mark

```python
mark(kind, a, b, x, y, **options)
```

Lays a card over the picture from `a` to `b`, with its middle at `x`, `y`. `turn` tilts it in degrees.

| Kind | Options |
|---|---|
| `"sign"` | `caps` (small capitals on top), `big` (the red word or number), `small` (small print), `was` (crossed out above `big`), `ink=True` (dark instead of red), `w`, `h` (760, 560), `scale`, `care=False` (no care symbols beside the small print), `enter="slap"` (thrown on instead of dropping in) |
| `"price"` | `caps`, `old`, `new`, `at` (when old turns into new), `small`, `late=True` (small print only after that), and the options of `sign` |
| `"stamp"` | `text`, `size` (about 150 to 220), `sub` |
| `"tag"` | `text`, `big`: a small swing tag, for a counter in the corner |
| `"torn"` | A sign that tears at `tear`: `caps`, `big`, `turn` (must be given) |
| `"dots"` | `steps`: when each of three dots appears; somebody is about to speak |
| `"words"` | Words that pop up one by one: `say`, `steps` (when each word appears), `size` (about 90). `/` starts a new line, `*word*` is yellow. For live lines in a Short, where `say()` sits too low |

```python
mark("sign", 1, 3, 700, 440, caps="DISCOUNT", big="NO", small="not today", turn=-3)
mark("price", 4, 6, 1800, 500, caps="PRICE", old="200", new="150", at=5.2, enter="slap", turn=2)
mark("stamp", 7, 8, 700, 440, text="SOLD", sub="final", size=190, turn=-8)
mark("tag", 8, 10, 2300, 200, text="SHOPS", big="3")
mark("torn", 11, 12.4, 800, 600, caps="NO", big="DEAL", tear=11.6, turn=1)
mark("dots", 13, 14.4, 1280, 1200, steps=[13.1, 13.4, 13.7])
mark("words", 15, 17, 624, 1500, say="Any *discount?* / Not today", steps=[15, 15.2, 16, 16.2], size=90)      # upright film
```

Stamps and slapped cards give the picture a small kick by themselves. Their sound is a separate `fx`.

## Graphics of your own

The cards of `mark` were drawn for a film about a mall. For another look, draw your own graphics in the film's folder: a still for [`scene(..., "picture")`](#scene), or a video with a see-through background that is laid over the drawn film.

```python
# own.py in the film folder. Run: uv run python "$FILM/own.py"
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw

W, H, FPS = 2560, 1440, 30                      # the size of the film
to = Path(__file__).parent / "work/own.mov"
out = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "qtrle", str(to)], stdin=subprocess.PIPE)
for k in range(60):                             # two seconds: a ball flies through the picture
    pic = Image.new("RGBA", (W, H))
    ImageDraw.Draw(pic).ellipse([100 + k * 30, 500, 220 + k * 30, 620], outline="white", width=12)
    out.stdin.write(pic.tobytes())
out.stdin.close()
out.wait()
```

```bash
# 12.5 is the film second at which it starts
ffmpeg -y -i "$FILM/work/picture.mp4" -itsoffset 12.5 -i "$FILM/work/own.mov" -filter_complex "[0:v][1:v]overlay=eof_action=pass" -c:v libx264 -crf 16 -pix_fmt yuv420p "$FILM/work/picture_own.mp4"
```

Then join the sound to `picture_own.mp4` instead of `picture.mp4`. Do this again after every new drawing of the film.

## Sound

```python
fx("stamp", 7, -9)                                        # name, film second, dB (-16 without it)
fx("crowd", 10, -20, start=0.1, long=0.6, hit=0.05)       # a file sounds/crowd.*
song("music", 0, 45, at=12.0, db=-2, up=0.02, down=0.6)   # sounds/music.*, film seconds 0 to 45, from second 12 of the song
song("music", 50, 70, stop=0.8)                           # the tape slows down to nothing in the last 0.8 s
```

- Effects made without a file: `thump`, `pop` (also `pitch=1.2`), `whoosh`, `pen`, `tear`, `scratch`, `stamp`.
- For a file: `start` and `long` cut a part out of it, `hit` is the second in that part that must fall on the given time.
- Music gets quieter by itself while somebody talks. Options of `song` and their usual values: `at=0` (second of the song to start from), `db=0`, `up=0.02` and `down=0.3` (seconds of fading in and out), `stop=0`. For a soft ending set `down` to a second or more.

## done

`done(length)` is always the last line. It fixes the length and prints what does not fit: gaps, overlaps, people talking over each other, subtitles over a cut, two subtitles in one row. Run it on its own with the [timeline check](tools.md#the-timeline-check).
