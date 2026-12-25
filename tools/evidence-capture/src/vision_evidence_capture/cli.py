"""The command line of the capture tool.

Exit codes: 0 done, 1 refused or checks failed (the message says what to change), 2 wrong usage.
"""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence
from pathlib import Path

from . import RELATIONS, STATUSES, TIERS, TOOL_NAME, TOOL_VERSION
from .rounds import Described, Lead, Refused, Round, check_described


def _add_round(parser: argparse.ArgumentParser) -> None:
    parser.add_argument(
        "--round",
        default=".",
        metavar="FOLDER",
        help="the round folder (default: the current folder)",
    )


def _add_claim(parser: argparse.ArgumentParser, *, evidence: bool = False) -> None:
    parser.add_argument("--claim", required=True, help="the claim id, for example c1")
    if evidence:
        parser.add_argument("--evidence", required=True, help="the evidence id, for example e1")


def _add_described(parser: argparse.ArgumentParser, *, video: bool = False) -> None:
    parser.add_argument(
        "--quote",
        required=True,
        help=(
            "the words said in the video, as the captions have them (a loose match is used)"
            if video
            else "the exact words of the source"
        ),
    )
    parser.add_argument("--relation", required=True, choices=RELATIONS)
    parser.add_argument("--tier", required=True, choices=TIERS, help="source_tier")
    parser.add_argument("--publisher", required=True)
    parser.add_argument(
        "--what-it-says",
        required=True,
        dest="what_it_says",
        help="a plain sentence, including any difference from the claim",
    )
    parser.add_argument("--title", help="default: the page's own title")
    parser.add_argument("--author")
    if video:
        parser.add_argument(
            "--recorded",
            dest="published",
            metavar="YYYY-MM-DD",
            help="the recording date (not the upload date); say how you know in --what-it-says",
        )
    else:
        parser.add_argument("--published", metavar="YYYY-MM-DD")
    parser.add_argument("--archive-url", dest="archive_url")
    parser.add_argument("--notes", default="", help="agent_notes")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog=TOOL_NAME,
        description=(
            "Captures verified screenshots of web pages and PDFs, and video windows of YouTube "
            "quotes, for a research round. It is the only thing that writes coordinates, "
            "screenshots and video, and it writes the whole result.json. Run it inside the "
            "round folder."
        ),
    )
    parser.add_argument("--version", action="version", version=f"{TOOL_NAME} {TOOL_VERSION}")
    commands = parser.add_subparsers(dest="command", required=True)

    web = commands.add_parser("web", help="capture a quote on a web page")
    _add_round(web)
    _add_claim(web, evidence=True)
    web.add_argument("--url", required=True)
    _add_described(web)

    pdf = commands.add_parser("pdf", help="capture a quote in a PDF")
    _add_round(pdf)
    _add_claim(pdf, evidence=True)
    pdf.add_argument("--url", help="the address of the PDF")
    pdf.add_argument("--file", help="a PDF on this computer (needs --source-url)")
    pdf.add_argument("--source-url", dest="source_url", help="where the --file came from")
    pdf.add_argument("--page", type=int, help="the page (from 1), to search only there")
    _add_described(pdf)

    video = commands.add_parser(
        "video", help="capture the moment a person says a quote in a YouTube video"
    )
    _add_round(video)
    _add_claim(video, evidence=True)
    video.add_argument("--url", required=True, help="the video's YouTube address")
    video.add_argument(
        "--near",
        metavar="MM:SS",
        help="where in the video the quote is, to choose between several matches",
    )
    video.add_argument(
        "--as-context",
        action="store_true",
        dest="as_context",
        help="allow a video for a claim that is not a sound bite claim (context only)",
    )
    video.add_argument(
        "--role",
        help="the speaker's role at the time, for the lower third (for example: CEO, Nvidia)",
    )
    video.add_argument(
        "--venue",
        help="the event or place of the recording, for the lower third "
        "(for example: SIEPR Economic Summit)",
    )
    _add_described(video, video=True)

    report = commands.add_parser(
        "report", help="set a claim's status and summary, and add attempts"
    )
    _add_round(report)
    _add_claim(report)
    report.add_argument("--status", required=True, choices=STATUSES)
    report.add_argument("--summary", required=True, help="one or two plain sentences")
    report.add_argument(
        "--attempt",
        nargs=2,
        action="append",
        default=[],
        metavar=("WHAT", "OUTCOME"),
        help="what was tried and why it was not used (repeat for each attempt)",
    )

    lead = commands.add_parser(
        "lead",
        help="hand a chart to the footage side: a chart, graph or table that shows the claim",
        description=(
            "Records a chart lead in the claim's result: the page or PDF, the words that name "
            "the chart there, and why it reads better than the text. It changes no evidence and "
            "no status. The visuals pass turns each lead into a footage mark."
        ),
    )
    _add_round(lead)
    _add_claim(lead)
    lead.add_argument("--lead", required=True, help="the lead id: l1, l2 or l3")
    lead.add_argument("--url", required=True, help="the page or PDF the chart is on")
    lead.add_argument(
        "--figure",
        required=True,
        help="the words that name the chart on the page, as written there (title or caption)",
    )
    lead.add_argument("--page", type=int, help="for a PDF: the page of the chart (from 1)")
    lead.add_argument(
        "--image-url",
        dest="image_url",
        help="the chart's own picture address, when it is a PNG, JPEG or WebP image",
    )
    lead.add_argument(
        "--words",
        help="the claim's words the chart goes under, copied from the claim (default: all)",
    )
    lead.add_argument(
        "--why", required=True, help="one line: what the chart shows and why it reads better"
    )

    remove = commands.add_parser(
        "remove", help="remove one piece of evidence and its files, or one chart lead"
    )
    _add_round(remove)
    _add_claim(remove)
    target = remove.add_mutually_exclusive_group(required=True)
    target.add_argument("--evidence", help="the evidence id, for example e1")
    target.add_argument("--lead", help="the lead id, for example l1")

    validate = commands.add_parser("validate", help="check every result of the round")
    _add_round(validate)

    draw = commands.add_parser("draw", help="write a debug picture of a capture's rectangles")
    _add_round(draw)
    _add_claim(draw, evidence=True)
    return parser


