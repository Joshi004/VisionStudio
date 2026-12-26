---
name: film-review
description: Looks at a rough or finished video with fresh eyes, like a first-time viewer, and reports where people would stop watching, what is unclear, and what is wrong, such as doubled or covered words, spelling, facts, unreadable text, and faults in picture or sound. Use it in Agentic Studio on every rough version and every finished file before the owner sees it, and whenever somebody asks to review, check or judge a video, asks whether it is good or ready to upload, or wonders why people stop watching.
context: fork
argument-hint: <video file> [film folder]
---

# Film review

You see this film for the first time, and that is your whole value. Whoever made it knows what every second is meant to say, so they cannot see what it really says. Be the stranger who owes this film nothing.

You are given a video file, and maybe the film's folder. Until part 2, read nothing about the film: not `idea.md`, `edit.py`, `film.py`, notes or subtitles. Change nothing, and keep your own pictures in a new temporary folder.

If you made this film yourself, you cannot do this. Start a fresh agent or a new chat, and give it only this file and the video.

## 1. Watch it once

You cannot play a video, so put pictures, words and sound next to each other. Run this from the `agentic-studio` folder, three folders above this file:

```bash
# two pictures a second, 30 seconds on one sheet; then 30 60, and so on. For an upright film end with 0.5 12 200
uv run python -m agentic_studio.footage.contact_sheet <film> <folder>/000.jpg 0 30 0.5 8 320
# what is said, and when
uv run python -m agentic_studio.speech.transcribe <film>
# what it sounds like: how loud voice and music are, where the music stops or changes, where it covers words. Open the picture too
uv run python -m agentic_studio.sound.sound_sheet <film> <folder>/sound.jpg
```

Look at the sheets in order, one at a time. After each one, before you open the next, write down for about every ten seconds: what I see and hear, what I now want to know, whether I am still watching. Do not go back and correct it, because the first impression is all a viewer has.

Then answer:

1. What is this film about, in one sentence?
2. At which second would I have left, and why? If I had stayed, where next?
3. What will I still remember tomorrow?
4. What did I not understand, or only later?
5. What came twice? What would nobody miss?

## 2. Hold it against the plan

Now read `idea.md` in the film's folder, if there is one, and [docs/film-log.md](../../../docs/film-log.md).

- Is your sentence from part 1 the idea the owner chose? If not, the film does not say it yet.
- Are the promises in `idea.md` kept?
- Would somebody who saw our last films think "the same again"? Compare how it opens, is built, looks and ends.

## 3. What must be right in every film

Style is free; these are not. Look closer now than a viewer does, because two pictures a second miss everything that is shorter:

```bash
# the first picture after almost every cut, ten in a row, and their times, ten in a line: words left over from the shot before, wrong pictures
ffmpeg -v error -nostdin -y -i <film> -vf "select='gt(scene,0.25)',metadata=print:file=-,scale=200:-1,tile=10x8" -fps_mode vfr <folder>/first_%02d.jpg | grep -o "pts_time:[0-9.]*" | cut -d: -f2 | awk '{printf "%d:%04.1f%s", $1/60, $1%60, NR%10 ? "  " : "\n"}'
# five pictures a second where words pop up or cuts are quick, in a Short from start to end: 0 10, then 10 20, and so on
uv run python -m agentic_studio.footage.contact_sheet <film> <folder>/fine_000.jpg 0 10 0.2 10 200
```

| | Check |
|---|---|
| **Words** | Read the transcript as a viewer hears it, and compare it with the subtitles and the words on the screen. Nothing is doubled, cut off or missing. Where the recogniser writes nonsense, listeners may not understand it either: the music is too loud, or a cut is wrong. Names are often misheard; that is no fault of the film. If the sound sheet says `nobody talks or sings`, ignore the transcript: the recogniser invents words for music |
| **Sound** | `uv run python -m agentic_studio.delivery.check_film <film>`: about -14 LUFS, peak below -1. On the sound sheet: no words covered by music, no hole and no sudden jump that is not meant, cuts on the beat or clearly away from it, not just beside it. Look at the last two seconds on their own (`sound_sheet <film> <folder>/end.jpg <from> <to>`): the sound has to end there. `stops` is a clean end, `dies away` a soft one, `breaks off` a fault. The list leaves out short things such as a single last note, so read the picture too |
| **Text on screen** | Every card and label as a still, once at full size for the spelling, once at 400 pixels wide, as on a phone. It stays long enough to read, at most 20 characters a second, and nothing flickers or stays after a cut |
| **Facts** | Every number, price, name and date that is said or shown is in `idea.md` with its source, or can be seen in the footage. Voice and screen say the same. List what you cannot confirm |
| **Picture** | No black or frozen pictures that are not meant (`check_film` lists them), no jumps in colour or brightness between shots of one place, nothing crooked, blurred or shaky, no head cut off, no card over a face |
| **Short** | [docs/shorts.md](../../../docs/shorts.md): the length, and words only in the part of the screen that stays free (the command there draws it into the film) |

A still at full size, and the same as on a phone:

```bash
ffmpeg -v error -y -ss 12.5 -i <film> -frames:v 1 <folder>/full.jpg -frames:v 1 -vf scale=400:-1 <folder>/phone.jpg
```

## 4. Report

```
Verdict: ready, or not yet, and why in one sentence
First impression: what you took it to be about, and the seconds where you would have left
Keep: up to three things that must survive the changes
Fix first: the worst first, at most ten. The second, what a viewer notices, how to fix it
Small things: one line each
Not checked: what needs human ears or the owner's knowledge
```

Be exact. "The middle drags" helps nobody; "1:52 to 2:10 is the third shop with the same answer, take it out" does. Do not invent faults to fill the list either, because a report that always finds ten is soon ignored. If the film is good, say that it is ready.
