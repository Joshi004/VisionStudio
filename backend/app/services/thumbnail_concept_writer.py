"""The thumbnail concepts: the instructions to the model, and the checks of what it wrote.

Pure functions, no I/O.

The model is asked twice (two calls of the story role's text model, YTF-006), and it never sees a
picture:

1. **The hooks.** It reads the whole script of the video (the main source), the Story Bible's
   short description, the scene titles and the YouTube title, decides who the viewer is and what
   they want, and finds 5 to 8 hooks: things in the video that would make that viewer press
   play. Each hook is tagged with a strategy from the click `PLAYBOOK` and says where the video
   pays it off, so a hook the video does not keep is not allowed.
2. **The concepts.** From the hooks (not the script again), the people who may appear (with the
   looks each can wear) and, for a story, the places that may appear, it designs exactly four
   concepts. Each uses a different strategy from the playbook and carries the finished
   `image_prompt` for the image model, the headline, where the headline goes, which person (none
   or one) appears and which place (none or one) is the setting.

Code then draws the picture from the concept (`services/thumbnails.py`, which gives the image
model the person's look picture and the place's picture as references) and draws the headline
(`services/thumbnail_compose.py`); the model never draws anything.

The stored content is `{"hooks": {...}, "concepts": [...]}`; see `check_content`. A version made
before the hooks existed holds only `concepts`, with the older fields (`idea`, `composition`,
`background`, `mood`, and `expression` and `pose` of a person) and no `image_prompt`. The same
checks run on a version the owner edits by hand, so a manual version can never hold a concept
the picture step cannot draw.
"""

from __future__ import annotations

import json
import re
from typing import Any, Final

from app.services import user_feedback
from app.services.graphic_theme_writer import bible_for_model
from app.services.music_bible_writer import parse_answer as parse_answer
from app.services.text_limits import fit_text, length_rule

CONCEPT_COUNT: Final = 4
MAX_PEOPLE: Final = 1

# Where the headline goes. The picture is asked to leave this area empty and plain.
TEXT_AREAS: Final[tuple[str, ...]] = (
    "left",
    "right",
    "top",
    "bottom",
    "top_left",
    "top_right",
    "bottom_left",
    "bottom_right",
)

HEADLINE_MAX_WORDS: Final = 6
HEADLINE_MAX_CHARS: Final = 40

# --- The click playbook ----------------------------------------------------------------------
# The strategies a thumbnail can use to make a viewer press play: id -> (what it means, how a
# picture shows it). Common creator "packaging" practice; it is general knowledge and has not been
# measured on this channel.
PLAYBOOK: Final[dict[str, tuple[str, str]]] = {
    "curiosity_gap": (
        "the viewer sees that something important is hidden and wants to know it",
        "a covered, blurred, half-visible or cropped-out thing, or a pointing gesture toward "
        "something the picture does not fully show",
    ),
    "shocking_result": (
        "an outcome so big, odd or extreme that the viewer needs to see how it came about",
        "the extreme result itself, huge and in the centre, with nothing else competing",
    ),
    "before_after": (
        "a change that makes the viewer want the story between the two states",
        "one picture split in two halves, the old state against the new one, with a clear "
        "difference between them",
    ),
    "conflict": (
        "two sides in opposition, and the viewer wants to know who wins",
        "two clear opposing subjects facing each other, strong colour contrast between the two "
        "sides",
    ),
    "extreme_emotion": (
        "a face or reaction that the viewer wants to understand",
        "a large close-up face with one strong, readable emotion, eyes toward the camera or "
        "toward the cause of the emotion",
    ),
    "warning_mistake": (
        "the viewer fears they are making the mistake, or that something is going wrong",
        "a danger signal as a picture: a red mark, a crack, a broken or overloaded object, a "
        "stopping gesture",
    ),
    "secret_reveal": (
        "the viewer is about to learn what others do not know",
        "a hidden thing being uncovered: a lifted cover, a door opening, a light on a hidden "
        "detail",
    ),
    "high_stakes": (
        "something valuable is at risk and the viewer wants to know if it holds",
        "the valuable thing and the danger close to each other: a tipping balance, a final "
        "choice, a clock, a narrow edge",
    ),
    "pattern_interrupt": (
        "a strange or impossible image that stops the scroll before the viewer understands it",
        "an unexpected combination of things that do not belong together, in a believable "
        "photographic style",
    ),
    "relatable_pain": (
        "the viewer recognises their own frustration and wants it fixed",
        "a familiar, annoying everyday situation shown clearly, with the frustration visible in "
        "the scene or on a face",
    ),
}

