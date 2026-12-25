"""The image prompt of one thumbnail idea: the instructions to the model, and the check of what it
wrote. Pure functions, no I/O.

An idea (`thumbnail_idea_writer.py`) says what the picture shows in a few plain sentences. This
writer turns it into the one detailed paragraph the image model draws from: subject, expression
and pose, setting, lighting, camera and colours, in the video's visual style, with the headline's
area kept plain. The call uses the image-prompt role's text model
(`llm_target.IMAGE_PROMPT_MODEL_KEY`), one call per idea, so every idea's prompt can be written
again on its own, with an optional note from the owner (`user_feedback`).

Code wraps the answer before the image model gets it (`services/thumbnails.image_prompt`): what
each reference picture is (the person's look, the place) and the closing rules (the empty area,
no text). The model never sees a picture.

The answer is `{"image_prompt": "..."}`; see `check_prompt`. The same check runs on a prompt the
owner writes by hand.
"""

from __future__ import annotations

import json
import re
from typing import Any, Final

from app.services import user_feedback
from app.services.graphic_theme_writer import bible_for_model
from app.services.music_bible_writer import parse_answer as parse_answer
from app.services.text_limits import fit_text, length_rule
from app.services.thumbnail_idea_writer import PLAYBOOK

PROMPT_MIN_WORDS: Final = 40
IMAGE_PROMPT_MAX_CHARS: Final = 1200

MAX_TOKENS: Final = 6_000
REASONING_EFFORT: Final = "high"

# How a text area is said in words.
AREA_WORDS: Final[dict[str, str]] = {
    "left": "left half",
    "right": "right half",
    "top": "top third",
    "bottom": "bottom third",
    "top_left": "top left corner area",
    "top_right": "top right corner area",
    "bottom_left": "bottom left corner area",
    "bottom_right": "bottom right corner area",
}

# Words that mean the prompt is about the thumbnail and not about the picture. The image model
# would try to draw them.
_META_WORDS: Final = re.compile(r"\b(thumbnails?|viewers?|clicks?|clicking|clickbait)\b", re.I)


_RULES: Final = """\
You write prompts for an image model (Qwen-Image). You are given one picture idea for a video's \
still picture, a short description of the video and its visual style, the picture's shape, the \
person who appears (if any) and the place that is the setting (if any). You write the one \
prompt the image model draws the picture from. You never draw anything.

HOW TO WRITE "image_prompt"
- Describe the picture only, in plain visual language. Never mention a thumbnail, a viewer, \
clicking, a hook, a headline, a strategy or the video.
- Keep the idea: the same subject, the same moment and the same mood as IDEA "scene". Add the \
concrete details an image model needs; do not add a second subject or a story.
- Use this order: the main subject first, then its expression and pose, then the setting, then \
the lighting, then the camera angle and lens, then the colour palette. Be concrete: say what each \
thing is, where it is in the frame, and how big. The main subject is large and reads at a glance \
on a small phone screen.
- Follow the video's visual style (photographic, illustrated, 3D and so on) for how the picture \
is rendered.
- Use the strategy's picture technique given in IDEA "how_the_strategy_shows".
- {min_words} to 150 words, as one paragraph.
- When a person appears, call them by the name given in PERSON and describe only their \
expression, pose, gaze and where they are in the frame. Do not describe their face, hair, skin \
or clothes: the image model is given a photo of them, and a description that differs from it \
makes the likeness worse.
- When a place is the setting, say what the place is, and let the picture of the place decide \
its look.
- Keep the main subject out of the {area_name} of the frame, and say that this part of the \
frame is plain and calm: a headline is written there later.
- Write no text, letters, numbers, logos, signs, captions, or screens and papers with writing \
on them into the picture.

{feedback}

{length_rule}

Answer with one JSON object only, in exactly this form: {{"image_prompt": "..."}} (the value \
here only shows the form, never copy it)"""


