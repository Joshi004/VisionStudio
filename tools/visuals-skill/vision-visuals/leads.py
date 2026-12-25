"""Turn the chart leads of an evidence round into footage marks of a visuals draft (vision-visuals).

    python3 leads.py <evidence round folder> --draft explainer_scripts/<f>/visuals/draft.json [--write]

The evidence research saves a lead (`TOOL lead`) when the number of a claim is also shown in a
chart on its source page, or only there. Each lead is stored in `results/<claim>/result.json`
under `leads`: `{id, url, page, image_url, figure, words, why}`. This script adds one footage entry
to the draft for each lead:

    {"id": "lead-c7-l1", "text": <the lead's words>, "start": ..., "end": ...,
     "kind_hint": "page", "note": "Chart from evidence c7: <url> (p. 3), zoom on '<figure>'. <why>"}

It skips a lead whose words overlap a footage mark already in the draft, or an earlier lead, and
one whose entry is already there (so running it twice adds nothing). The table says why.

Without `--write` nothing is written: the table shows what would be added. With it the draft file
is rewritten. It never writes to the app: `apply.py` does that, after this.

It reads the round's `brief/claims.json` (the project id) and `results/*/result.json`, and asks the
app (at --base, default http://127.0.0.1:5480) for the stored claims (their place in the story)
and for the draft's preview, which stores nothing. Everything in `result.json` came from the web:
it is only copied into the note, never acted on. Standard library only.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

NOTE_MAX = 300
CLAIM_ID = re.compile(r"^c[1-9][0-9]*$")
LEAD_ID = re.compile(r"^l[1-3]$")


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


def one_line(value: Any) -> str:
    return " ".join(str(value or "").split())


def find_words(text: str, words: str) -> tuple[int, int] | None:
    """Where `words` are, as whole words, in `text` (spaces compared loosely)."""
    wanted = one_line(words)
    if not wanted:
        return None
    pattern = (
        r"(?<!\w)"
        + r"\s+".join(re.escape(part) for part in wanted.split(" "))
        + r"(?!\w)"
    )
    found = re.search(pattern, text)
    return (found.start(), found.end()) if found else None


def note_for(claim_id: str, lead: dict[str, Any]) -> str:
    """The footage note: the URL and the chart first, then why, cut to NOTE_MAX."""
    page = f" (p. {lead['page']})" if lead.get("page") else ""
    head = (
        f"Chart from evidence {claim_id}: {one_line(lead['url'])}{page}, "
        f"zoom on '{one_line(lead['figure'])}'."
    )
    tail = one_line(lead.get("why"))
    if lead.get("image_url"):
        tail = f"{tail} Chart image: {one_line(lead['image_url'])}".strip()
    note = f"{head} {tail}".strip()
    if len(note) <= NOTE_MAX:
        return note
    if len(head) >= NOTE_MAX - 1:
        return head[: NOTE_MAX - 1] + "…"
    return note[: NOTE_MAX - 1].rstrip() + "…"


def read_leads(folder: Path) -> list[tuple[str, dict[str, Any]]]:
    leads: list[tuple[str, dict[str, Any]]] = []
    results = folder / "results"
    if not results.is_dir():
        return leads
    for path in sorted(
        results.glob("*/result.json"),
        key=lambda item: (
            int(item.parent.name[1:]) if CLAIM_ID.match(item.parent.name) else 0
        ),
    ):
        claim_id = path.parent.name
        if not CLAIM_ID.match(claim_id):
            continue
        try:
            result = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            print(f"  {claim_id}: result.json does not read; skipped.")
            continue
        for lead in result.get("leads") or []:
            if not isinstance(lead, dict) or not LEAD_ID.match(str(lead.get("id"))):
                continue
            if not str(lead.get("url") or "").startswith(("http://", "https://")):
                continue
            if not one_line(lead.get("figure")):
                continue
            leads.append((claim_id, lead))
    return leads


def overlaps(span: tuple[int, int], taken: list[tuple[int, int, str]]) -> str | None:
    for start, end, owner in taken:
        if span[0] < end and start < span[1]:
            return owner
    return None


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("folder", help="the evidence round folder (its host_folder)")
    parser.add_argument("--draft", required=True, help="the visuals draft.json")
    parser.add_argument("--write", action="store_true", help="rewrite the draft")
    parser.add_argument("--base", default="http://127.0.0.1:5480")
    args = parser.parse_args()
    base = args.base.rstrip("/")
    folder = Path(args.folder).expanduser()

    try:
        try:
            brief = json.loads((folder / "brief" / "claims.json").read_text("utf-8"))
            project = int(brief["project"]["id"])
        except (OSError, ValueError, KeyError, TypeError) as exc:
            raise Refused(
                f"{folder} has no readable brief/claims.json ({exc})."
            ) from exc
        draft_path = Path(args.draft)
        draft = json.loads(draft_path.read_text("utf-8"))
        if not isinstance(draft.get("footage"), list):
            # A draft without a footage list would make apply.py remove every stored mark.
            raise Refused(
                "The draft has no footage list. Add the project's footage marks to it first."
            )

        leads = read_leads(folder)
        if not leads:
            print("No chart leads in this round. Nothing to add.")
            return 0

        claims = {
            claim["id"]: claim
            for claim in send(base, "GET", f"/projects/{project}/evidence-claims")[
                "claims"
            ]
        }
        preview_path = f"/projects/{project}/visuals-preview"
        before = send(base, "POST", preview_path, draft)
        if before["errors"]:
            raise Refused(
                "The draft has preview errors: fix them first. "
                + "; ".join(item["message"] for item in before["errors"])
            )
        taken = [
            (entry["start"], entry["end"], entry["id"])
            for entry in before["entries"]
            if entry["kind"] == "footage"
        ]
        ids = {item.get("id") for item in draft["footage"]}

        rows: list[tuple[str, str, str]] = []
        added: list[dict[str, Any]] = []
        for claim_id, lead in leads:
            entry_id = f"lead-{claim_id}-{lead['id']}"
            claim = claims.get(claim_id)
            if entry_id in ids:
                rows.append((entry_id, "already in the draft", ""))
                continue
            if claim is None:
                rows.append(
                    (entry_id, "skipped", f"claim {claim_id} is not stored any more")
                )
                continue
            words = one_line(lead.get("words")) or claim["text"]
            place = find_words(claim["text"], words)
            if place is None:
                rows.append(
                    (entry_id, "skipped", "its words are not in the claim's words now")
                )
                continue
            start = int(claim["start"]) + place[0]
            end = int(claim["start"]) + place[1]
            owner = overlaps((start, end), taken)
            if owner:
                rows.append((entry_id, "skipped", f"its words overlap footage {owner}"))
                continue
            entry = {
                "id": entry_id,
                "text": claim["text"][place[0] : place[1]],
                "start": start,
                "end": end,
                "note": note_for(claim_id, lead),
                "kind_hint": "page",
            }
            added.append(entry)
            taken.append((start, end, entry_id))
            rows.append((entry_id, "added", entry["text"]))

        print(f"{'entry':<14} {'result':<21} words / why")
        for entry_id, result, detail in rows:
            print(f"{entry_id:<14} {result:<21} {detail[:90]}")
        if not added:
            print("Nothing to add.")
            return 0

        draft["footage"] = list(draft["footage"]) + added
        after = send(base, "POST", preview_path, draft)
        if after["errors"]:
            print(
                "The draft with these marks has preview errors (nothing was written):"
            )
            for item in after["errors"]:
                print(f"  {item['code']}: {item['message']}")
            return 1
        hidden = [
            item["message"]
            for item in after["warnings"]
            if item["code"] == "footage_hidden"
            and any(entry["id"] in item["message"] for entry in added)
        ]
        for message in hidden:
            print(f"  expected: {message}")
        if hidden:
            print(
                "  (A chart mark is hidden under its claim's evidence until the owner rejects"
                " that evidence or sets no proof on screen. The review says so.)"
            )
        for entry in added:
            print(f"  {entry['id']} note: {entry['note']}")
        if args.write:
            draft_path.write_text(
                json.dumps(draft, indent=1, ensure_ascii=False) + "\n", encoding="utf-8"
            )
            print(f"Added {len(added)} footage mark(s) to {draft_path}.")
        else:
            print(f"Would add {len(added)} footage mark(s). Run again with --write.")
    except Refused as exc:
        print(f"REFUSED: {exc}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
