"""Writes down what is said, word by word (Whisper, on this Mac, nothing is sent anywhere).

When:     first on the narration recording; on clips with talking, to find usable lines; and on the FINISHED film, to hear what a viewer hears.
Run:      uv run python -m agentic_studio.speech.transcribe               the film's recording; also prints the number of every word, for LINES in film.py
          uv run python -m agentic_studio.speech.transcribe <any file>    a clip or the finished film: the text, and every word heard twice in a row
Reads:    RECORDING of film.py (needs FILM), or the given file (needs no film).
Writes:   work/words.json, only for the film's own recording.
Needs:    the "transcribe" extra. Downloads its model (about 1.6 GB) the first time.
Note:     quiet parts can bring made-up text such as "Thank you": check by ear. Word times are up to 0.3 s off, more when music plays:
          speech/align_words.py corrects the narration, docs/tools.md (separate_voices) shows how to find live lines exactly.
"""
import json
import re
import sys

import mlx_whisper

own = len(sys.argv) < 2
if own:
    from agentic_studio.project.film_folder import WORK, film
said = mlx_whisper.transcribe(str(film.RECORDING) if own else sys.argv[1], path_or_hf_repo="mlx-community/whisper-large-v3-turbo", word_timestamps=True, condition_on_previous_text=False)
words = [dict(word=w["word"].strip(), start=round(float(w["start"]), 3), end=round(float(w["end"]), 3)) for s in said["segments"] for w in s["words"]]
clock = lambda t: f"{int(t // 60)}:{t % 60:05.2f}"
n = 0
for s in said["segments"]:
    print(f"{clock(s['start'])}  " + (" ".join(f"{n + i}:{w['word'].strip()}" for i, w in enumerate(s["words"])) if own else s["text"].strip()))
    n += len(s["words"])
bare = lambda w: re.sub(r"\W", "", w["word"].lower())
print("heard twice in a row:", ", ".join(f"{clock(a['start'])} {a['word']}" for a, b in zip(words, words[1:]) if bare(a) and bare(a) == bare(b)) or "nothing")
if own:
    (WORK / "words.json").write_text(json.dumps(words))
