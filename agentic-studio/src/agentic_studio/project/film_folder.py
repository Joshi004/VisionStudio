"""Finds the film the tools work on, and gives the other tools its settings and folders.

A film is a folder of its own, outside this repository, with film.py (its settings) and edit.py (its timeline). Everything the tools
make goes to its work/ folder; music and sound files are looked up in its sounds/ folder.

Used by:  every tool that works on a film. Not run by itself.
Needs:    FILM=<the film folder>, or the tool is started from inside that folder. film-template/ has both files to start from.
Gives:    film (the settings), setting(name, otherwise), plan() (runs edit.py and gives back the filled timeline), WORK, SOUNDS, CLIPS.

Check a timeline without drawing anything (finds gaps, overlaps and people talking over each other):
    uv run python -c "from agentic_studio.project import film_folder; film_folder.plan()"
"""
import os
import sys
from pathlib import Path

FILM = Path(os.environ.get("FILM", ".")).resolve()
if not (FILM / "film.py").exists():
    raise SystemExit(f"no film.py in {FILM}: copy film-template/ to a new folder and set FILM to it")
sys.path.insert(0, str(FILM))
import film  # noqa: E402

film.RECORDING = Path(film.RECORDING).expanduser()
WORK, SOUNDS = FILM / "work", FILM / "sounds"
CLIPS = Path(film.CLIPS).expanduser()
WORK.mkdir(exist_ok=True)


def setting(name, otherwise):
    return getattr(film, name, otherwise)


def plan():
    """The timeline, filled by the film's edit.py."""
    from agentic_studio.project import timeline
    import edit  # noqa: F401
    if timeline.LENGTH is None:
        raise SystemExit("edit.py must end with done(<length in seconds>)")
    return timeline