# --- Limits ----------------------------------------------------------------------------------

HOOKS_MIN: Final = 5
HOOKS_MAX: Final = 8

LABEL_MAX_CHARS: Final = 40
CLICK_REASON_MAX_CHARS: Final = 200
IMAGE_PROMPT_MAX_CHARS: Final = 1200
REASON_MAX_CHARS: Final = 200

VIEWER_MAX_CHARS: Final = 300
PROMISE_MAX_CHARS: Final = 300
HOOK_ID_MAX_CHARS: Final = 20
HOOK_MAX_CHARS: Final = 250
EMOTION_MAX_CHARS: Final = 60
VISUAL_MAX_CHARS: Final = 300
DELIVERED_BY_MAX_CHARS: Final = 250

HOOK_LIMIT_NAMES: Final = {
    "viewer": VIEWER_MAX_CHARS,
    "promise": PROMISE_MAX_CHARS,
    "hooks[].id": HOOK_ID_MAX_CHARS,
    "hooks[].hook": HOOK_MAX_CHARS,
    "hooks[].emotion": EMOTION_MAX_CHARS,
    "hooks[].visual": VISUAL_MAX_CHARS,
    "hooks[].delivered_by": DELIVERED_BY_MAX_CHARS,
}

LIMIT_NAMES: Final = {
    "label": LABEL_MAX_CHARS,
    "click_reason": CLICK_REASON_MAX_CHARS,
    "headline": HEADLINE_MAX_CHARS,
    "people_reason": REASON_MAX_CHARS,
    "image_prompt": IMAGE_PROMPT_MAX_CHARS,
}

# The hooks call reads the whole script and thinks; the concepts call writes four prompts of
# about 100 words each. The model's reasoning counts against both caps.
HOOKS_MAX_TOKENS: Final = 8_000
MAX_TOKENS: Final = 12_000
REASONING_EFFORT: Final = "high"

# Words that mean the prompt is about the thumbnail and not about the picture. The image model
# would try to draw them.
_META_WORDS: Final = re.compile(r"\b(thumbnails?|viewers?|clicks?|clicking|clickbait)\b", re.I)
_HOOK_ID: Final = re.compile(r"[A-Za-z0-9_-]+")


# --- The instructions ------------------------------------------------------------------------


def _playbook_lines() -> str:
    return "\n".join(
        f'- "{strategy}": {meaning}. In a picture: {shown}.'
        for strategy, (meaning, shown) in PLAYBOOK.items()
    )


_HOOKS_RULES: Final = """\
You are the packaging strategist of a video channel. You decide what would make a stranger \
press play on one video, seeing only its thumbnail and title in a feed. You are given the script \
of the video, a short description of it, its scenes and its title. You never draw anything; the \
hooks you find are given to an art director who designs the thumbnails.

WHAT THE VIDEO IS ABOUT
The script is the main source. The description (title, subject, tone, visual style) is \
background. When the script is empty, work from the description and the scenes.

WHAT YOU DO
1. Decide who the viewer is: who would want this video, what they already know and what they \
want from it. Write it as "viewer".
2. Decide the promise: the one thing the video gives that this viewer cannot get easily \
elsewhere. Write it as "promise".
3. Find {min_hooks} to {max_hooks} hooks. A hook is one specific thing in the video that would \
make that viewer stop scrolling: a surprising fact or number, a result, a conflict, a mistake, a \
secret, a risk, a strong emotion, an odd image. Look for the most extreme and most specific \
version of each, not a general description of the topic. Hooks must differ from each other and \
should use at least four different strategies.

THE CLICK PLAYBOOK
Each hook uses the strategy that makes it work:
{playbook}

Every hook has these fields:
- "id": a short id for the hook, such as "h1" (letters, digits, "_" or "-", no spaces).
- "hook": the hook in plain sentences: what is surprising, strong or unresolved, and why this \
viewer cares.
- "strategy": one of "{strategies}".
- "emotion": the feeling it should make: for example curiosity, fear, surprise, outrage or envy.
- "visual": one concrete picture that shows the hook, built only from things the script \
contains (objects, people, places, results). No words, logos or numbers in it: it must work as a \
picture with nothing written on it.
- "delivered_by": the part of the video that pays the hook off, in a few words. A hook that the \
video does not deliver is not allowed: curiosity is welcome, a promise the video breaks is not. \
Do not use a hook whose payoff you cannot name.

{feedback}

{length_rule}"""

