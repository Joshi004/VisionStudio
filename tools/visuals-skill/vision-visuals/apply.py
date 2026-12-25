"""Apply a visuals draft to a Vision AI STD project (VIS-007, the vision-visuals skill).

    python3 apply.py --project 98 --draft draft.json [--drops drops.json] [--apply]

`draft.json` is the body of `POST /api/projects/{id}/visuals-preview`: the whole list of evidence
claims, footage marks and graphic suggestions the project should have. Every item has an `id`: the
app's id for an item that exists (kept, maybe with a new hint or note), any other id for a new
one (`new1`, `new2`, ...). An item whose words are those of an existing item is that item, whatever
its id. A list left out of the draft is not touched.

`drops.json` (optional) maps the id of an existing item that is dropped to one line on why. A
GLM proposal keeps it as its hint or note; an owner's mark is removed and the line is not stored.

Last (VIS-009), each layer in the draft is marked decided, so the app's run stops waiting for
the visuals pass: a layer with items is set, an empty list (`"graphics": []`) is "None for this
video". A layer left out of the draft stays as it is. It is marked only once the stored items
match the draft.

Without `--apply` nothing is written: the calls are printed. With it they are made in order
(drops, then changes, then new items, then the graphics), and the stored preview is compared with
the draft's. The script stops at the first call the app refuses; running it again carries on from
what is stored, since every call is worked out from the app's state.

Standard library only. It talks to the app at `--base` (default http://127.0.0.1:5480) and to
nothing else.
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request
from collections import Counter
from typing import Any

NOTE_MAX = 300


class Refused(RuntimeError):
    pass


class Api:
    def __init__(self, base: str, project: int, write: bool) -> None:
        self.base = base.rstrip("/")
        self.project = project
        self.write = write
        self.calls = 0

    def _send(self, method: str, path: str, body: Any = None) -> Any:
        url = f"{self.base}/api{path}"
        data = None if body is None else json.dumps(body).encode("utf-8")
        request = urllib.request.Request(url, data=data, method=method)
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

    def get(self, path: str) -> Any:
        return self._send("GET", f"/projects/{self.project}{path}")

    def preview(self, draft: dict[str, Any]) -> Any:
        return self._send("POST", f"/projects/{self.project}/visuals-preview", draft)

    def change(self, method: str, path: str, body: Any, what: str) -> Any:
        """A call that writes: printed, and made only with --apply."""
        self.calls += 1
        shown = "" if body is None else " " + json.dumps(body, ensure_ascii=False)[:160]
        print(f"  {'' if self.write else '(dry run) '}{method} {path}{shown}  # {what}")
        if not self.write:
            return None
        return self._send(method, f"/projects/{self.project}{path}", body)


def _note(text: str | None, label: str) -> str:
    text = " ".join((text or "").split())
    if len(text) > NOTE_MAX:
        raise Refused(f"{label}: {len(text)} characters, at most {NOTE_MAX}.")
    return text


def _words(item: dict[str, Any]) -> tuple[int, int, str]:
    return int(item["start"]), int(item["end"]), str(item["text"])


def _located(
    preview: dict[str, Any], kinds: tuple[str, ...]
) -> dict[str, tuple[int, int, str]]:
    """Where the preview found each draft item's words, by the draft's id."""
    return {
        entry["id"]: (entry["start"], entry["end"], entry["text"])
        for entry in preview["entries"]
        if entry["kind"] in kinds and entry["id"]
    }


def _match(
    targets: list[dict[str, Any]],
    places: dict[str, tuple[int, int, str]],
    existing: list[dict[str, Any]],
) -> dict[str, dict[str, Any] | None]:
    """The existing item each target is: the one with its id and words, else one with its
    words (a dropped GLM proposal included), else none (a new item)."""
    by_id = {item["id"]: item for item in existing}
    by_words: dict[tuple[int, int, str], dict[str, Any]] = {}
    # A kept or undecided item wins over a dropped proposal with the same words.
    for item in sorted(
        existing, key=lambda value: value.get("kept") is False, reverse=True
    ):
        by_words[_words(item)] = item
    matched: dict[str, dict[str, Any] | None] = {}
    used: set[str] = set()
    for target in targets:
        place = places[target["id"]]
        found = by_id.get(target["id"])
        if found is None or _words(found) != place or found["id"] in used:
            found = by_words.get(place)
            if found is not None and found["id"] in used:
                found = None
        if found is not None:
            used.add(found["id"])
        matched[target["id"]] = found
    return matched


def _marks(
    api: Api,
    layer: str,
    path: str,
    note_key: str,
    targets: list[dict[str, Any]],
    places: dict[str, tuple[int, int, str]],
    drops: dict[str, str],
) -> None:
    """Evidence claims (`note_key` hint) or footage marks (`note_key` note)."""
    state = api.get(path)
    if not state.get("wanted"):
        raise Refused(f"This project has no {layer}.")
    existing = state["claims" if layer == "evidence claims" else "marks"]
    matched = _match(targets, places, existing)
    used = {item["id"] for item in matched.values() if item is not None}
    print(f"{layer}: {len(targets)} in the draft, {len(existing)} stored")

    for item in existing:
        if item["id"] in used:
            continue
        if item["origin"] == "glm":
            if item["kept"] is False:
                continue
            body: dict[str, Any] = {"kept": False}
            reason = drops.get(item["id"])
            if reason:
                body[note_key] = _note(reason, f"the drop reason of {item['id']}")
            api.change(
                "PATCH", f"{path}/{item['id']}", body, f"drop GLM's {item['id']}"
            )
        else:
            api.change("DELETE", f"{path}/{item['id']}", None, f"remove {item['id']}")

    for target in targets:
        item = matched[target["id"]]
        if item is None:
            continue
        body = {}
        if item["origin"] == "glm" and item["kept"] is not True:
            body["kept"] = True
        note = _note(target.get(note_key), f"the {note_key} of {target['id']}")
        if (item.get(note_key) or "") != note:
            body[note_key] = note
        if target.get("kind_hint") and target["kind_hint"] != item.get("kind_hint"):
            body["kind_hint"] = target["kind_hint"]
        if layer == "evidence claims":
            want = target.get("want") or "evidence"
            if want != item.get("want", "evidence"):
                body["want"] = want
            if want == "soundbite" and (target.get("speaker") or None) != item.get(
                "speaker"
            ):
                body["speaker"] = target.get("speaker")
        if body:
            api.change("PATCH", f"{path}/{item['id']}", body, f"keep {item['id']}")

    for target in targets:
        if matched[target["id"]] is not None:
            continue
        start, end, text = places[target["id"]]
        body = {
            "start": start,
            "end": end,
            "text": text,
            note_key: _note(target.get(note_key), f"the {note_key} of {target['id']}"),
        }
        if target.get("kind_hint"):
            body["kind_hint"] = target["kind_hint"]
        answer = api.change("POST", f"{path}/marks", body, f"add {target['id']}")
        want = target.get("want") or "evidence"
        if layer == "evidence claims" and want == "soundbite":
            if answer is None:
                api.change(
                    "PATCH", f"{path}/<new id>", {"want": want}, "make it a sound bite"
                )
                continue
            new = next(
                claim
                for claim in answer["claims"]
                if (claim["start"], claim["end"]) == (start, end)
                and claim["kept"] is not False
            )
            body = {"want": want}
            if target.get("speaker"):
                body["speaker"] = target["speaker"]
            api.change(
                "PATCH", f"{path}/{new['id']}", body, f"make {new['id']} a sound bite"
            )


def _graphics(
    api: Api, targets: list[dict[str, Any]], places: dict[str, tuple[int, int, str]]
) -> None:
    project = api.get("")
    if not project.get("graphics"):
        raise Refused("This project has no graphics.")
    proposals = api.get("/graphic-proposals")
    wanted = {places[target["id"]][:2] for target in targets}
    print(
        f"graphics: {len(targets)} in the draft, {len(project['graphic_suggestions'])} stored"
    )
    for proposal in proposals.get("proposals", []):
        if proposal["kept"] is not None:
            continue
        keep = (proposal["start"], proposal["end"]) in wanted and not proposal[
            "words_changed"
        ]
        verb = "keep" if keep else "drop"
        api.change(
            "PATCH",
            f"/graphic-proposals/{proposal['id']}",
            {"kept": keep},
            f"{verb} GLM's {proposal['id']}",
        )
    suggestions = []
    for target in sorted(targets, key=lambda value: places[value["id"]][:2]):
        start, end, text = places[target["id"]]
        entry: dict[str, Any] = {"start": start, "end": end, "text": text}
        note = _note(target.get("note"), f"the note of {target['id']}")
        if note:
            entry["note"] = note
        suggestions.append(entry)
    stored = [
        {key: value for key, value in entry.items() if key != "id"}
        for entry in project["graphic_suggestions"]
    ]
    for entry in stored:
        if not entry.get("note"):
            entry.pop("note", None)
    if stored != suggestions:
        api.change(
            "PUT",
            "/graphic-suggestions",
            {"suggestions": suggestions},
            f"set the {len(suggestions)} graphics",
        )


def _decide(api: Api, draft: dict[str, Any]) -> None:
    """Marks each layer in the draft decided (VIS-009), in one call. An empty layer is decided
    as "None for this video"."""
    project = api.get("")
    layers = [
        layer
        for layer in ("evidence", "footage", "graphics")
        if draft.get(layer) is not None and not project.get(f"{layer}_decided")
    ]
    if not layers:
        # Already decided: no call, so a project that matches the draft still makes 0 calls.
        return
    body = {f"{layer}_decided": True for layer in layers}
    shown = ", ".join(
        f"{layer}: {len(draft[layer])} items" if draft[layer] else f"{layer}: None for this video"
        for layer in layers
    )
    api.change("PATCH", "", body, f"mark decided ({shown})")


def _signature(preview: dict[str, Any]) -> Counter[tuple[Any, ...]]:
    return Counter(
        (
            entry["kind"],
            entry["start"],
            entry["end"],
            " ".join((entry["note"] or "").split()),
        )
        for entry in preview["entries"]
        if entry["kind"] != "presenter"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--project", type=int, required=True)
    parser.add_argument(
        "--draft", required=True, help="the preview body: evidence, footage, graphics"
    )
    parser.add_argument("--drops", help="{id: why} for existing items that are dropped")
    parser.add_argument(
        "--apply", action="store_true", help="write; without it, a dry run"
    )
    parser.add_argument("--base", default="http://127.0.0.1:5480")
    args = parser.parse_args()

    with open(args.draft, encoding="utf-8") as handle:
        draft = json.load(handle)
    drops: dict[str, str] = {}
    if args.drops:
        with open(args.drops, encoding="utf-8") as handle:
            drops = {str(key): str(value) for key, value in json.load(handle).items()}
    api = Api(args.base, args.project, args.apply)

    try:
        for layer in ("evidence", "footage", "graphics"):
            items = draft.get(layer)
            if items is None:
                continue
            ids = [item.get("id") for item in items]
            if not all(ids) or len(set(ids)) != len(ids):
                raise Refused(f"Every {layer} item of the draft needs its own id.")
        preview = api.preview(draft)
        if preview["errors"]:
            for problem in preview["errors"]:
                print(f"ERROR {problem['code']}: {problem['message']}")
            raise Refused("The draft has errors: fix them first (nothing was written).")
        merged = [w for w in preview["warnings"] if w["code"] == "graphics_merge"]
        if merged:
            for problem in merged:
                print(f"MERGE {problem['message']}")
            raise Refused(
                "Join the touching graphics in the draft first (nothing was written)."
            )

        if draft.get("evidence") is not None:
            places = _located(preview, ("evidence", "soundbite"))
            _marks(
                api,
                "evidence claims",
                "/evidence-claims",
                "hint",
                draft["evidence"],
                places,
                drops,
            )
        if draft.get("footage") is not None:
            places = _located(preview, ("footage",))
            _marks(
                api,
                "footage marks",
                "/footage-marks",
                "note",
                draft["footage"],
                places,
                drops,
            )
        if draft.get("graphics") is not None:
            _graphics(api, draft["graphics"], _located(preview, ("graphic",)))
    except Refused as exc:
        print(f"STOPPED: {exc}")
        return 1

    if not args.apply:
        _decide(api, draft)
        print(
            f"Dry run: {api.calls} calls would be made. Run again with --apply to make them."
        )
        return 0
    stored = api._send("GET", f"/projects/{args.project}/visuals-preview")
    wanted = _signature(preview)
    have = _signature(stored)
    layers = {
        "evidence": ("evidence", "soundbite"),
        "footage": ("footage",),
        "graphics": ("graphic",),
    }
    kinds = {
        kind
        for layer, names in layers.items()
        if draft.get(layer) is not None
        for kind in names
    }
    missing = [key for key in wanted - have if key[0] in kinds]
    extra = [key for key in have - wanted if key[0] in kinds]
    if missing or extra:
        for key in missing:
            print(f"NOT STORED {key}")
        for key in extra:
            print(f"NOT IN THE DRAFT {key}")
        print(f"Applied {api.calls} calls, but the stored items differ from the draft.")
        return 1
    try:
        _decide(api, draft)
    except Refused as exc:
        print(f"STOPPED: the items are stored, but the layers could not be marked decided: {exc}")
        return 1
    print(f"Applied {api.calls} calls. The stored items match the draft.")
    print(f"Warnings: {len(stored['warnings'])}. Errors: {len(stored['errors'])}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
