# Demo lab

A separate service in this repository: it runs the same task through several models, checks every answer by code, shows the proof for every answer, and works out what one correct result costs with each model. The plan is in `../Demo_lab_mvp_implementation_phases.md`; the long view in `../Demo_lab_roadmap.md`.

It has its own backend, frontend, database and containers. It never imports Vision AI STD's code, and Vision AI STD never imports its code. The two meet only in three places: the repository's `.env`, the data folder on the Mac (the lab has its own subfolder), and the **Demo** link in Vision's sidebar. Results reach Vision's agents only through the video pack folder.

| | Address |
|---|---|
| The lab's screens | http://localhost:5490 (`DEMO_LAB_PORT`) |
| Its API | http://localhost:5490/api/ (docs at `/api/docs`) |
| Its data folder, read-only | http://localhost:5490/files/ |

## First start

1. Create the data folder and its marker file once:

   ```
   mkdir -p ~/VisionAIStdData/demo-lab
   touch ~/VisionAIStdData/demo-lab/.demo-lab-files
   ```

2. Add two lines to the repository's `.env` (an absolute path, not `~`):

   ```
   DEMO_LAB_PORT=5490
   DEMO_LAB_DATA_DIR=/Users/<you>/VisionAIStdData/demo-lab
   ```

   The root `docker-compose.yml` includes `demo-lab/compose.yml`, so without `DEMO_LAB_DATA_DIR` **every** `docker compose` command in the repository stops with "Set DEMO_LAB_DATA_DIR in .env".

3. From the repository root: `docker compose up --build -d`. Both apps start.

## Starting and stopping only the lab

From the repository root:

```
docker compose up -d --build demo-backend demo-frontend
docker compose stop demo-frontend demo-backend
```

Stopping the lab leaves Vision AI STD running. **Never run `docker compose down -v`:** it deletes Vision AI STD's database volume, and the lab's (`demo_lab_db`).

## Where things are

- **The database:** SQLite in the Docker volume `demo_lab_db`, mounted at `/db` (`DEMO_LAB_DB=/db/demo_lab.db`). Its tables are in `DATABASE.md`. Migrations run on every start (`alembic upgrade head`).
- **The data folder:** `~/VisionAIStdData/demo-lab/` on the Mac, `/data` in the backend, `/files/` in the browser (read-only):

  ```
  .demo-lab-files                       marker: the folder is really there
  datasets/cuad_v1/                     CUAD as downloaded, plus SOURCE.md        (CL-002)
  suites/<suite>/cases/<case>/          contract.txt, contract.pdf                (CL-002)
  runs/<run id>/reasoning/<attempt>.txt                                           (CL-004)
  packs/<run id>/                       the video pack                            (CL-008)
  tmp/pages/<suite>/<case>/             page images, rendered once                (CL-003)
  ```

  Without the marker file the lab still starts, but its health check says the folder is missing, the screens show how to fix it, and no file is written. Under the same parent as Vision's files, so Vision's agents can read the packs.
- **Keys:** only the ones the lab needs are passed to its backend, by name, in `compose.yml` (today `BITDEEP_API_KEY`). Each key goes only to its own provider's host (`backend/app/core/outbound.py`, `PROVIDERS`), and is never stored, logged or returned.

## Building the CUAD test set

The `legal_contracts` family's importer builds the draft suite `contracts_cuad_v1`: 100 contracts with expected answers, 10 of them in the quick tier. Start it, then poll the task it returns:

```
curl -X POST http://localhost:5490/api/families/legal_contracts/import/cuad_v1
curl http://localhost:5490/api/tasks/<id>
```

It takes about a minute and a quarter. It downloads `CUAD_v1.zip` (106 MB, Zenodo record 4595826) into `datasets/cuad_v1/`, checks its md5, unpacks it there with guards (no paths outside the folder, size limits), and writes `SOURCE.md`: where the files came from, the licence, and every contract left out, with the reason. It then copies each chosen contract's `contract.txt` and `contract.pdf` into `suites/contracts_cuad_v1/cases/<case>/`.

**Running it again** reuses the zip and the unpacked files, and changes nothing unless the code changed: the task says "already up to date; nothing changed". While the suite is a draft, a rebuild updates it in place and keeps every case's id. Once it is frozen (CL-003), any difference makes the import fail.