_HOOKS_SHAPE: Final = """{"viewer": "...", "promise": "...", "hooks": [{"id": "h1", \
"hook": "...", "strategy": "curiosity_gap", "emotion": "...", "visual": "...", \
"delivered_by": "..."}, ... {min_hooks} to {max_hooks} items ...]} \
(the values here only show the form, never copy them)"""


_RULES: Final = """\
You are the art director of a video channel. You design the thumbnail of one video: the still \
picture a person sees in a feed before they press play. A strategist has already found what \
would make this video's viewer press play (HOOKS). You are also given a short description of \
the video, its title, the people who may appear and the places that may appear. Other programs \
draw the picture from your answer and write the headline on it. You never draw anything.

WHAT YOU WRITE
Exactly {count} concepts. Each is built on one hook from HOOKS and uses one strategy from the \
playbook below. The {count} concepts must use {count} DIFFERENT strategies and show different \
hooks, so the owner can choose between truly different ideas, not one idea four times.

THE CLICK PLAYBOOK
{playbook}

HOW A THUMBNAIL WINS THE CLICK
- One focal point that reads in under a second on a phone, with one subject and a plain \
background. No clutter, no small details.
- Strong contrast and colours that separate the subject from the background.
- When a face is used, it is large, with one strong emotion that can be read at a glance.
- It makes a person ask a question they can only answer by watching. Show the intriguing part, \
not the answer. Prefer the most specific and extreme version of the hook.
- It is honest: it shows and promises only what the video delivers.
- Picture, headline and the video's title work as one loop: the title says what, the picture \
shows the hook, and the headline adds the missing word or two. The headline never repeats the \
title and never explains the picture.
- The picture never shows text, letters, numbers, logos, signs, or screens and papers with \
writing on them: the image model cannot spell, and the only words are the headline that a \
program writes. Show ideas with objects, shapes, colours, faces and symbols instead.

Every concept has these fields:
- "label": a short name for the idea.
- "strategy": one of "{strategies}".
- "hook_id": the "id" of the hook from HOOKS this concept is built on.
- "click_reason": one or two sentences on why this makes a person press play.
- "headline": the words written on the thumbnail by a program. At most {headline_words} words \
and {headline_chars} characters, in the language of the video, and 2 to 4 words is best. Leave \
it empty ("") only when the picture alone does the job. It must not say anything the video does \
not deliver.
- "text_area": where the headline goes, one of "{areas}". The picture leaves that area empty \
and plain, so the main subject must stay out of it.
- "people": the person who appears in the picture, as a list of at most {max_people} item, or \
an empty list when nobody appears. The item is {{"id", "look"}}. "id" is the id of a person \
from PEOPLE and "look" is one of the looks listed for that person. Only the people listed in \
PEOPLE may appear.
- "environment": the id of the one place from PLACES that is the setting of the picture, or \
null when no place is used. Only the places listed in PLACES may be used.
- "people_reason": one short sentence on why this person and this place appear, or why nobody \
does.
- "image_prompt": the complete prompt that the image model draws the picture from.

HOW TO WRITE "image_prompt"
- Write it as a description of the picture only, in plain visual language. Never mention a \
thumbnail, a viewer, clicking, a hook, a headline or a strategy.
- Use this order: the main subject first, then its expression and pose, then the setting, then \
the lighting, then the camera angle and lens, then the colour palette. Be concrete: say what \
each thing is, where it is in the frame, and how big.
- 50 to 150 words, as one paragraph.
- When a person appears, call them by the name given in PEOPLE and describe only their \
expression, pose and where they are in the frame. Do not describe their face, hair or clothes: \
the image model is given a photo of them, and a description that differs from it makes the \
likeness worse.
- When a place is the setting, say what the place is, and let the picture of the place decide \
its look.
- Keep the main subject out of the "text_area" and say which part of the frame is plain.
- Write no text, letters, numbers, logos or signs into the picture.

DECIDING WHO AND WHAT APPEARS
Decide for each concept on its own what helps. A face with a clear emotion is often the \
strongest thumbnail, but a concept about an object, a place or a result can be stronger with \
nobody in it. Use at least one concept with nobody and one with a person when PEOPLE is not \
empty. Never use more than one person in a picture: faces get too small. Use a place when the \
setting is part of the hook, not in every concept. When PEOPLE is empty, every "people" list is \
empty, and when PLACES is empty, every "environment" is null.

{feedback}

{length_rule}"""