def _described(args: argparse.Namespace) -> Described:
    return check_described(
        Described(
            relation=args.relation,
            tier=args.tier,
            publisher=args.publisher,
            what_it_says=args.what_it_says,
            title=args.title,
            author=args.author,
            published=args.published,
            archive_url=args.archive_url,
            notes=args.notes,
        )
    )


def _saved(rnd: Round, claim_id: str, evidence_id: str, notes: list[str]) -> None:
    print(f"OK: saved evidence {evidence_id} of claim {claim_id}.")
    for note in notes:
        print(f"  {note}")
    print(
        f"  Next: run `report --claim {claim_id}` to set the claim's status and summary, and "
        "`validate` before you finish."
    )


def _run_web(args: argparse.Namespace) -> int:
    from .web import capture_web

    rnd = Round(Path(args.round))
    described = _described(args)
    captured = capture_web(
        rnd,
        claim_id=args.claim,
        evidence_id=args.evidence,
        url=args.url,
        quote=args.quote,
        described=described,
    )
    rnd.store_evidence(args.claim, captured.entry, captured.files)
    _saved(rnd, args.claim, args.evidence, captured.notes)
    return 0


def _run_pdf(args: argparse.Namespace) -> int:
    from .pdf import capture_pdf

    rnd = Round(Path(args.round))
    described = _described(args)
    captured = capture_pdf(
        rnd,
        claim_id=args.claim,
        evidence_id=args.evidence,
        url=args.url,
        file=args.file,
        source_url=args.source_url,
        quote=args.quote,
        page=args.page,
        described=described,
    )
    rnd.store_evidence(args.claim, captured.entry, captured.files)
    _saved(rnd, args.claim, args.evidence, captured.notes)
    return 0