The import also applies the owner's label fixes; see below.

**If the download fails** (the lab never follows a redirect, and checks the size and md5), the task's error gives one command to run on the Mac. It places the file where the importer looks, for example:

```
mkdir -p '<data folder>/datasets/cuad_v1' && curl -fL -o '<data folder>/datasets/cuad_v1/CUAD_v1.zip' 'https://zenodo.org/records/4595826/files/CUAD_v1.zip?download=1'
```

Start the import again: it finds the file, checks its md5, and goes on. A file there with the wrong md5 is never deleted by the lab: the error says to remove it.

**Derived deadlines** are only kept after the builder has read the contract's renewal and notice clauses. The decisions are in `backend/app/families/legal_contracts/data/deadline_review.json`, keyed by CUAD file name. A candidate with no entry is unlabelled, and the import's report lists it under `deadline_reviews.not_reviewed`.

## Checking and approving the test set (CL-003)

**Test sets** (http://localhost:5490/suites) shows each suite, with **Import CUAD** (or **Import again** while it is a draft). Open the suite to see:
- how many answers per field are stated, not stated, derived or unlabelled;
- the prompt, word for word;
- the 100 cases, which can be filtered by length, field and status, or narrowed to the quick 10.

**Opening a case** shows its PDF on the left and its expected answers on the right. Click an answer to box its CUAD clause on the PDF page (green). Click one passage to find only that one. Each answer also shows where it comes from: the CUAD column and its raw value, and for the deadline, the steps of its calculation and the review note. The selected answer is part of the address (`?item=…&passage=…`), so a reload or a shared link shows the same thing.

When a passage is not in the PDF's text layer, the viewer switches to **Text**: `contract.txt` with the passage marked, and a note saying so. The PDF/Text switch is always there. On the 100 CUAD cases, every answer with clause text is found in the PDF; only two passages of `cuad-007` fall back to the text.

**Page images** are rendered by the backend at 800, 1200 or 1600 pixels wide and kept in `tmp/pages/`. They can be deleted at any time.

**A wrong CUAD label, before freezing:** a draft is rebuilt from CUAD at every import, so a fix is written into `backend/app/families/legal_contracts/data/label_overrides.json`, never into the database. Key it by CUAD file name (the case page shows it), then by field, with the owner's reason and the date:

```json
"Buffalo Wild Wings_…pdf": {
  "parties": {"status": "unlabelled", "reason": "The form leaves the franchisee blank.", "fixed_on": "2026-12-18"}
}
```

`status` is `stated` or `derived` (each with `value`; derived also needs `calculation`), `not_stated`, or `unlabelled`. A fix to `expiration_date`, `renewal_term` or `notice_period` needs a `notice_deadline` fix too. Then rebuild the backend (`docker compose up -d --build demo-backend`) and press **Import again**. The cases stay the same, the fixed answer shows a **Fixed** badge with the reason, and the import's report lists `label_fixes`. A broken file fails the import with a sentence saying which entry is wrong.

**Approve and freeze** (on the suite) asks once more, then freezes the suite for good. It is refused while an import runs, and a second time. From then on an identical import says "nothing changed", and any difference fails. A label fix after the freeze goes through the API and makes a new version (see "Judging and results").

## Prices and runs (CL-004)

**On the screens** (http://localhost:5490):

1. **Prices:** compare each row with its **Price page**, then press **Confirm**. **New price** adds a dated row when Bitdeer changes one. **Edit** shows only while no run uses the price.
2. **Runs → New run:** pick the models, the quick 10 or all 100 contracts, the repeats and the budget cap. The estimate updates by itself, and anything that stops the run is listed. **Start** shows the estimated cost and spends real money.
3. **The run's page** shows the calls and the spend while it runs. **Stop** lets the calls in flight finish. **Resume** carries on, with a higher cap if needed. **Send failed calls again** appears when some failed.

The rest of this section is the same through the API (`/api/docs`).

**Prices** (`GET /api/prices`) are dated, per 1M tokens, with their source address and the date it was read. The lab starts with Bitdeer's public prices (`backend/app/engine/price_list.py`, read 2026-12-18 from https://www.bitdeer.ai/en/pricing/ai-models; GLM-5.4 on 2026-12-24; new rows for DeepSeek 1214 and GLM-5.4 on 2026-12-27). That page fills its table from `POST https://www.bitdeer.ai/api/model/v1/ListPublicModelPricings`, which gives US cents. Missing rows are added at every start, and an edit is never overwritten. Every price starts **unconfirmed**; the owner confirms it (`POST /api/prices/{id}/confirm`). A price a run uses never changes (409). When Bitdeer changes a price, add a new row with a later `valid_from` (`POST /api/prices`).

**A run** is targets × cases × repeats:

```
POST /api/runs/estimate   {"suite_id": 1, "targets": [{"model": "zai-org/GLM-5.3"}], "cases": "quick", "repeats": 3, "cap_usd": 50}
POST /api/runs            the same body: creates the run and starts it
GET  /api/runs/{id}       progress: counts, spend against the cap, errors, the stop reason
POST /api/runs/{id}/stop  no new calls; calls in flight finish
POST /api/runs/{id}/resume {"cap_usd": 60, "retry_failed": true}   (both optional)
GET  /api/runs/{id}/attempts?status=failed
```

- **What `cases` takes:** `"quick"` (10), `"all"` (100), or a list of case ids.
- **A target** may say `"settings": {"json_object": false}` for a model that refuses `response_format`.
- **A run is refused** when the test set is not frozen, a model's price is not confirmed (`"allow_unconfirmed_prices": true` allows that, for checks only), or the estimate is over the cap.
- **The estimate** counts characters ÷ 4 for the prompt, and 6,000 completion tokens per call. Once 5 calls of a model on the suite have finished, it uses their mean instead.
- **The worker** runs at most 4 calls per model and 8 in all (`DEMO_LAB_TARGET_CALLS`, `DEMO_LAB_MAX_CALLS`). A call may take 10 minutes in all and 2 minutes of silence (`DEMO_LAB_CALL_TIMEOUT_S`, `DEMO_LAB_IDLE_TIMEOUT_S`). Before each call it checks the spend so far, plus the estimates of the calls in flight and this one, against the cap. Since actual costs can exceed their estimates, the spend can pass the cap by at most the calls in flight.
- **Retries:** a 429, a 5xx or a cut-off stream is retried up to 3 times. A refused request (400, 404) is not. A refused or missing key stops the run (`auth`) after one try, so every attempt does not fail one by one.
- **A restart** (or `docker compose up --build`) during a run marks the calls in flight **interrupted** and stops the run (`restart`). Nothing more is spent until **Resume**, which sends them again.
- **What each attempt keeps:** the answer, `usage`, timings and the cost with its calculation. It also keeps every try in `tries`: a retry, a cut-off stream or an interruption, and whether it may have been billed. The reasoning goes to `runs/<run id>/reasoning/<attempt id>.txt`.

## Judging and results (CL-005)

**On the screens** (http://localhost:5490):

- **Results** (on the run's page): click any number to see how it was worked out. Under each field's share, a link such as "3 wrong" lists those attempts.
- **Attempts:** filter by model, contract, field and result, then open one.
- **The proof view:** click a field to see its clause on the PDF page. Green is the clause CUAD marks, blue is the model's quote. Each field says why it is right or wrong. Below are the cost, the time, the raw answer and the reasoning.
- **Compare every model** puts all the answers for one contract side by side.
- **Re-check**, **Re-price** and **Download CSV** are at the top of the run's page. **Self-test** is on the test set's page.

Filters, tabs and the open field are in the address, so a link or a reload shows the same thing. The rest of this section is the same through the API (`/api/docs`).

**The judge** is code, not a model. Each answer is judged as soon as it is `done`. Each of the 10 items gets `right`, `wrong`, `made_up` (a value where the contract states none), `missed` (no value where it states one) or `skipped` (unlabelled), with a sentence saying why. The rules are in the phases doc §4.4 and §4.7. In short:
- **Values must be in the asked form:** a date as `YYYY-MM-DD`, `true`/`false`, `{"months": 12}`. Any other form is not right, and is counted as a format problem.
- **Parties:** every expected party must be named. Names match on whole words ("Netgear" matches "NETGEAR, Inc."; "Co" never matches "Cooper"), and extra names are allowed.
- **Laws:** "State of New York", "New York" and "NY" are the same. A trailing country ("Ontario, Canada") is dropped.
- **Notice periods:** the same if the amount and unit match, the days match (a month is 30 days, a year 365) or the months match (a year is 12).
- **Quotes:** each item's quote is looked up in the contract, but this never changes the result.
- **Not JSON:** an answer that is not a JSON object is a parse failure, and every item is wrong.

```
POST /api/suites/{id}/selftest            proves the judge on the suite (below)
POST /api/runs/{id}/recheck               judges every done answer again (a task: GET /api/tasks/{id})
POST /api/runs/{id}/reprice               {"prices_on": "2026-12-20"}: costs again from the saved tokens
PUT  /api/cases/{id}/expected/{item}      {"status": "unlabelled", "reason": "…"}: a label fix
GET  /api/runs/{id}/results?a=0&b=1       every measure, with its formula, inputs and shown line
GET  /api/runs/{id}/cases/{case_id}       one case: the expected answers against each target's repeats
GET  /api/runs/{id}/attempts.csv          one row per attempt, three columns per item
GET  /api/attempts/{id}                   the proof view: the answer, verdicts, cost, and where each passage and quote is in the PDF
GET  /api/runs/{id}/attempts?passed=false&result=made_up&item=renewal_term&case_id=19
```

- **The self-test** runs the judge on the suite's own answers. The true answers must score 100%. Ten kinds of broken answer must each be caught, with the other items still right: a date moved by a day, yes swapped for no, another law, the renewal doubled, the notice changed, a party removed, a value made up, a value removed, a date in the wrong form, and invalid JSON. It takes about 0.1 s and saves nothing.
- **Re-check** is needed after the judge changes or a label is fixed. The results say how many answers are behind. It is allowed while a run is running.
- **Re-price** changes only costs, each target's `price_id` and the run's spend, never tokens or verdicts. It is refused while a run is running, and for a missing or unconfirmed price (`"allow_unconfirmed_prices": true` allows that).
- **A label fix** (frozen suites only; the MVP allows `unlabelled` only):
  - the item stops being scored, and the case shows **Owner fix** with the reason;
  - fixing `renewal_term`, or an input of a derived notice deadline, unlabels the deadline too;
  - the suite moves to the next version (`1` → `1.1`) when a run already used the current one;
  - then Re-check the runs. Also add the same fix to `label_overrides.json`, so a rebuild from scratch gives the same labels.
- **The results** are worked out on every read; nothing is cached (1,500 answers take well under a second):
  - quality comes from judged `done` answers only: fully right rate (with its Wilson 95% range), items right, made-up rate, and consistency across repeats;
  - tokens; money: mean, median and 90th-percentile cost, the total, and cost per fully right answer, with possibly billed tries beside it, not in it; time;
  - the bill and the human fixes at 1,000 and 100,000 cases;
  - breakdowns by length, by level and by item;
  - a side by side of two targets (DeepSeek 1017 against 1214 by default).

## How the pack reaches a video

The lab writes `packs/<run id>/` (findings, the chosen story, results, examples). Vision AI STD's agents read it like an evidence round: the owner or the visuals agent turns findings into claims, and the evidence agent captures each example clause from its public PDF. No Vision AI STD code is involved (CL-008).

## Checks

```
cd demo-lab/backend && uv run ruff check . && uv run ruff format --check . && uv run pytest
cd demo-lab/frontend && npm run lint && npm run typecheck
```

After a change to the API, with the lab running: `cd demo-lab/frontend && npm run gen:api` (writes `src/api/schema.d.ts`).

## Code copied from Vision AI STD

Some files copy Vision AI STD's solutions; each names its source in its first lines (`app/core/outbound.py`, `urls.py`, `security.py`, `logging.py`, `app/db/types.py`, `base.py`, the Alembic `env.py`, and `app/providers/bitdeer.py` from Vision's `app/providers/llm.py`). A fix to one is checked against the other.

## Credit

Contracts: CUAD, The Atticus Project, CC BY 4.0.