_SHAPE: Final = """{"concepts": [{"label": "...", "strategy": "extreme_emotion", \
"hook_id": "h1", "click_reason": "...", "headline": "...", "text_area": "left", \
"people": [{"id": "...", "look": "default"}], "environment": null, "people_reason": "...", \
"image_prompt": "..."}, ... exactly four items ...]} \
(the values here only show the form, never copy them)"""


def _hooks_instructions() -> str:
    return (
        _HOOKS_RULES.format(
            min_hooks=HOOKS_MIN,
            max_hooks=HOOKS_MAX,
            playbook=_playbook_lines(),
            strategies='", "'.join(PLAYBOOK),
            feedback=user_feedback.INSTRUCTION,
            length_rule=length_rule(HOOK_LIMIT_NAMES),
        )
        + "\n\nAnswer with one JSON object only, in exactly this form: "
        + _HOOKS_SHAPE.replace("{min_hooks}", str(HOOKS_MIN)).replace("{max_hooks}", str(HOOKS_MAX))
    )


def _instructions() -> str:
    return (
        _RULES.format(
            count=CONCEPT_COUNT,
            playbook=_playbook_lines(),
            strategies='", "'.join(PLAYBOOK),
            headline_words=HEADLINE_MAX_WORDS,
            headline_chars=HEADLINE_MAX_CHARS,
            areas='", "'.join(TEXT_AREAS),
            max_people=MAX_PEOPLE,
            feedback=user_feedback.INSTRUCTION,
            length_rule=length_rule(LIMIT_NAMES),
        )
        + "\n\nAnswer with one JSON object only, in exactly this form: "
        + _SHAPE
    )


def context_for_model(
    bible: dict[str, Any],
    orientation: str,
    script_text: str,
    scene_titles: list[str],
    cast: list[dict[str, Any]],
    places: list[dict[str, Any]],
    youtube_title: str | None = None,
) -> dict[str, Any]:
    """What the model is told about the video, as one dict. `cast` is what
    `services/thumbnail_concepts.CastOption.for_model` gives for each person and `places` what
    `PlaceOption.for_model` gives for each place. The script is given whole. `youtube_title` is
    the title of the newest YouTube draft, or None when there is none.
    """
    return {
        "video": bible_for_model(bible),
        "orientation": orientation,
        "youtube_title": youtube_title,
        "scenes": scene_titles,
        "people": cast,
        "places": places,
        "script": script_text.strip(),
    }


def _request(
    system: str,
    parts: list[str],
    *,
    model: str,
    max_tokens: int,
) -> dict[str, Any]:
    return {
        "model": model,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": "\n\n".join(parts)},
        ],
        "max_tokens": max_tokens,
        "stream": True,
        # Without this the stream carries no token counts, which the job records.
        "stream_options": {"include_usage": True},
        "response_format": {"type": "json_object"},
        "reasoning_effort": REASONING_EFFORT,
    }


def build_hooks_request(
    context: dict[str, Any],
    *,
    model: str,
    feedback: user_feedback.Feedback | None = None,
) -> dict[str, Any]:
    """The exact request body of the first call (the hooks). It holds text only and is stored on
    the job. It is told about the video and its script, not about the people and places.
    """
    facts = {
        "video": context.get("video"),
        "orientation": context.get("orientation"),
        "youtube_title": context.get("youtube_title"),
    }
    parts = [
        "VIDEO (JSON):\n" + json.dumps(facts, ensure_ascii=False, indent=1),
        "SCENE TITLES (JSON):\n" + json.dumps(context.get("scenes", []), ensure_ascii=False),
        "SCRIPT:\n" + str(context.get("script", "")),
    ]
    if feedback is not None:
        parts += user_feedback.blocks(feedback, "PREVIOUS CONCEPTS")
    return _request(_hooks_instructions(), parts, model=model, max_tokens=HOOKS_MAX_TOKENS)


def build_request(
    context: dict[str, Any],
    hooks: dict[str, Any],
    *,
    model: str,
    feedback: user_feedback.Feedback | None = None,
) -> dict[str, Any]:
    """The exact request body of the second call (the four concepts). It holds text only and is
    stored on the job. `hooks` is the checked answer of the first call; the script is not sent
    again.
    """
    facts = {
        "video": context.get("video"),
        "orientation": context.get("orientation"),
        "youtube_title": context.get("youtube_title"),
        "people": context.get("people", []),
        "places": context.get("places", []),
    }
    parts = [
        "VIDEO, PEOPLE AND PLACES (JSON):\n" + json.dumps(facts, ensure_ascii=False, indent=1),
        "HOOKS (JSON):\n" + json.dumps(hooks, ensure_ascii=False, indent=1),
    ]
    if feedback is not None:
        parts += user_feedback.blocks(feedback, "PREVIOUS CONCEPTS")
    return _request(_instructions(), parts, model=model, max_tokens=MAX_TOKENS)


