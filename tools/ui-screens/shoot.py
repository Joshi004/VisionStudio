"""The UI screenshot set (UI/UX revamp §4.19).

Captures the pages of Appendix B (every main page, and every step of the chosen projects) at
1440 x 900 and 1100 x 800, in light and dark, and writes a metrics.json with the page height and
the counts of buttons, alerts, badges, media and characters on each page.

It only navigates and reads. Every request that is not a GET is aborted in the browser, so a
stray click or a page that writes on load can never change anything.

Run it with the Python of tools/evidence-capture/.venv (Playwright and Chromium are installed
there). See README.md.
"""

from __future__ import annotations

import argparse
import asyncio
import datetime as dt
import fnmatch
import json
import sys
import time
import urllib.request
from pathlib import Path

from playwright.async_api import Browser, Page, Route, async_playwright

HERE = Path(__file__).resolve().parent
DEFAULT_BASE = "http://127.0.0.1:5480"
DEFAULT_PROJECTS = (94, 98)
SIZES = {"wide": (1440, 900), "narrow": (1100, 800)}
SCHEMES = ("light", "dark")

LAB_TABS = (
    "characters",
    "environments",
    "voices",
    "image",
    "video",
    "voice",
    "music",
    "sounds",
    "graphics",
    "text",
)

# The review screens (ui/review, UX-017 on): /projects/:id/review/:kind. A kind is added here when
# its adapter exists (evidence and footage UX-018, clips UX-019, music and sounds UX-022).
REVIEW_KINDS = ("graphics", "evidence", "footage", "clips", "music", "sounds")

# The project items that are not pipeline steps (boardSteps.ts WORKSPACE_ITEMS).
WORKSPACE_ITEMS = (
    "story_text",
    "cast",
    "characters",
    "environments",
    "run",
    "thumbnail",
    "youtube",
    "out_of_date",
)

# What metrics.json counts. Only visible elements are counted.
METRICS_JS = """
() => {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    const s = getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none';
  };
  const count = (selector) => Array.from(document.querySelectorAll(selector)).filter(visible).length;
  const main = document.querySelector('main') || document.body;
  const scroller = document.scrollingElement || document.documentElement;
  return {
    height: Math.max(scroller.scrollHeight, main.scrollHeight),
    buttons: count('button, [role="button"], a.mantine-Button-root'),
    alerts: count('[role="alert"], .mantine-Alert-root'),
    badges: count('.mantine-Badge-root'),
    media: count('img, video, audio'),
    characters: (document.body.innerText || '').replace(/\\s+/g, ' ').trim().length,
    title: document.title,
    scheme: document.documentElement.getAttribute('data-mantine-color-scheme'),
  };
}
"""


# Text whose colour is too close to the background behind it (WCAG contrast below 3:1), for
# finding unreadable text in dark mode. The background is the first opaque one up the tree.
CONTRAST_JS = """
() => {
  const parse = (c) => {
    const m = c.match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const background = (el) => {
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
      const s = getComputedStyle(node);
      if (s.backgroundImage && s.backgroundImage !== 'none') return null;
      const c = parse(s.backgroundColor);
      if (c && c.a >= 0.9) return c;
    }
    return parse(getComputedStyle(document.body).backgroundColor);
  };
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent.trim();
    const el = walker.currentNode.parentElement;
    if (!text || !el || seen.has(el)) continue;
    seen.add(el);
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || Number(s.opacity) < 0.5) continue;
    if (el.closest('video, [aria-hidden="true"], [disabled], [data-disabled]')) continue;
    const fg = parse(s.color); const bg = background(el);
    if (!fg || !bg) continue;
    const a = lum(fg), b = lum(bg);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < 3) out.push({ text: text.slice(0, 60), ratio: Math.round(ratio * 100) / 100, color: s.color, background: `rgb(${bg.r}, ${bg.g}, ${bg.b})` });
  }
  return out.slice(0, 40);
}
"""


def fetch_json(url: str):
    with urllib.request.urlopen(url, timeout=30) as response:  # noqa: S310 (local app only)
        return json.loads(response.read().decode())


def page_list(base: str, projects: list[int]) -> list[tuple[str, str]]:
    """The fixed page list of Appendix B, as (name, path)."""
    pages: list[tuple[str, str]] = [
        ("projects", "/projects"),
        ("activity", "/activity"),
        ("settings", "/settings"),
        ("system", "/system"),
        ("dev_ui", "/dev/ui"),
        ("not_found", "/nowhere"),
    ]
    pages += [(f"lab_{tab}", f"/lab/{tab}") for tab in LAB_TABS]
    for project_id in projects:
        prefix = f"p{project_id}"
        pages.append((f"{prefix}_board", f"/projects/{project_id}"))
        pages.append((f"{prefix}_settings", f"/projects/{project_id}/settings"))
        pages.append((f"{prefix}_classic", f"/projects/{project_id}/classic"))
        for key in WORKSPACE_ITEMS:
            pages.append((f"{prefix}_{key}", f"/projects/{project_id}/pipeline/{key}"))
        # The steps are read from the board (a GET), so a new step is captured without an edit here.
        board = fetch_json(f"{base}/api/projects/{project_id}/pipeline-board")
        for step in board.get("steps", []):
            key = step["key"]
            pages.append((f"{prefix}_{key}", f"/projects/{project_id}/pipeline/{key}"))
        for kind in REVIEW_KINDS:
            pages.append((f"{prefix}_review_{kind}", f"/projects/{project_id}/review/{kind}"))
    return pages


async def block_writes(route: Route) -> None:
    if route.request.method in ("GET", "HEAD", "OPTIONS"):
        await route.continue_()
    else:
        await route.abort()


