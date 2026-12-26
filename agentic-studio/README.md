# Agentic Studio

Tools with which an agent (or a person) makes **one video end to end**: from phone clips and a voice recording to a finished film with sound, cards and subtitles. Made for travel films, but nothing in it is tied to travel.

## Agentic Studio or the app?

| | Vision AI STD app | Agentic Studio |
|---|---|---|
| Who drives | You, in the browser, through fixed steps | An agent, which decides everything film by film |
| Result | Consistent videos | Every film can look and sound different |
| Starts from | A story or script | Real clips and a voice recording |
| Good for | Explainers, series | Travel films, Shorts, one-off ideas |

They share this repository and nothing else: neither uses the other's code.

## How it works

A **film** is a small folder of its own, outside this repository, for example in `~/Documents/MovieSpace/`:

```
my-film/
  film.py     settings: where the clips and the recording are, size, narration lines
  edit.py     the timeline: what is seen and heard, and when
  sounds/     music and sound files, your own or ordered ones
  work/       everything the tools make (can be deleted and made again)
```

`edit.py` is the whole edit, written in a few plain words:

```python
vo("hello", 0.3)                                     # a narration line at 0.3 s
shot(0, 3, "IMG_0001", 4.0)                          # film seconds 0 to 3 show this clip, from its second 4 on
mark("stamp", 1.5, 3, 700, 440, text="NO", size=190) # a stamp on top
song("music", 0, 3)
done(3)
```

The tools read these two files and draw the picture, mix the sound and write the subtitles.

## Set up once

Needs a Mac with an Apple chip, [uv](https://docs.astral.sh/uv/) and ffmpeg (`brew install uv ffmpeg`).

```bash
cd agentic-studio
uv sync --all-extras     # about 1.3 GB. Plain "uv sync" leaves out the speech tools
```

The first use of the speech tools also downloads their models (about 3 GB in all).

## Make a film

Open Claude Code or Cursor in this folder and say what you want, for example: *"Make a 3-minute film from the clips in ~/Movies/Bangkok. Talk the story through with me first."* The agent follows [AGENTS.md](AGENTS.md) and uses the two skills by itself.

The skills also work on their own. In Claude Code, type `/film-idea <folder with clips>` for ideas, or `/film-review <video>` for an honest opinion on any video.

By hand: follow the same steps in AGENTS.md yourself.

## What is where

| | |
|---|---|
| [AGENTS.md](AGENTS.md) | The steps from raw clips to finished film, and the house rules |
| [film-idea](.claude/skills/film-idea/SKILL.md) | Skill: finds the idea and pitches three, each built differently from our earlier films |
| [film-review](.claude/skills/film-review/SKILL.md) | Skill: a fresh agent looks at the film like a first-time viewer and reports what to fix |
| [docs/film-log.md](docs/film-log.md) | How our finished films are made and what else was pitched, so that no two look alike |
| [docs/tools.md](docs/tools.md) | Every tool: purpose, command, what it reads and writes, limits |
| [docs/timeline.md](docs/timeline.md) | Every word `edit.py` can use, and how to add graphics of your own |
| [docs/shorts.md](docs/shorts.md) | What is different in a Short |
| [docs/lessons.md](docs/lessons.md) | Mistakes already made once |
| [film-template/](film-template/) | Copy this to start a film |
| `src/agentic_studio/project/` | Finds the film; the words of the timeline; talks to the GPU server |
| `src/agentic_studio/footage/` | Looks at clips, steadies them, makes stills, finds memes |
| `src/agentic_studio/speech/` | Writes down speech, cuts narration, separates voices |
| `src/agentic_studio/picture/` | Draws the film, cards, subtitles, thumbnails |
| `src/agentic_studio/sound/` | Shows sound as a picture, plays written notes, orders music and effects, mixes the sound |
| `src/agentic_studio/delivery/` | Subtitle file and last check |

## What it cannot do yet

- An agent cannot hear. It sees tempo, pauses, faulty takes and covered words in a picture of the sound, but whether music is good is for you to decide.
- Music and effects are ordered from the owner's GPU server. Without it, put files of your own into the film's `sounds/` folder.
- Word times (`align_words`) work for English only.
- It runs on a Mac only: it uses the Mac's video decoder, fonts and graphics chip.