# --- Checking what was written ---------------------------------------------------------------


def _text(value: object, path: str, max_chars: int, *, required: bool = True) -> str:
    if not isinstance(value, str):
        raise ValueError(f'The "{path}" was missing or was not text.')
    text = " ".join(value.split())
    if required and not text:
        raise ValueError(f'The "{path}" was empty.')
    return fit_text(text, path, max_chars, None)


def _strategy(value: object, path: str) -> str:
    if not isinstance(value, str) or value not in PLAYBOOK:
        raise ValueError(f'The "{path}" "{value}" must be one of "' + '", "'.join(PLAYBOOK) + '".')
    return value


def _headline(value: object, path: str) -> str:
    """A headline: on one line, with no words at all allowed (a thumbnail with no text)."""
    if not isinstance(value, str):
        raise ValueError(f'The "{path}" was missing or was not text.')
    text = " ".join(value.split())
    if len(text) > HEADLINE_MAX_CHARS:
        raise ValueError(
            f'The "{path}" "{text}" was {len(text)} characters; the most allowed is '
            f"{HEADLINE_MAX_CHARS}."
        )
    if len(text.split()) > HEADLINE_MAX_WORDS:
        raise ValueError(
            f'The "{path}" "{text}" had {len(text.split())} words; the most allowed is '
            f"{HEADLINE_MAX_WORDS}."
        )
    return text


def check_headline(value: object) -> str:
    """A headline the owner typed, on one line (empty is allowed), or ValueError with a sentence
    for the user.
    """
    return _headline(value, "headline")


def _image_prompt(value: object, path: str) -> str:
    text = _text(value, path, IMAGE_PROMPT_MAX_CHARS)
    found = _META_WORDS.search(text)
    if found is not None:
        raise ValueError(
            f'The "{path}" used the word "{found.group(0)}". The prompt must describe only the '
            "picture, never the thumbnail, the viewer or clicking."
        )
    return text


def _hook(item: object, number: int, seen: set[str]) -> dict[str, str]:
    where = f"hooks[{number}]"
    if not isinstance(item, dict):
        raise ValueError(f'The "{where}" was not an object.')
    hook_id = _text(item.get("id"), f"{where}.id", HOOK_ID_MAX_CHARS)
    if _HOOK_ID.fullmatch(hook_id) is None:
        raise ValueError(f'The "{where}.id" "{hook_id}" may hold only letters, digits, _ and -.')
    if hook_id in seen:
        raise ValueError(f'The hook id "{hook_id}" is used twice.')
    seen.add(hook_id)
    return {
        "id": hook_id,
        "hook": _text(item.get("hook"), f"{where}.hook", HOOK_MAX_CHARS),
        "strategy": _strategy(item.get("strategy"), f"{where}.strategy"),
        "emotion": _text(item.get("emotion"), f"{where}.emotion", EMOTION_MAX_CHARS),
        "visual": _text(item.get("visual"), f"{where}.visual", VISUAL_MAX_CHARS),
        "delivered_by": _text(
            item.get("delivered_by"), f"{where}.delivered_by", DELIVERED_BY_MAX_CHARS
        ),
    }


def check_hooks(answer: dict[str, Any]) -> dict[str, Any]:
    """The first call's answer as `{"viewer", "promise", "hooks": [...]}`, or ValueError with a
    message fit for the user and for the model's corrected retry.
    """
    items = answer.get("hooks")
    if not isinstance(items, list):
        raise ValueError('The answer had no "hooks" list.')
    if not HOOKS_MIN <= len(items) <= HOOKS_MAX:
        raise ValueError(
            f"The answer had {len(items)} hooks; it must have {HOOKS_MIN} to {HOOKS_MAX}."
        )
    seen: set[str] = set()
    hooks = [_hook(item, number, seen) for number, item in enumerate(items, start=1)]
    return {
        "viewer": _text(answer.get("viewer"), "viewer", VIEWER_MAX_CHARS),
        "promise": _text(answer.get("promise"), "promise", PROMISE_MAX_CHARS),
        "hooks": hooks,
    }