def context_for_model(
    bible: dict[str, Any],
    shape: str,
    idea: dict[str, Any],
    person: dict[str, str] | None,
    place_name: str | None,
) -> dict[str, Any]:
    """What the model is told, as one dict: the video (its Story Bible's short description and
    style), the picture's shape (for example `16:9`), the idea, the person who appears
    (`{name, look}`, the look's description) or None, and the place's name or None.
    """
    strategy = idea.get("strategy")
    shown = PLAYBOOK[strategy][1] if isinstance(strategy, str) and strategy in PLAYBOOK else None
    return {
        "video": bible_for_model(bible),
        "shape": shape,
        "idea": {
            "label": idea.get("label"),
            "scene": idea.get("scene"),
            "strategy": strategy,
            "how_the_strategy_shows": shown,
            "click_reason": idea.get("click_reason"),
            "text_area": idea.get("text_area"),
        },
        "person": person,
        "place": place_name,
    }


def _instructions(text_area: str) -> str:
    return _RULES.format(
        min_words=PROMPT_MIN_WORDS,
        area_name=AREA_WORDS.get(text_area, "one side"),
        feedback=user_feedback.INSTRUCTION,
        length_rule=length_rule({"image_prompt": IMAGE_PROMPT_MAX_CHARS}),
    )


def build_request(
    context: dict[str, Any],
    *,
    model: str,
    feedback: user_feedback.Feedback | None = None,
) -> dict[str, Any]:
    """The exact request body of the one call. It holds text only and is stored on the job.
    `feedback` is the owner's note with the prompt it was about.
    """
    idea = context.get("idea") or {}
    parts = [
        "VIDEO (JSON):\n" + json.dumps(context.get("video"), ensure_ascii=False, indent=1),
        f"SHAPE: {context.get('shape')}",
        "IDEA (JSON):\n" + json.dumps(idea, ensure_ascii=False, indent=1),
        "PERSON (JSON):\n" + json.dumps(context.get("person"), ensure_ascii=False),
        "PLACE (JSON):\n" + json.dumps(context.get("place"), ensure_ascii=False),
    ]
    if feedback is not None:
        parts += user_feedback.blocks(feedback, "PREVIOUS PROMPT")
    return {
        "model": model,
        "messages": [
            {"role": "system", "content": _instructions(str(idea.get("text_area") or ""))},
            {"role": "user", "content": "\n\n".join(parts)},
        ],
        "max_tokens": MAX_TOKENS,
        "stream": True,
        # Without this the stream carries no token counts, which the job records.
        "stream_options": {"include_usage": True},
        "response_format": {"type": "json_object"},
        "reasoning_effort": REASONING_EFFORT,
    }


def check_prompt(value: object, person_name: str | None, *, by_owner: bool = False) -> str:
    """The prompt on one line, or ValueError with a message fit for the user and for the
    model's corrected retry. It describes the picture only (no word about a thumbnail or
    clicking), and names the person when one appears. The model's prompt must also be long
    enough; the owner's may be short.
    """
    if not isinstance(value, str):
        raise ValueError('The "image_prompt" was missing or was not text.')
    text = " ".join(value.split())
    if not text:
        raise ValueError('The "image_prompt" was empty.')
    text = fit_text(text, "image_prompt", IMAGE_PROMPT_MAX_CHARS, None)
    found = _META_WORDS.search(text)
    if found is not None:
        raise ValueError(
            f'The "image_prompt" used the word "{found.group(0)}". The prompt must describe only '
            "the picture, never the thumbnail, the viewer or clicking."
        )
    if not by_owner and len(text.split()) < PROMPT_MIN_WORDS:
        raise ValueError(
            f'The "image_prompt" had {len(text.split())} words; it must have at least '
            f"{PROMPT_MIN_WORDS}."
        )
    if not by_owner and person_name and person_name.casefold() not in text.casefold():
        raise ValueError(
            f'The "image_prompt" must name the person who appears, "{person_name}", so the image '
            "model draws them from their photo."
        )
    return text


def read_answer(content: str, person_name: str | None) -> str:
    """The prompt of the model's answer, or ValueError (see `check_prompt`)."""
    answer = parse_answer(content)
    return check_prompt(answer.get("image_prompt"), person_name)
