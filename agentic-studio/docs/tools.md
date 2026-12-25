# The tools

Run everything from the `agentic-studio/` folder, after `uv sync --all-extras`. Give files as full paths. Where it says **needs FILM**, first run `export FILM=<the film folder>`. There is no `--help`: this page and the top of every source file are the help.

| I want to... | Tool |
|---|---|
| see what is in a clip | [contact_sheet](#contact_sheet) |
| know what is said in a clip, a recording or the finished film | [transcribe](#transcribe) |
| turn a rambling recording into clean narration lines | [cut_narration](#cut_narration), [align_words](#align_words) |
| use talk from a clip that has music around it | [separate_voices](#separate_voices) |
| check the timeline for mistakes | [the timeline check](#the-timeline-check) |
| look at single pictures, or draw the film | [render_film](#render_film) |
| build the sound | [mix_sound](#mix_sound) |
| join picture and sound | [ffmpeg](#joining-picture-and-sound) |
| make the subtitle file | [write_subtitles](#write_subtitles) |
| check the finished film | [check_film](#check_film) |
| fill an upright screen from a tilting wide shot | [tall_picture](#tall_picture) |
| make a small sign readable | [sharp_still](#sharp_still) |
| make a thumbnail | [thumbnail_parts](#thumbnail_parts) |

Films are described in `film.py` (settings, explained in [film-template/film.py](../film-template/film.py)) and `edit.py` (the timeline, explained in [timeline.md](timeline.md)).

## Footage

### contact_sheet

Many small pictures of a clip or film on one sheet, each with its time.

```bash
uv run python -m agentic_studio.footage.contact_sheet <video> <out.jpg> [from] [to] [seconds between pictures] [columns] [width of one picture]
uv run python -m agentic_studio.footage.contact_sheet ~/Movies/trip/IMG_0001.MOV /tmp/sheet.jpg 10 40 1
```

- Without the last five: the whole video, one picture every 2 s, 6 columns, 320 pixels wide. That misses short shots and cards: use 0.5 when you look for something.
- HDR clips look paler here than in the film.

### tall_picture

Joins the frames of a tilting shot into one tall picture, for an upright screen or for `scene(..., "picture")`. **Needs FILM.**

```bash
uv run python -m agentic_studio.footage.tall_picture <clip> <from> <to> <second whose view it keeps> <out.png>
```

- `<clip>` is any part of the file name of a clip in `CLIPS`.
- Corners that no frame reached are filled in softly from what is beside them. Look at them before using the picture.

### sharp_still

A sharp still of something small, such as a sign, from 40 neighbouring frames. The detail is real, nothing is made up. **Needs FILM.**

```bash
uv run python -m agentic_studio.footage.sharp_still <clip> <second> <x0> <y0> <x1> <y1> <out.png>
```

- The box is in 1920x1080 pixels, whatever the clip's size. The result is three times the size of the box.
- It needs something flat with visible texture. If it stops with an error, move the second or enlarge the box.

### Used by other tools

- `footage/clip_camera.py` reads, steadies and reframes the clips for the renderer. What it does is set in `shot()`.
- `footage/hdr_to_normal_colour.py` makes the colour table for iPhone HDR clips. It runs by itself when a film uses one.

## Speech

### transcribe

Writes down what is said, word by word. Runs on this Mac; nothing is sent anywhere.

```bash
uv run python -m agentic_studio.speech.transcribe <any video or sound file>    # the text, and words heard twice in a row
uv run python -m agentic_studio.speech.transcribe                              # needs FILM: the film's own recording, with word numbers
```

- Without a file it reads `RECORDING` and writes `work/words.json`. The printed word numbers go into `LINES`.
- For any other file it prints one time for every stretch of speech, not for every word. That time can be more than half a second off when music plays. For the exact seconds of a line, see [separate_voices](#separate_voices).
- A clip without sound stops it with "Output file does not contain any stream".
- Quiet parts can bring made-up text such as "Thank you".
- Downloads its model (about 1.6 GB) the first time.

### cut_narration

Cuts the recording into the lines named in `LINES`, restores a natural tone, tightens the pauses, makes all lines equally loud. **Needs FILM.**

```bash
uv run python -m agentic_studio.speech.cut_narration
```

- Reads `work/words.json`, and `work/words_fine.json` once it exists.
- Writes `work/vo/<line>.wav` and `work/vo/lines.json`. Prints every line like `hello 2.57 +0.00 +0.12 Welcome to...`: its length, and the seconds kept before and after it. `tone lift dB` is how much each pitch was raised or lowered; nothing to do there.
- Only the first channel of the recording is used.
- If a piece of the neighbouring word is heard in a line, set `JOIN` in `film.py`: `{number of the word before the cut: second of the cut}`. Choose a second between the end of that word and the start of the next, both in `work/words_fine.json`.
- `REPAIR` in `film.py` lifts soft sounds: `{line: [(from, to, dB)]}`, in seconds of the line's own file.

### align_words

Finds the exact start and end of every word used. Always run it, then run `cut_narration` again. **Needs FILM.**

```bash
uv run python -m agentic_studio.speech.align_words
```

- Reads `work/words.json`; writes `work/words_fine.json`. Only for the narration, not for live lines.
- `before` and `after` are the pauses to the neighbouring words in the recording. Below about 0.1 s the words touch: check that line, and see `JOIN` above. 9.00 means there is no neighbouring word.
- The numbers 1 to 10, 100, 200 and 1000 are known. Put others that are spoken into `SAY` in `film.py`: `{"150": "one hundred fifty"}`.
- English only. Downloads its model (over 1 GB) the first time.

### separate_voices

Takes the voices out of the music and noise around them. **Needs FILM.**

```bash
uv run python -m agentic_studio.speech.separate_voices [names]
```

- Without names: every entry of `WINDOWS` in `film.py`.
- Writes `work/live/<name>_voice.wav`, which the mix uses, and `work/live/<name>_rest.wav`, for checking.
- Run it again when an entry of `WINDOWS` changes.
- To find the exact seconds of a line for `say()`, let ffmpeg list the silences in the separated voice:

  ```bash
  ffmpeg -hide_banner -i "$FILM/work/live/<name>_voice.wav" -af silencedetect=noise=-35dB:d=0.25 -f null - 2>&1 | grep -o "silence_.*"
  ```

  Speech is between a `silence_end` and the next `silence_start`. These are seconds of the stretch: add the first second of its `WINDOWS` entry. If nothing is found, raise -35dB towards -25dB.

## Picture

### The timeline check

Reads `edit.py` and reports gaps, overlaps, people talking over each other, and subtitles over a cut. Takes about a second. **Needs FILM.**

```bash
uv run python -c "from agentic_studio.project import film_folder; film_folder.plan()"
```

### render_film

Draws the film, without sound. **Needs FILM.**

```bash
uv run python -m agentic_studio.picture.render_film still 12.5 40 61.2                 # single pictures at these seconds
ROUGH=1 uv run python -m agentic_studio.picture.render_film film "$FILM/work/rough.mp4"  # small and quick
WORKERS=6 uv run python -m agentic_studio.picture.render_film film                     # full size, to work/picture.mp4
uv run python -m agentic_studio.picture.render_film film "$FILM/work/part.mp4" 30 45   # only the shots between these seconds
uv run python -m agentic_studio.picture.render_film patch "$FILM/work/picture.mp4" 42  # draws the piece around 42 s again
```

| Setting | Meaning |
|---|---|
| `ROUGH=1` | Short side 720 instead of 1440, faster and less sharp |
| `WORKERS=6` | How many pieces are drawn at the same time (5 without it) |
| `OUT=<folder>` | Where `still` puts its pictures (`work/` without it) |

- The film is drawn in pieces: groups of whole shots, about 11 seconds each. More `WORKERS` only helps when there are more pieces, and `patch` saves nothing on a very short film.
- `patch` needs the pieces of the last whole film (`work/parts/`, or `work/rough/` with `ROUGH=1`), and is only right when no shot became longer or shorter. After drawing only a part with `film`, draw the whole film before using `patch`.

### thumbnail_parts

Pieces for thumbnails, used from a short script in the film folder. For wide films, at full size; `frame` takes only 1920x1080 clips and does not correct HDR. **Needs FILM** and a finished `edit.py`.

```python
# thumbnail.py in the film folder. Run: uv run python "$FILM/thumbnail.py"
from agentic_studio.picture import cards_and_subtitles as cards, thumbnail_parts as parts

pic = parts.frame("IMG_0001", 5.0, 0.5, 0.45, 1.3)      # clip, second, middle of the part (0 to 1), zoom
pic = parts.dim(pic, "left")                             # darker side for the words: left, right, top or bottom
pic = parts.glow(pic, 1700, 600, 500, 600)               # light on a face: x, y, width, height on 2560x1440
cards.put(pic, cards.sign("ANY DISCOUNT?", "NO"), 700, 620, scale=1.4, turn=-4)
cards.put(pic, cards.stamp("150", size=220), 1900, 1100, turn=7)
parts.save(pic, "/full/path/thumbnail.jpg")              # 1920x1080
```

### Used by other tools

- `picture/cards_and_subtitles.py` draws signs, stamps, tags, dots and subtitles, for `mark()` and `say()`.
- `picture/word_captions.py` draws words that pop up as they are spoken, for `pop()`.

## Sound

### mix_sound

Builds the whole sound from `edit.py`: narration in front, live voices just behind it, music and effects that make room for both. **Needs FILM.**

```bash
uv run python -m agentic_studio.sound.mix_sound
```

- Reads `work/vo/`, `work/live/`, and music and sound files from the film's `sounds/` folder.
- Writes `work/sound.wav` at -14 LUFS (what YouTube wants), and `work/voice_only.wav` and `work/rest_only.wav` to check it.
- Needs about 6 GB of memory for a 5-minute film. Never run several at once.
- `very quiet lines that were cleaned and lifted:` with nothing behind it means there were none. Check the ones it names: they can sound rough. The "matmul" warnings are harmless, see [lessons](lessons.md#sound).

## Delivery

### Joining picture and sound

```bash
ffmpeg -y -i "$FILM/work/picture.mp4" -i "$FILM/work/sound.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -movflags +faststart "$FILM/final.mp4"
```

### write_subtitles

The subtitle file for the CC button and, if wanted, a readable timeline of every line, card and shot. **Needs FILM.**

```bash
uv run python -m agentic_studio.delivery.write_subtitles "$FILM/final.srt" "$FILM/work/timeline.txt"
```

- Live lines are already lettered into the picture, so the file has only the narration and the live lines with `show=False`.
- `TEXT` in `film.py` corrects how a line is written.

### check_film

Size, steady speed, black or frozen pictures, loudness. Works on any video.

```bash
uv run python -m agentic_studio.delivery.check_film <film.mp4>
```

- Frozen pictures are normal where the film holds a still.
- It does not hear words: also run `transcribe` on the finished film.
