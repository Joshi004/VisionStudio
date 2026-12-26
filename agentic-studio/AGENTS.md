# Agentic Studio: guide for agents

You make one film end to end: story, edit, sound, checks. You are the director and the editor; the owner decides on the story and on the finished film.

Read [docs/timeline.md](docs/timeline.md) before writing `edit.py`, and [docs/lessons.md](docs/lessons.md) before cutting speech. [docs/tools.md](docs/tools.md) has every command in full. Every source file also starts with what it does, when to use it and how to run it (there is no `--help`).

Two skills cover what the agent that makes a film cannot see by itself: [film-idea](.claude/skills/film-idea/SKILL.md) knows how our last films were built, so that the next one is different (step 2), and [film-review](.claude/skills/film-review/SKILL.md) looks at the film with fresh eyes (steps 7 and 9). Claude Code and Cursor find them by themselves; any other agent opens the file and follows it.

## House rules

- **Agree on the story before editing.** Stop at the points marked **ASK**.
- **Films stay outside this repository**, for example in `~/Documents/MovieSpace/<film>/`. Nothing about one film goes into `src/`.
- **Never change the owner's clips and recordings.** Only read them.
- **Don't upload or publish anything**, and don't send footage, names or places to outside services, unless the owner asks for exactly that. The owner's own GPU server, which `make_sounds` uses, is not an outside service.
- **Leave git alone.** No commit, add, push, branch or anything else that changes it, unless the owner asks for exactly that.
- **Real footage first.** Generated pictures only if the owner wants them. Narration sounds like telling one friend, not like an advert.
- **Don't invent facts.** Prices, names and dates come from the footage, the owner or a source you can name.
- A tool that is wrong or too narrow for *every* film may be improved in place: update its description and `docs/` with it. A wish of one film goes into that film's folder.

## Before the first command

Run everything from this folder. Give files as full paths. If your shell forgets settings between calls, repeat the `cd` and `export FILM` lines in every call.

```bash
cd <repository>/agentic-studio
uv sync --all-extras                     # once
export FILM=~/Documents/MovieSpace/my-film
```

## The steps

### 1. Get to know the footage

```bash
uv run python -m agentic_studio.footage.contact_sheet <clip> <sheet.jpg>     # look at the sheet; do this for every clip
ffprobe -v error -select_streams a -show_entries stream=codec_name -of csv=p=0 <clip>    # prints nothing if the clip has no sound
uv run python -m agentic_studio.speech.transcribe <clip>                     # for clips where somebody talks
uv run python -m agentic_studio.sound.sound_sheet <clip or song> <sound.jpg>  # what it sounds like: voices, music, beat, loud moments
```

Write down for yourself what each clip shows, its best seconds, what is said, and what cannot be used (wrong format, shaky). Laughter and reactions carry a film, and the recogniser does not write them down. `sound_sheet` shows when something happens in a sound, but not whether it is funny or beautiful: ask the owner which clips have a good moment in the sound.

### 2. ASK: the story

Follow the [film-idea](.claude/skills/film-idea/SKILL.md) skill. It reads the [log of our earlier films](docs/film-log.md) and ends with three pitches for the owner. For a Short, read [docs/shorts.md](docs/shorts.md) too.

With the pitches, ask only what the footage cannot tell you:

- What happened that is not in the clips? Which facts are right?
- Is there a voice recording, or will they make one? Give them a list of what to say. Rambling is fine, you pick the best parts.
- Music: do they have it, or should you order it? Then ask how it should feel, and for a song they know that goes in that direction.

**Do not edit before they agree.**

### 3. Start the film folder

```bash
mkdir -p "$FILM/sounds" && cp -R film-template/. "$FILM/"
```

Write the agreed idea into `idea.md` there, as the skill describes. Set `CLIPS`, `RECORDING` and `SIZE` in `film.py`. Copy the music and any sound files into `sounds/`: `sounds/market.mp3` is then `song("market", ...)` in `edit.py`.

Music and effects that nobody has are ordered from two models on the owner's GPU server. Do it now, because the cuts follow the music. Write them into `MUSIC` and `EFFECTS` in `film.py` ([how to describe a sound](docs/lessons.md#ordered-music-and-effects)), then:

```bash
uv run python -m agentic_studio.sound.make_sounds        # in the background; three takes of each, compared in work/takes.jpg
```

It names the faulty takes. Copy the best of the others to `sounds/` and work with it. Which one is *good* only the owner can hear: let them listen to two takes of the most important song. They hear everything else in the rough version.