def _people(value: object, path: str, looks_of: dict[str, set[str]]) -> list[dict[str, str]]:
    if not isinstance(value, list):
        raise ValueError(f'The "{path}" was missing or was not a list.')
    if len(value) > MAX_PEOPLE:
        raise ValueError(f'The "{path}" had {len(value)} people; the most allowed is {MAX_PEOPLE}.')
    people: list[dict[str, str]] = []
    seen: set[str] = set()
    for number, item in enumerate(value, start=1):
        where = f"{path}[{number}]"
        if not isinstance(item, dict):
            raise ValueError(f'The "{where}" was not an object.')
        person_id = item.get("id")
        if not isinstance(person_id, str) or person_id not in looks_of:
            raise ValueError(
                f'The "{where}.id" "{person_id}" is not one of the people listed in PEOPLE.'
            )
        if person_id in seen:
            raise ValueError(f'The person "{person_id}" appears twice in "{path}".')
        seen.add(person_id)
        look = item.get("look")
        if not isinstance(look, str) or look not in looks_of[person_id]:
            raise ValueError(
                f'The "{where}.look" "{look}" is not one of the looks listed for "{person_id}".'
            )
        people.append({"id": person_id, "look": look})
    return people


def _environment(value: object, path: str, place_ids: set[str]) -> str | None:
    """The place of a concept: None (a missing key, null or an empty text) or the id of one of
    the places that may appear.
    """
    if value is None or value == "":
        return None
    if not isinstance(value, str) or value not in place_ids:
        raise ValueError(f'The "{path}" "{value}" is not one of the places listed in PLACES.')
    return value


def check_content(
    answer: dict[str, Any],
    looks_of: dict[str, set[str]],
    place_ids: set[str],
    hooks: dict[str, Any],
) -> dict[str, Any]:
    """The concepts of `answer` as the stored content `{"hooks": ..., "concepts": [...]}`, or
    ValueError with a message fit for the user and for the model's corrected retry.

    `looks_of` maps each person who may appear to the look slugs they may wear, `place_ids`
    holds the ids of the places that may appear, and `hooks` is the checked answer of the hooks
    call (`check_hooks`), whose ids a concept's `hook_id` must be one of. The four concepts must
    use four different strategies. A headline may be empty.
    """
    items = answer.get("concepts")
    if not isinstance(items, list):
        raise ValueError('The answer had no "concepts" list.')
    if len(items) != CONCEPT_COUNT:
        raise ValueError(f"The answer had {len(items)} concepts; it must have {CONCEPT_COUNT}.")
    hook_ids = {hook["id"] for hook in hooks["hooks"]}
    concepts: list[dict[str, Any]] = []
    for number, item in enumerate(items, start=1):
        where = f"concepts[{number}]"
        if not isinstance(item, dict):
            raise ValueError(f'The "{where}" was not an object.')
        area = item.get("text_area")
        if not isinstance(area, str) or area not in TEXT_AREAS:
            raise ValueError(
                f'The "{where}.text_area" "{area}" must be one of "'
                + '", "'.join(TEXT_AREAS)
                + '".'
            )
        hook_id = item.get("hook_id")
        if not isinstance(hook_id, str) or hook_id not in hook_ids:
            raise ValueError(f'The "{where}.hook_id" "{hook_id}" is not the id of a hook in HOOKS.')
        concepts.append(
            {
                "label": _text(item.get("label"), f"{where}.label", LABEL_MAX_CHARS),
                "strategy": _strategy(item.get("strategy"), f"{where}.strategy"),
                "hook_id": hook_id,
                "click_reason": _text(
                    item.get("click_reason"), f"{where}.click_reason", CLICK_REASON_MAX_CHARS
                ),
                "headline": _headline(item.get("headline"), f"{where}.headline"),
                "text_area": area,
                "people": _people(item.get("people"), f"{where}.people", looks_of),
                "environment": _environment(
                    item.get("environment"), f"{where}.environment", place_ids
                ),
                "people_reason": _text(
                    item.get("people_reason"), f"{where}.people_reason", REASON_MAX_CHARS
                ),
                "image_prompt": _image_prompt(item.get("image_prompt"), f"{where}.image_prompt"),
            }
        )
    strategies = [concept["strategy"] for concept in concepts]
    if len(set(strategies)) != CONCEPT_COUNT:
        raise ValueError(
            f"The {CONCEPT_COUNT} concepts used the strategies {strategies}; each concept must "
            "use a different strategy."
        )
    return {"hooks": hooks, "concepts": concepts}
