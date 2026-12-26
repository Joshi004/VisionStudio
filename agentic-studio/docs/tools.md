# The tools

Run everything from the `agentic-studio/` folder, after `uv sync --all-extras`. Give files as full paths. Where it says **needs FILM**, first run `export FILM=<the film folder>`. There is no `--help`: this page and the top of every source file are the help.

| I want to... | Tool |
|---|---|
| see what is in a clip | [contact_sheet](#contact_sheet) |
| know what is said in a clip, a recording or the finished film | [transcribe](#transcribe) |
| turn a rambling recording into clean narration lines | [cut_narration](#cut_narration), [align_words](#align_words) |
| use talk from a clip that has music around it | [separate_voices](#separate_voices) |
| know what a song, a clip or the mix sounds like, or compare takes | [sound_sheet](#sound_sheet) |
| order music, an effect or background sound | [make_sounds](#make_sounds) |
| have music that stops, changes or ends at exact seconds | [play_tune](#play_tune) |
| check the timeline for mistakes | [the timeline check](#the-timeline-check) |
| look at single pictures, or draw the film | [render_film](#render_film) |
| build the sound | [mix_sound](#mix_sound) |
| join picture and sound | [ffmpeg](#joining-picture-and-sound) |
| make the subtitle file | [write_subtitles](#write_subtitles) |
| check the finished film | [check_film](#check_film) |
| fill an upright screen from a tilting wide shot | [tall_picture](#tall_picture) |
| make a small sign readable | [sharp_still](#sharp_still) |
| print something on a moving back, box or umbrella | [`stick` in `shot()`](timeline.md#shot) |
| find memes | [find_memes](#find_memes) |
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

- The box is in 1920x1080 pixels, whatever the clip's size (1080x1920 when it was filmed upright). The result is three times the size of the box.
- It needs something flat with visible texture. If it stops with an error, move the second or enlarge the box.

### find_memes

Meme pictures and meme sounds for a few words, the pictures on one sheet. **Needs FILM.**

```bash
uv run python -m agentic_studio.footage.find_memes "one hour later" "confused math lady"
```

- Writes `work/memes/`: the files, `sheet.jpg`, and `sources.txt`, which says where each one came from. Copy what you use into the film folder, with its line of `sources.txt`.
- The words are sent to imgflip.com (pictures) and myinstants.com (sounds). So use general words only, never names, places or anything else from the film.
- Search for the name that a meme goes by. Both sites also list things that have little to do with your words: look at the sheet, and listen or look at the length of a sound.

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
| `FREE=1` | Upright films: a red frame in the pictures of `still` shows the part that [YouTube leaves free](shorts.md#the-part-of-the-screen-that-stays-free) |

- The film is drawn in pieces: groups of whole shots, about 11 seconds each. More `WORKERS` only helps when there are more pieces, and `patch` saves nothing on a very short film.
- `patch` needs the pieces of the last whole film (`work/parts/`, or `work/rough/` with `ROUGH=1`), and is only right when no shot became longer or shorter. After drawing only a part with `film`, draw the whole film before using `patch`.

### thumbnail_parts

Pieces for thumbnails, used from a short script in the film folder, for wide and upright films, at full size. **Needs FILM** and a finished `edit.py`; `cut_out` needs macOS 14 and Apple's command line tools.

```python
# thumbnail.py in the film folder. Run: uv run python "$FILM/thumbnail.py"
from agentic_studio.picture import cards_and_subtitles as cards, thumbnail_parts as parts

pic = parts.frame("IMG_0001", 5.0, 0.5, 0.45, 1.3)      # clip, second, middle of the part (0 to 1), zoom
pic = parts.dim(pic, "left")                             # darker side for the words: left, right, top or bottom
pic = parts.glow(pic, 1700, 600, 500, 600)               # light on a face: x, y, width, height in pixels of the film (SIZE)
cards.put(pic, cards.sign("ANY DISCOUNT?", "NO"), 700, 620, scale=1.4, turn=-4)
cards.put(pic, cards.stamp("150", size=220), 1900, 1100, turn=7)
parts.save(pic, "/full/path/thumbnail.jpg")              # 1920x1080, or 1080x1920 for an upright film
```

Somebody cut out of one clip, in front of a picture from another:

```python
page = parts.frame("IMG_0002", 34.1)                     # the place
pic = parts.clear("IMG_0001", 5.0)                       # the person: a whole picture of the clip, its noise reduced with the pictures beside it
page = parts.paste(page, pic, parts.cut_out(pic), 1.9, -300, -640)     # size, and where the upper left corner of pic lands, in pixels of the film
parts.save(page, "/full/path/thumbnail.jpg")
```

- Look at every picture of the second in which somebody turns to the camera. The best face often lasts a tenth of a second.
- Put people only into places where they really were.
- Judge it 150 pixels wide, beside the other thumbnail. Words that cannot be read there are too small or too many.

### Used by other tools

- `picture/cards_and_subtitles.py` draws signs, stamps, tags, dots and subtitles, for `mark()` and `say()`.
- `picture/word_captions.py` draws words that pop up as they are spoken, for `pop()`.
- `picture/stick_on.py` puts a picture onto something that moves, for [`shot(..., stick=...)`](timeline.md#shot).

## Sound

### sound_sheet

Turns any sound into a picture and a short list of facts: beat and bars, where the music stops or changes, where somebody talks or sings and whether the music covers it, and how it ends.

```bash
uv run python -m agentic_studio.sound.sound_sheet <song, clip or film> <out.jpg> [from] [to]
uv run python -m agentic_studio.sound.sound_sheet <take 1> <take 2> <take 3> <out.jpg>     # compare: same scale, one under the other
uv run python -m agentic_studio.sound.sound_sheet [from] [to]                              # the mix of the film being worked on. Needs FILM
```

- Prints the list and writes the picture, further pages as `<out>_2.jpg` and so on. Without a file it reads what `mix_sound` wrote and saves `work/sound_sheet.jpg`. All times are seconds of the file, also with from and to.
- `bar n begins at 2.504 + n * 2.5263`: write both numbers into `edit.py` as `BAR1` and `BAR` ([timeline guide](timeline.md#sound)). The first bar is number 0. In a finished mix the count can begin at another bar than in the song alone: the lines are the same. The numbers are true only for the stretch in front of them. A song can have several, each with its own numbers.
- `parts` are the stretches of a song with what changes at each border: drums or bass in or out, louder, busier, `music stops`, `music is back`. Good places for cuts, but `bar` is only the nearest bar: take the exact second from the formula.
- `covered` names the seconds in which the music is less than 7 dB below the voice in the tones that make words clear. `mix_sound` aims at 14 dB, so `nowhere` is normal.
- `cuts` counts the picture cuts on a beat and names those that just miss one: `late` means the cut has to move earlier by that time, `early` later. Leave it if speech decides.
- The end `dies away`, `stops` (ends cleanly) or `breaks off` (the file ends in the middle of the sound).
- A sound up to 10 s gets one line to paste into `edit.py`: `fx("door", <film second>, start=0.32, long=0.93, hit=0.25)`. With several hits it takes the loudest; the others stand behind it.
- In the picture, from top to bottom: songs and cuts (black: on a beat, red: just beside one, grey: neither), what changes, low to high tones, hits with numbered bars, loudness of the voice (orange) and of everything else (blue) with covered stretches in red, and strips for drums, bass, the rest and the voice. Use from and to for a closer look.
- Limits: it can count half or double, and 4 beats in a bar where there are 3, mostly in waltzes faster than 140 BPM. When it says `it is not certain which beat begins a bar`, trust the beats, not the bars. Very sparse music may get no beat. A stop that is filled with loud effects is not listed. Humming without words may not count as a voice, and a soft synthesizer that sounds like "ooh" can. It cannot say whether music is good.
- A song takes about 10 s, a 5-minute film about 20 s. The first run downloads its models (about 0.5 GB). It looks at 15 minutes at most; for more, give from and to.

### make_sounds

Makes music, effects and background sound from a description, several takes of each to choose from: `MUSIC` with ACE-Step 1.5, `EFFECTS` with Stable Audio 3, both on the owner's GPU server. **Needs FILM.**

```python
# film.py
MUSIC = {"market": dict(text="playful 1970s Thai funk, catchy lute riff, warm round bass, dry drums, hand claps", seconds=60, bpm=108)}
EFFECTS = {"hanger": dict(text="wooden clothes hanger sliding fast along a metal rail, close, dry, single", seconds=1.5)}
```

```bash
uv run python -m agentic_studio.sound.make_sounds            # everything in the two lists that is not there yet
uv run python -m agentic_studio.sound.make_sounds market     # only these names
```

| Option | Meaning |
|---|---|
| `text` | What should be heard: [how to describe it](lessons.md#ordered-music-and-effects). Leave tempo and key out of it |
| `seconds` | Music 10 to 600, effects 0.5 to 380 |
| `takes=3`, `seed=1` | How many takes. The first uses this seed, each further one the next number |
| `bpm=108`, `key="A minor"`, `beats=3` | Music only: tempo (30 to 300), key, beats in a bar (4 unless given) |
| `lyrics="..."` | Music only: the words to sing, or the name of a `.txt` file in the film folder. Without it nobody sings |
| `model="stable-audio-3"` | Music only: made by the other model, 0.5 to 380 s, without singing. A second opinion when ACE-Step does not find the style |
| `of="market_2"` | Changes a recording instead of making a new one: a take, a sound in `sounds/` or a path. Needs `redo` or `close`, and no `seconds` |
| `redo=(24, 31)` | Makes these seconds new and keeps the rest. Stable Audio 3 can also go past the end, which makes the recording longer |
| `close=0.7` | The same piece in another style, always from Stable Audio 3: 1 = nearly the original, 0 = free |

- Writes `work/takes/<name>_<n>.flac`, never over an older one, and `work/takes.jpg`, a [sound sheet](#sound_sheet) of the new takes. Every take has its whole order in its tags, also after it was copied: `ffprobe -v error -show_entries format_tags <file>`.
- Listen, then choose: `cp "$FILM/work/takes/market_2.flac" "$FILM/sounds/market.flac"`.
- `FAULTY` means that a take is not what was ordered: wrong length or tempo, no steady beat, a hole, an end that breaks off, more than 3 s of silence at the start or 5 s at the end, singing without `lyrics` or none with them. In very sparse music a natural pause can be called a hole, or a soft synthesizer a singer: look at the picture before you throw such a take away. It does not count how often an effect sounds, and does not say whether a take is good.
- Run it in the background. A model that nobody used for 10 minutes has to start first, which takes 1 to 3 minutes. After that a short take needs 5 to 40 s.
- Stop it and start it again as you like: nothing is lost, and it makes only what is missing for the lists as they are now. After a changed `text` the new takes get the next numbers. For more takes, raise `takes`.
- Order about 3 s more music than you need: it normally ends 2 s before the ordered length, sometimes 4 s, and the rest is silent.
- Changing a recording is new here, and the owner has not judged the results by ear yet. `close=0.7` kept beat and tune in our tests, 0.5 the beat but little of the tune. To make a recording longer, let `redo` start while it is still playing, such as `redo=(8, 20)` for one of 10 s: once it has faded out, the new part stays silent.

### play_tune

Plays a tune that you write as notes, with the simple instruments of the Mac. `make_sounds` then turns it into a real-sounding orchestra or band. The models do not follow times, but they keep the notes and the pauses of a recording, so the music does what you want at the exact second.

```python
# tune.py in the film folder. Run: uv run python "$FILM/tune.py"
from pathlib import Path
from agentic_studio.sound.play_tune import Tune

t = Tune(bpm=180)                                                                   # places are counted in beats
end = t.play("trumpet", 0, "C5 C5/2 D5/2 C5/2 B4/2 A4 A4 A4", lead=True)            # one beat, half beats; *2 is two beats, - a pause
t.play("violin", 0, "C5 C5/2 D5/2 C5/2 B4/2 A4 A4 A4", up=12)                       # the same an octave higher
t.play("plucked", 0, "C3 [E4 G4 C5] [E4 G4 C5] F2 [F4 A4 C5] [F4 A4 C5]", loud=0.6)  # notes in [ ] sound together
t.play("drums", 0, "sleigh sleigh sleigh sleigh sleigh sleigh", loud=0.5)
t.play("trumpet", end + 5, "E5 E5/2 F5/2 E5/2 D5/2 C5*3", lead=True)                # after five beats of silence for a joke
t.save(Path(__file__).parent / "tune.mp3")
```

```python
# film.py, for make_sounds
MUSIC = {"waltz": dict(text="grand old Hollywood orchestra, 1950s film score, big brass and violins play the melody, real concert hall", of="tune.mp3", close=0.62)}
```

```bash
uv run python -m agentic_studio.sound.play_tune "$FILM/tune.json" "$FILM"/work/takes/waltz_*.flac      # how much of the tune (lead=True) is still heard
```

- The names of the instruments and drums are at the top of `sound/play_tune.py`. All options are explained at `Tune.play` there.
- Choose the tempo so that a bar is a round number of seconds: at 180 beats a minute, three beats last exactly one second. Then cuts are easy to place.
- Write all music of a film into one tune, with about 1.5 s of silence between the pieces: so the same orchestra plays all of it. `song(..., at=...)` picks the piece. `make_sounds` calls these silences a hole, which is right here.
- In the film that this was made for, `close` 0.55 to 0.70 kept 97 to 100 % of the tune and no take was more than 0.02 s early. The lower the number, the more real the instruments sounded.
- An old tune is easily written down wrong from memory: compare the notes with a second source.
- Needs Apple's command line tools: `xcode-select --install`.

### mix_sound

Builds the whole sound from `edit.py`: narration in front, live voices just behind it, music and effects that make room for both. **Needs FILM.**

```bash
uv run python -m agentic_studio.sound.mix_sound
```

- Reads `work/vo/`, `work/live/`, and music and sound files from the film's `sounds/` folder.
- Writes `work/sound.wav` at -14 LUFS (what YouTube wants), and `work/voice_only.wav` and `work/rest_only.wav` to check it.
- Needs about 6 GB of memory for a 5-minute film. Never run several at once.
- `very quiet lines that were cleaned and lifted:` with nothing behind it means there were none. Check the ones it names: they can sound rough. The "matmul" warnings are harmless, see [lessons](lessons.md#sound).

### Used by other tools

- `project/gpu_server.py` sends an order to the owner's GPU server, waits for it and fetches the file, for `make_sounds`. Nothing in it is about sound, so a tool for another model can use it too.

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