def _run_video(args: argparse.Namespace) -> int:
    from .video import capture_video

    rnd = Round(Path(args.round))
    described = _described(args)
    captured = capture_video(
        rnd,
        claim_id=args.claim,
        evidence_id=args.evidence,
        url=args.url,
        quote=args.quote,
        near=args.near,
        as_context=args.as_context,
        role=args.role,
        venue=args.venue,
        described=described,
    )
    rnd.store_evidence(args.claim, captured.entry, captured.files)
    _saved(rnd, args.claim, args.evidence, captured.notes)
    return 0


def _run_report(args: argparse.Namespace) -> int:
    rnd = Round(Path(args.round))
    rnd.claim(args.claim)
    result = rnd.report(
        args.claim,
        status=args.status,
        summary=args.summary,
        attempts=[(what, outcome) for what, outcome in args.attempt],
    )
    print(
        f"OK: claim {args.claim} is {result['status']} with {len(result['evidence'])} piece(s) "
        f"of evidence and {len(result['attempts'])} attempt(s)."
    )
    return 0


def _run_lead(args: argparse.Namespace) -> int:
    rnd = Round(Path(args.round))
    result = rnd.store_lead(
        args.claim,
        Lead(
            lead_id=args.lead,
            url=args.url,
            figure=args.figure,
            why=args.why,
            page=args.page,
            image_url=args.image_url,
            words=args.words,
        ),
    )
    print(f"OK: saved lead {args.lead} of claim {args.claim} ({len(result['leads'])} lead(s)).")
    print("  The claim's evidence and status are unchanged. Report the claim as usual.")
    return 0


def _run_remove(args: argparse.Namespace) -> int:
    rnd = Round(Path(args.round))
    if args.lead is not None:
        rnd.remove_lead(args.claim, args.lead)
        print(f"OK: removed lead {args.lead} of claim {args.claim}.")
        return 0
    result = rnd.remove_evidence(args.claim, args.evidence)
    print(f"OK: removed {args.evidence} of claim {args.claim}.")
    if result["status"] is None:
        print("  The claim's status is now unset: run `report` again.")
    return 0


def _run_validate(args: argparse.Namespace) -> int:
    from .validate import validate_round

    rnd = Round(Path(args.round))
    report = validate_round(rnd)
    print(f"Round {rnd.round_id}: {len(rnd.claim_ids)} claim(s)")
    width = max((len(row[0]) for row in report.rows), default=2)
    for claim_id, status, sources in report.rows:
        print(f"  {claim_id.ljust(width)}  {status.ljust(12)}  {sources}")
    for text in report.warnings:
        print(f"WARNING: {text}")
    for text in report.problems:
        print(f"PROBLEM: {text}")
    if report.ok:
        print("Checks passed: shape, files, quotes and rectangles.")
        return 0
    print(f"{len(report.problems)} problem(s) found. Fix them and run validate again.")
    return 1


def _run_draw(args: argparse.Namespace) -> int:
    from .draw import draw_debug

    rnd = Round(Path(args.round))
    for path in draw_debug(rnd, args.claim, args.evidence):
        print(path)
    return 0


_COMMANDS = {
    "web": _run_web,
    "pdf": _run_pdf,
    "video": _run_video,
    "report": _run_report,
    "lead": _run_lead,
    "remove": _run_remove,
    "validate": _run_validate,
    "draw": _run_draw,
}


def main(argv: Sequence[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return _COMMANDS[args.command](args)
    except Refused as error:
        print(f"REFUSED: {error}", file=sys.stderr)
        return 1
    except OSError as error:
        print(f"REFUSED: a file could not be read or written: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
