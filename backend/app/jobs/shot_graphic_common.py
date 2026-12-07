"""What the jobs of the graphic shots of an explainer share (EXG-005): the browser checks of the
motion service, the sentences and records made from them, the warnings of a component, and how an
attempt is marked failed.

The jobs are `write_shot_graphic_component`, `write_shot_graphic_scene` and
`render_shot_graphic`. They follow the Graphics lab's jobs of the same shape; the differences are
that they read an attempt (`shot_graphic` row) and not a lab run, that their numbers are checked
against the context of the shot and not against one line, and that a component that cannot work
is marked `failed_outright` (§3.7).

A check never fails a job because the motion service could not be reached: that says nothing about
the graphic, so the code is saved as "not checked" and the render then reports the service's
message.
"""

from __future__ import annotations

import logging
from collections import Counter
from dataclasses import dataclass
from typing import Any, Final

from app.core import settings as settings_service
from app.db.models import ShotGraphic
from app.db.session import SessionLocal
from app.jobs import phase_writer, phases, store
from app.providers import motion_renderer
from app.services import graphics_blocks, graphics_code_checks

_logger = logging.getLogger(__name__)

TOO_LONG: Final = "The model's answer was cut off because it reached the token limit."

# How long a motion's entrance lasts, in frames (`motion/src/templates/motion.ts`): the frame where
# a beat's part has arrived is the beat's frame plus this.
ENTRANCE_FRAMES: Final = {"snappy": 12, "smooth": 18, "calm": 24}
# The most frames one browser check draws (`MAX_CHECK_FRAMES` of the motion service).
MAX_CHECK_FRAMES: Final = 16
# The longest error text sent to the model in a repair, each error on its own.
REPAIR_ERROR_MAX_CHARS: Final = 2_000
# The frames whose words differ between two drawings that are reported (TRN-005), and the words
# named in each.
MAX_TEXT_PROBLEMS: Final = 6
MAX_LISTED_WORDS: Final = 8


@dataclass(frozen=True)
class Checked:
    """What the browser check of a component came to. `answer` is the service's answer, or None
    when the check could not be made, and `reason` says why.
    """

    answer: dict[str, Any] | None
    reason: str | None = None

    @property
    def failed(self) -> bool:
        return self.answer is not None and not self.answer.get("ok")


@dataclass(frozen=True)
class Measured:
    """What the layout check of a block scene came to: `problems` is None when the scene could
    not be measured, and `reason` says why.
    """

    problems: list[str] | None
    reason: str | None = None


def errors_of(answer: dict[str, Any]) -> list[str]:
    """The errors of a failed check, as sentences for the card and for the model."""
    sentences: list[str] = []
    for item in answer.get("errors") or []:
        message = str(item.get("message"))
        if answer.get("stage") == "transpile":
            sentences.append(f"The code does not compile: {message}")
        elif item.get("frame") is not None:
            sentences.append(f"Drawing frame {item['frame']} failed: {message}")
        else:
            sentences.append(message)
    return sentences or ["The component could not be drawn."]


def repair_errors(errors: list[str]) -> list[str]:
    """The errors of a failed check or render as they are sent to the model: each at most
    `REPAIR_ERROR_MAX_CHARS` long.
    """
    return [error[:REPAIR_ERROR_MAX_CHARS] for error in errors]


def outright_message(repairs: int, errors: list[str]) -> str:
    """What the card says of a component that has failed outright (§3.7)."""
    noun = "repair" if repairs == 1 else "repairs"
    return f"The generated component failed after {repairs} {noun}: " + " ".join(errors)