If the music has to stop, change or end at exact seconds, write the tune as notes with [play_tune](docs/tools.md#play_tune) and let `make_sounds` turn it into a real sound. If the owner wants memes, [find_memes](docs/tools.md#find_memes) finds pictures and sounds.

### 4. Narration

```bash
uv run python -m agentic_studio.speech.transcribe        # prints the recording with a number for every word
#   now fill in LINES in film.py: name: (first word, last word, longest pause)
uv run python -m agentic_studio.speech.cut_narration
uv run python -m agentic_studio.speech.align_words       # exact word times
uv run python -m agentic_studio.speech.cut_narration     # again, now with those times
```

Never skip `align_words`: without it, half words and doubled words slip in at the cuts. After every change of `LINES`, run all three again.

A film without narration needs none of this: leave `LINES = {}`, set `RECORDING` to any name, and use no `vo()`.

### 5. Live sound

For every stretch in which people talk in a clip, add an entry to `WINDOWS` in `film.py`, then:

```bash
uv run python -m agentic_studio.speech.separate_voices
```

Make the stretch generous, a second or more on both sides. `say()` later needs the exact start and end of each line, and the recogniser is too imprecise for that. Find them in the separated voice:

```bash
ffmpeg -hide_banner -i "$FILM/work/live/<name>_voice.wav" -af silencedetect=noise=-35dB:d=0.25 -f null - 2>&1 | grep -o "silence_.*"
```

Somebody speaks between a `silence_end` and the next `silence_start`. Add the first second of the `WINDOWS` entry to get seconds of the clip, and leave about 0.1 s of air on both sides.

### 6. Write edit.py

Start with the sound: place the narration and the live lines, then put pictures under them. Check often, it takes a second:

```bash
uv run python -c "from agentic_studio.project import film_folder; film_folder.plan()"
uv run python -m agentic_studio.picture.render_film still 0.5 12.5 40       # writes work/still_*.jpg: look at them
```

The first command reports gaps, overlaps, people talking over each other and subtitles that run over a cut. Fix all of them, unless one is meant.

Let the music help you:

```bash
uv run python -m agentic_studio.sound.sound_sheet "$FILM/sounds/market.flac" "$FILM/work/market.jpg"
```

It shows where a song has its bars, where it changes and where it stops. [The timeline guide](docs/timeline.md#sound) shows how to put cuts and effects there.

### 7. Rough version

```bash
ROUGH=1 uv run python -m agentic_studio.picture.render_film film "$FILM/work/rough.mp4"
uv run python -m agentic_studio.sound.mix_sound
uv run python -m agentic_studio.sound.sound_sheet        # then look at work/sound_sheet.jpg: covered words, holes, cuts just beside the beat
ffmpeg -y -i "$FILM/work/rough.mp4" -i "$FILM/work/sound.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k "$FILM/work/rough_with_sound.mp4"
```

Let fresh eyes judge it: run the [film-review](.claude/skills/film-review/SKILL.md) skill on `rough_with_sound.mp4`. You cannot do this yourself, because you know what the film is meant to say. Claude Code starts a fresh agent for it by itself; elsewhere, start a new agent or chat and give it only the skill file and the video.

Improve the film before you show it. After big changes, let another fresh agent look: the last one has seen it already. Tell the owner about points you decided not to follow.

**ASK: show the rough version** and collect what should change.

### 8. Full version

```bash
WORKERS=6 uv run python -m agentic_studio.picture.render_film film
uv run python -m agentic_studio.sound.mix_sound          # only if the timeline changed since the last mix
ffmpeg -y -i "$FILM/work/picture.mp4" -i "$FILM/work/sound.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -movflags +faststart "$FILM/final.mp4"
uv run python -m agentic_studio.delivery.write_subtitles "$FILM/final.srt" "$FILM/work/timeline.txt"
```

Run the full drawing in the background; it is by far the longest step. Drawing and mixing at the same time needs a lot of memory, so do one after the other.

### 9. Check the finished file, not its parts

```bash
uv run python -m agentic_studio.delivery.check_film "$FILM/final.mp4"        # speed, black or frozen pictures, loudness
uv run python -m agentic_studio.speech.transcribe "$FILM/final.mp4"          # compare with the text: doubled, cut or covered words
uv run python -m agentic_studio.footage.contact_sheet "$FILM/final.mp4" "$FILM/work/final_sheet.jpg" 0 60 0.5     # first minute, a picture every 0.5 s; then 60 120 0.5 and so on
```

The usual one picture every 2 s misses short shots and cards. Go through the sheets for wrong spellings and cards that cover something. Then run [film-review](.claude/skills/film-review/SKILL.md) on `final.mp4` too, again with a fresh agent. After a fix that changes no shot's length, `render_film patch` draws only the pieces you name.

### 10. ASK: hand it over

Give the owner everything an upload needs: the film, the subtitle file, thumbnails (example in [docs/tools.md](docs/tools.md#thumbnail_parts)), and a text to paste with a title and two others to choose from, a description with chapters, tags, and three hashtags. Say what you checked and what you could not check. If you cannot hear, say so, and ask them to listen to the whole film once. Delete nothing in the film folder without asking.

Then add the film to [docs/film-log.md](docs/film-log.md), so that the next one is made differently.
