# UI screenshot set

`shoot.py` captures the app's pages (Appendix B of `UI_UX_revamp_implementation_phases.md`) at
1440 × 900 and 1100 × 800, in light and dark, and writes `metrics.json` next to the pictures.
Every UI/UX phase takes a "before" and an "after" set of the pages it touches (§4.19).

It **only navigates and reads**. It never clicks, types or submits, and every request that is not
a GET is aborted in the browser, so nothing can change on the server.

## Run it

The app must be running (`docker compose up -d`, app at http://127.0.0.1:5480). Use the Python
of `tools/evidence-capture/.venv`, where Playwright and Chromium are installed:

```sh
tools/evidence-capture/.venv/bin/python tools/ui-screens/shoot.py --label after-UX-003
```

That takes the full set: about 125 pages × 2 themes × 2 sizes, in 10 to 20 minutes. The four
variants run side by side.

Pictures go to `tools/ui-screens/out/<date>-<label>/<theme>-<size>/<page>.png`. The `out/` folder
is git-ignored.

## Options

| Option | Use |
|---|---|
| `--label NAME` | name of the set, in the folder name (default `set`) |
| `--out DIR` | write somewhere else, for example a scratch folder |
| `--only PATTERNS` | comma-separated page-name patterns: `projects,p98_music*,lab_*` |
| `--schemes light,dark` | one theme or both (default both) |
| `--sizes wide,narrow` | 1440 × 900, 1100 × 800, or both (default both) |
| `--projects 94,98` | the projects whose pages and steps are captured (default 94 and 98) |
| `--full` | capture the whole page height instead of the window |
| `--contrast` | also list text below 3:1 contrast with its background, per page |
| `--wait MS` | wait after the page settles (default 1200 ms) |
| `--base URL` | another address, for example a Vite dev server |
| `--list` | print the page names and addresses, and stop |

## The page list

- Projects, Activity, Settings, `/dev/ui`, a not-found page, and every Lab tab.
- For each project: the board, the project settings, the classic view, the eight project items
  (story text, cast, characters, environments, run, thumbnail, YouTube, out of date) and every
  pipeline step. The steps are read from the project's board (`GET /api/projects/{id}/pipeline-board`), so a new step is
  captured without editing the script.
- Review screens are listed in `REVIEW_KINDS` (shoot.py): `p<id>_review_<kind>` at `/projects/<id>/review/<kind>`. Add a kind when its adapter exists (graphics since UX-017).

Page names are `projects`, `lab_image`, `p98_graphics`, `p94_board` and so on.

## metrics.json

For each page and each variant (`light-wide`, `dark-narrow`, ...):

- `height`: the page's scroll height in pixels;
- `buttons`, `alerts`, `badges`, `media` (img, video, audio) and `characters` (visible text):
  counts, to compare density before and after a phase;
- `title` and `scheme` (the colour scheme the page drew in);
- `errors`: console errors on the page;
- `low_contrast` (with `--contrast`): text whose contrast with the background behind it is
  below 3:1.

The theme follows the browser's colour scheme because nothing is stored in the fresh browser
profile, so `dark-*` pictures show the dark theme.
