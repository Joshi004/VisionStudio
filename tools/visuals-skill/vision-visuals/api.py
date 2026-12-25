"""Talk to the Vision AI STD app for the vision-visuals skill (VIS-007). Standard library only.

Read only (the skill may run these without asking):

    python3 api.py get <path> [--out FILE]              GET /api<path>
    python3 api.py preview <project> [DRAFT] [--table] [--out FILE]
                                                        the visuals preview: stored, or of DRAFT
                                                        (POSTed, nothing is stored)
    python3 api.py wait <job id>                        wait for a job to finish

Writes (asked for, and only after the owner's go):

    python3 api.py brief <project> evidence|footage     write the next round's brief, wait for
                                                        the job, print the round
    python3 api.py import <project> evidence|footage    import the newest round, wait, print the
                                                        report

It talks to the app at --base (default http://127.0.0.1:5480) and to nothing else.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

DONE = ("succeeded", "failed", "cancelled")


class Refused(RuntimeError):
    pass


def send(base: str, method: str, path: str, body: Any = None) -> Any:
    data = None if body is None else json.dumps(body).encode("utf-8")
    request = urllib.request.Request(f"{base}/api{path}", data=data, method=method)
    if data is not None:
        request.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            raw = response.read()
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", "replace")
        try:
            detail = json.loads(detail).get("detail", detail)
        except (ValueError, AttributeError):
            pass
        raise Refused(f"{method} {path}: {exc.code} {detail}") from exc
    except urllib.error.URLError as exc:
        raise Refused(
            f"{method} {path}: the app is not reachable ({exc.reason})"
        ) from exc
    return json.loads(raw) if raw else None


def emit(value: Any, out: str | None) -> None:
    text = json.dumps(value, indent=1, ensure_ascii=False)
    if out:
        # The read commands run without asking, so they write only a .json file under the
        # folder they run in.
        target = Path(out).resolve()
        if target.suffix != ".json" or not target.is_relative_to(Path.cwd().resolve()):
            raise Refused(f"--out is a .json file under {Path.cwd()}, not {out}.")
        target.parent.mkdir(parents=True, exist_ok=True)
        with open(target, "w", encoding="utf-8") as handle:
            handle.write(text + "\n")
        print(f"Saved to {out}")
    else:
        print(text)


def table(preview: dict[str, Any]) -> str:
    """The preview as a beat table: one line an entry, then the problems and totals."""

    def cut(text: str, size: int) -> str:
        text = " ".join(text.split())
        return text if len(text) <= size else text[: size - 1] + "…"

    lines = ["  start    end  shown  kind       id      words / note"]
    for entry in preview["entries"]:
        mark = "~" if entry["estimated"] else " "
        lines.append(
            f"{entry['start_s']:7.1f}{mark}{entry['end_s']:6.1f} {entry['shown_s']:5.1f}  "
            f"{entry['kind']:<10} {entry['id'] or '':<7} {cut(entry['text'], 70)}"
        )
        if entry["note"]:
            lines.append(f"{'':38}  ↳ {cut(entry['note'], 110)}")
        if entry["shares"]:
            lines.append(f"{'':38}  shares words with {', '.join(entry['shares'])}")
    lines.append(f"ERRORS ({len(preview['errors'])})")
    lines += [f"  {item['code']}: {item['message']}" for item in preview["errors"]]
    lines.append(f"WARNINGS ({len(preview['warnings'])})")
    lines += [f"  {item['code']}: {item['message']}" for item in preview["warnings"]]
    totals = preview["totals"]
    lines.append(
        f"TOTALS {totals['words']} words, {totals['story_s']:.0f} s"
        f"{' (estimated at ' + str(preview['words_per_second']) + ' words/s)' if totals['estimated'] else ''}: "
        f"evidence {totals['evidence_words']} words, sound bites {totals['soundbite_words']}, "
        f"footage {totals['footage_words']} ({totals['footage_s']:.0f} s shown), "
        f"graphics {totals['graphic_words']} ({totals['graphic_s']:.0f} s shown), "
        f"presenter {totals['presenter_words']}"
    )
    if preview["draft"]:
        lines.append(f"DRAFT layers: {', '.join(preview['draft'])} (nothing stored)")
    return "\n".join(lines)


def wait(base: str, job_id: int, limit_s: float = 600) -> dict[str, Any]:
    started = time.monotonic()
    while True:
        job = send(base, "GET", f"/jobs/{job_id}")
        if job["status"] in DONE:
            return job
        if time.monotonic() - started > limit_s:
            raise Refused(
                f"Job {job_id} is still {job['status']} after {limit_s:.0f} s."
            )
        time.sleep(2)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--base", default="http://127.0.0.1:5480")
    commands = parser.add_subparsers(dest="command", required=True)
    get = commands.add_parser("get")
    get.add_argument("path")
    get.add_argument("--out")
    preview = commands.add_parser("preview")
    preview.add_argument("project", type=int)
    preview.add_argument("draft", nargs="?")
    preview.add_argument("--table", action="store_true")
    preview.add_argument("--out")
    waiting = commands.add_parser("wait")
    waiting.add_argument("job", type=int)
    for name in ("brief", "import"):
        command = commands.add_parser(name)
        command.add_argument("project", type=int)
        command.add_argument("layer", choices=("evidence", "footage"))
    args = parser.parse_args()
    base = args.base.rstrip("/")

    try:
        if args.command == "get":
            if not args.path.startswith("/") or ".." in args.path:
                raise Refused(
                    "The path starts with / and is under /api, for example /projects/98."
                )
            emit(send(base, "GET", args.path), args.out)
        elif args.command == "preview":
            path = f"/projects/{args.project}/visuals-preview"
            if args.draft:
                with open(args.draft, encoding="utf-8") as handle:
                    answer = send(base, "POST", path, json.load(handle))
            else:
                answer = send(base, "GET", path)
            if args.out:
                emit(answer, args.out)
            print(
                table(answer)
                if args.table
                else ("" if args.out else json.dumps(answer, indent=1))
            )
        elif args.command == "wait":
            job = wait(base, args.job)
            print(
                json.dumps(
                    {key: job.get(key) for key in ("id", "type", "status", "error")}
                )
            )
            return 0 if job["status"] == "succeeded" else 1
        else:
            layer_path = f"/projects/{args.project}/{args.layer}"
            started = send(base, "POST", f"{layer_path}/{args.command}")
            job = wait(base, started["job_id"])
            state = send(base, "GET", layer_path)
            if job["status"] != "succeeded":
                print(f"Job {job['id']} {job['status']}: {job.get('error')}")
                return 1
            if args.command == "brief":
                emit(state.get("round"), None)
            else:
                emit(
                    {
                        "round": state.get("round"),
                        "latest_import": state.get("latest_import"),
                    },
                    None,
                )
    except Refused as exc:
        print(f"REFUSED: {exc}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