async def settle(page: Page, wait_ms: int) -> None:
    try:
        await page.wait_for_load_state("networkidle", timeout=15000)
    except Exception:  # noqa: BLE001 (a page that keeps polling is still captured)
        pass
    await page.wait_for_timeout(wait_ms)


async def shoot_variant(
    browser: Browser,
    base: str,
    pages: list[tuple[str, str]],
    scheme: str,
    size_name: str,
    out_dir: Path,
    full_page: bool,
    wait_ms: int,
    metrics: dict,
    contrast: bool = False,
) -> None:
    width, height = SIZES[size_name]
    variant = f"{scheme}-{size_name}"
    folder = out_dir / variant
    folder.mkdir(parents=True, exist_ok=True)
    context = await browser.new_context(
        viewport={"width": width, "height": height},
        color_scheme=scheme,  # the app follows the system scheme when no choice is stored
        device_scale_factor=1,
    )
    await context.route("**/*", block_writes)
    page = await context.new_page()
    errors: list[str] = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    for name, path in pages:
        errors.clear()
        started = time.monotonic()
        try:
            await page.goto(base + path, wait_until="domcontentloaded", timeout=60000)
            await settle(page, wait_ms)
            await page.screenshot(path=str(folder / f"{name}.png"), full_page=full_page)
            values = await page.evaluate(METRICS_JS)
            if contrast:
                values["low_contrast"] = await page.evaluate(CONTRAST_JS)
        except Exception as exc:  # noqa: BLE001 (record the failure and go on)
            values = {"failed": str(exc)[:300]}
        values["errors"] = [e[:300] for e in errors]
        values["seconds"] = round(time.monotonic() - started, 1)
        metrics.setdefault(name, {"path": path})[variant] = values
        low = f"  low_contrast={len(values['low_contrast'])}" if "low_contrast" in values else ""
        print(f"{variant:12} {name:40} {values.get('height', '-')!s:>6}  errors={len(errors)}{low}", flush=True)
    await context.close()


async def main_async(args: argparse.Namespace) -> int:
    base = args.base.rstrip("/")
    projects = [int(p) for p in args.projects.split(",") if p.strip()]
    pages = page_list(base, projects)
    if args.only:
        patterns = [p.strip() for p in args.only.split(",") if p.strip()]
        pages = [pg for pg in pages if any(fnmatch.fnmatch(pg[0], pat) for pat in patterns)]
    schemes = [s for s in args.schemes.split(",") if s in SCHEMES]
    sizes = [s for s in args.sizes.split(",") if s in SIZES]
    if not pages or not schemes or not sizes:
        print("Nothing to capture: check --only, --schemes and --sizes.", file=sys.stderr)
        return 2

    if args.out:
        out_dir = Path(args.out).expanduser().resolve()
    else:
        stamp = dt.date.today().isoformat()
        out_dir = HERE / "out" / f"{stamp}-{args.label}"
    out_dir.mkdir(parents=True, exist_ok=True)
    print(f"{len(pages)} pages x {len(schemes)} schemes x {len(sizes)} sizes -> {out_dir}", flush=True)

    metrics: dict = {}
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch()
        jobs = [
            shoot_variant(browser, base, pages, scheme, size, out_dir, args.full, args.wait, metrics, args.contrast)
            for scheme in schemes
            for size in sizes
        ]
        # One browser context per variant, run side by side.
        await asyncio.gather(*jobs)
        await browser.close()

    summary = {
        "taken": dt.datetime.now().isoformat(timespec="seconds"),
        "base": base,
        "projects": projects,
        "label": args.label,
        "full_page": args.full,
        "pages": metrics,
    }
    (out_dir / "metrics.json").write_text(json.dumps(summary, indent=1))
    failed = [n for n, v in metrics.items() for k, m in v.items() if isinstance(m, dict) and "failed" in m]
    with_errors = sorted({n for n, v in metrics.items() for k, m in v.items() if isinstance(m, dict) and m.get("errors")})
    print(f"Done: {out_dir}")
    if failed:
        print(f"Failed pages: {sorted(set(failed))}")
    if with_errors:
        print(f"Pages with console errors: {with_errors}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Read-only UI screenshot set (light and dark, two sizes).")
    parser.add_argument("--label", default="set", help="name of the set, used in the output folder name")
    parser.add_argument("--out", help="output folder (default: tools/ui-screens/out/<date>-<label>/)")
    parser.add_argument("--base", default=DEFAULT_BASE, help=f"app address (default {DEFAULT_BASE})")
    parser.add_argument(
        "--projects",
        default=",".join(str(p) for p in DEFAULT_PROJECTS),
        help="project ids whose pages and steps are captured (default 94,98)",
    )
    parser.add_argument("--only", help="comma-separated page-name patterns, e.g. 'projects,p98_music*,lab_*'")
    parser.add_argument("--schemes", default="light,dark", help="light, dark or both (default both)")
    parser.add_argument("--sizes", default="wide,narrow", help="wide (1440x900), narrow (1100x800) or both")
    parser.add_argument("--full", action="store_true", help="capture the full page height, not only the window")
    parser.add_argument("--wait", type=int, default=1200, help="ms to wait after the page settles (default 1200)")
    parser.add_argument(
        "--contrast",
        action="store_true",
        help="also list text below 3:1 contrast with its background (low_contrast in metrics.json)",
    )
    parser.add_argument("--list", action="store_true", help="print the page list and stop")
    args = parser.parse_args()
    if args.list:
        base = args.base.rstrip("/")
        for name, path in page_list(base, [int(p) for p in args.projects.split(",") if p.strip()]):
            print(f"{name:40} {path}")
        return 0
    return asyncio.run(main_async(args))


if __name__ == "__main__":
    sys.exit(main())