def check_frames(resolved: dict[str, Any]) -> list[int]:
    """The frames the browser check draws (§3.7), in ascending order: the first, the middle and
    the last frame, every beat's frame, and the frame where each beat's entrance ends. Frames
    past the end are moved to the last frame, repeats are dropped, and at most
    `MAX_CHECK_FRAMES` are kept, the first three and the beats before the ends of the entrances.
    """
    frames = int(resolved["frames"])
    last = frames - 1
    beats = [int(beat["frame"]) for beat in (resolved.get("beats") or {}).values()]
    entrance = ENTRANCE_FRAMES.get(str((resolved.get("theme") or {}).get("motion")), 0)
    wanted = [0, frames // 2, last, *beats, *(min(frame + entrance, last) for frame in beats)]
    kept: list[int] = []
    for frame in wanted:
        frame = max(0, min(frame, last))
        if frame not in kept:
            kept.append(frame)
    return sorted(kept[:MAX_CHECK_FRAMES])


async def _motion_url() -> str:
    async with SessionLocal() as session:
        return await settings_service.get_str(session, settings_service.MOTION_URL_KEY)


async def check_component(
    job_id: int, resolved: dict[str, Any], code: str, *, stage: int | None = None
) -> Checked:
    """Has the motion service compile `code` and draw still frames of it, on the stage when
    `stage` is given (GRX-002). A service that cannot be reached, or cannot run the check, is not
    a failure of the job.
    """
    await phase_writer.note(job_id, phases.CHECKING_COMPONENT)
    body: dict[str, Any] = {
        "width": int(resolved["width"]),
        "height": int(resolved["height"]),
        "fps": int(resolved["fps"]),
        "frames": int(resolved["frames"]),
        "resolved": resolved,
        "code": code,
        "at_frames": check_frames(resolved),
    }
    if stage is not None:
        body["stage"] = stage
    try:
        answer = await motion_renderer.checks(await _motion_url(), body)
    except motion_renderer.MotionServiceError as exc:
        _logger.warning("job %d: the component could not be checked: %s", job_id, exc)
        return Checked(None, str(exc))
    return Checked(answer)


@dataclass(frozen=True)
class ShapeChecks:
    """The browser checks of a component drawn at the panel's size and, for an overlay that is
    also alone in its stretch, full screen (TRN-005). `full` is None when there is no full size or
    the panel check failed, and `problems` are the frames whose words differ between the two (or
    from what the panel showed before a second-shape write).
    """

    panel: Checked
    full: Checked | None = None
    problems: tuple[str, ...] = ()

    @property
    def full_failed(self) -> bool:
        return (self.full is not None and self.full.failed) or bool(self.problems)

    @property
    def failed(self) -> bool:
        return self.panel.failed or self.full_failed

    def errors(self) -> list[str]:
        """The sentences of every failure, for the model and for the card."""
        errors = errors_of(self.panel.answer) if self.panel.failed and self.panel.answer else []
        if self.full is not None and self.full.failed and self.full.answer is not None:
            errors += [
                f"In the full-screen drawing: {error}" for error in errors_of(self.full.answer)
            ]
        return [*errors, *self.problems]


def _words_by_frame(texts: object) -> dict[int, Counter[str]]:
    """The words on screen at each frame of a check's `texts`, in lower case."""
    found: dict[int, Counter[str]] = {}
    for item in texts if isinstance(texts, list) else []:
        frame = item.get("frame") if isinstance(item, dict) else None
        text = item.get("text") if isinstance(item, dict) else None
        if isinstance(frame, int) and not isinstance(frame, bool) and isinstance(text, str):
            found[frame] = Counter(text.lower().split())
    return found


def _quoted(words: Counter[str]) -> str:
    listed = sorted(words.elements())
    shown = ", ".join(f"'{word}'" for word in listed[:MAX_LISTED_WORDS])
    return shown + (" and more" if len(listed) > MAX_LISTED_WORDS else "")


def same_texts(first: object, second: object, what: str) -> list[str]:
    """The frames at which two checks of one component show other words (TRN-005), one sentence
    each: `first` and `second` are the `texts` of the answers, and `what` names the second drawing
    against the first. Line breaks do not count, so the words are compared as a multiset. Only the
    frames both checks drew are compared. Pure.
    """
    one, two = _words_by_frame(first), _words_by_frame(second)
    problems: list[str] = []
    for frame in sorted(set(one) & set(two)):
        missing, added = one[frame] - two[frame], two[frame] - one[frame]
        if not missing and not added:
            continue
        parts = [
            *([f"without {_quoted(missing)}"] if missing else []),
            *([f"with {_quoted(added)} added"] if added else []),
        ]
        problems.append(f"At frame {frame}, {what} shows other words: {'; '.join(parts)}.")
    return problems[:MAX_TEXT_PROBLEMS]


async def check_shapes(
    job_id: int,
    resolved: dict[str, Any],
    full_resolved: dict[str, Any] | None,
    code: str,
    *,
    stage: int | None = None,
    baseline: object = None,
) -> ShapeChecks:
    """Checks a component at the panel's size and then, when it passed and there is a full size,
    full screen (TRN-005), and compares the words both show at each frame. `baseline` is the
    `texts` the panel showed before a second-shape write: the panel must still show them.
    """
    panel = await check_component(job_id, resolved, code, stage=stage)
    if panel.failed:
        return ShapeChecks(panel)
    problems: list[str] = []
    if baseline is not None and panel.answer is not None:
        problems += same_texts(baseline, panel.answer.get("texts"), "the panel drawing than before")
    if full_resolved is None:
        return ShapeChecks(panel, problems=tuple(problems))
    full = await check_component(job_id, full_resolved, code, stage=stage)
    if panel.answer is not None and full.answer is not None and not full.failed:
        problems += same_texts(
            panel.answer.get("texts"), full.answer.get("texts"), "the full-screen drawing"
        )
    return ShapeChecks(panel, full, tuple(problems))


def shapes_record(checked: ShapeChecks, repairs: int, repair_limit: int) -> dict[str, Any]:
    """What is stored of the full-screen check of a component (TRN-005), beside `checks_record`
    of the panel check: the check itself and the frames whose words differ."""
    record = (
        checks_record(checked.full, repairs, repair_limit)
        if checked.full is not None
        else {"checked": False, "reason": "The panel check failed first."}
    )
    record["texts_differ"] = list(checked.problems)
    return record


async def measure_layout(job_id: int, resolved: dict[str, Any], scene: dict[str, Any]) -> Measured:
    """Has the motion service lay `scene` out and turns its report into problems. A service that
    cannot be reached, or does not accept the scene, is not a failure of the job.
    """
    await phase_writer.note(job_id, phases.CHECKING_BLOCK_LAYOUT)
    body = {
        "width": int(resolved["width"]),
        "height": int(resolved["height"]),
        "fps": int(resolved["fps"]),
        "frames": int(resolved["frames"]),
        "resolved": resolved,
        "input": scene,
        "at_frames": graphics_blocks.layout_frames(scene, resolved),
    }
    try:
        report = await motion_renderer.layout(await _motion_url(), body)
    except motion_renderer.MotionServiceError as exc:
        _logger.warning("job %d: the layout could not be measured: %s", job_id, exc)
        return Measured(None, str(exc))
    return Measured(graphics_blocks.layout_problems(report, resolved))


def checks_record(checked: Checked, repairs: int, repair_limit: int) -> dict[str, Any]:
    """What is stored of the browser check: `checked` is false when it could not be made.
    `repairs` is how many repair asks the job that wrote this input made (EXG-006), and
    `repair_limit` the setting it ran under. `asked_again` (read by the lab's card views) is true
    when there was at least one.
    """
    answer = checked.answer
    record: dict[str, Any] = {
        "checked": answer is not None,
        "passed": None if answer is None else bool(answer.get("ok")),
        "stage": None if answer is None else answer.get("stage"),
        "errors": [] if answer is None or answer.get("ok") else errors_of(answer),
        "check_s": None if answer is None else answer.get("check_s"),
        "asked_again": repairs > 0,
        "repairs": repairs,
        "repair_limit": repair_limit,
    }
    if answer is None:
        record["reason"] = checked.reason
    return record


def component_warnings(
    code: str,
    checked: Checked,
    brief: dict[str, Any],
    context: str,
    resolved: dict[str, Any],
) -> list[str]:
    """The warnings of a component: the numbers its code types (G-7), and the numbers in the text
    the browser showed that neither the context of the shot nor a fact says (the soft rule,
    §3.2).
    """
    warnings = graphics_code_checks.code_warnings(code, resolved, brief)
    if checked.answer is not None and checked.answer.get("ok"):
        warnings += graphics_code_checks.text_warnings(
            checked.answer.get("texts") or [], context, resolved
        )
    return warnings


def sum_usage(*counts: dict[str, int] | None) -> dict[str, int]:
    """The tokens of the calls that were answered, added up. Empty when none was."""
    total: dict[str, int] = {}
    for one in counts:
        for key, value in (one or {}).items():
            total[key] = total.get(key, 0) + value
    return total


async def fail_attempt(
    job_id: int,
    row_id: int,
    message: str,
    *,
    saved: Any = None,
    metrics: dict[str, Any] | None = None,
    outright: bool = False,
) -> None:
    """Fails the job and puts the message on its attempt, so the card shows it. `saved` (code
    that was written but does not work) goes on the attempt as its input. `outright` marks a
    component that has failed outright (§3.7). A job that was cancelled meanwhile leaves the
    attempt alone.
    """
    async with SessionLocal() as session:
        job = await store.get_job(session, job_id)
        row = await session.get(ShotGraphic, row_id)
        if job is not None and job.status == "running" and row is not None:
            if saved is not None:
                row.input = saved
            if metrics is not None:
                row.metrics = metrics
            row.last_error = message[: store.ERROR_MAX_CHARS]
            row.failed_outright = outright
        await store.fail_job(session, job_id, message)
