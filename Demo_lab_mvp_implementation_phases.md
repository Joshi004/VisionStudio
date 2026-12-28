# Demo Lab MVP: Implementation Phases

**In one line:** the **Demo lab** is a separate service in this repository, with its own backend, frontend, database and containers. It runs the same contract-reading job through several models, checks every answer by code, **shows the proof for every answer**, and works out what one correctly read contract costs with each model. The first results feed the next video.

- **History:**
  - 2026-12-16: written as a standalone command-line tool.
  - 2026-12-17: moved into the app, with screens for the proof and the calculations.
  - 2026-12-17, later the same day: made **a separate service in the same repository**, so it can grow to other industries and model types without touching Vision AI STD. All three changes were asked for by the owner.
- **The overall plan** and every later phase are in `Demo_lab_roadmap.md`.
- **The CUAD facts** in §2.6 were read from the dataset on 2026-12-16.
- **Git** stays read-only for whoever builds this. The owner commits.

---

## How to use this document

1. Take the first phase in §6 whose status is **Not Started** and whose dependencies are **Completed**.
2. Plan it. Read the phase, §3 Decisions, §4 Design and the **Completion notes** of the phases it depends on. Settle every **Planning decides** item in the plan.
3. Build it. Check every item under **Done when**, tick the checklist as you go, and write the **Completion notes**. They must give:
   - the real names of tables, columns, endpoints, modules and components;
   - every "Planning decides" item and how it was settled;
   - anything done differently from Scope.
4. Update the phase's **Status** line, its row in §5, and add a line to Appendix A.

A phase marked **Owner** is run by the owner. The builder prepares the exact steps and explains each one.

| Status | Meaning |
|---|---|
| Not Started | No work yet. |
| In Progress | A plan exists and building has started. |
| Blocked | It cannot go on. The Status line says why and what it waits for. |
| Completed | Checklist ticked, every "Done when" item checked, Completion notes written. |
| Deferred | Postponed by the owner. |

If a check fails and the fix is outside the phase, mark it **Blocked**. Do not quietly widen the scope. If a phase changes a format in §4, update §4 too.

---

## Contents

1. [Goal](#1-goal)
2. [What exists today](#2-what-exists-today)
3. [Decisions](#3-decisions)
4. [Design](#4-design)
5. [Phase overview](#5-phase-overview)
6. [Phases](#6-phases)
7. [Open questions and risks](#7-open-questions-and-risks)
- [Appendix A: Progress log](#appendix-a-progress-log)

---

## 1. Goal

For the next video, answer: **"What does one correctly read contract cost with each model?"** The first comparison is DeepSeek V4.1 Flash 1017 against 1214. The DeepSeek 1214 short ends with "Ask what a finished task costs", and this is the follow-up that answers it.

The service is built to grow beyond this first task. Legal contracts are the first **task family**. Medical records, other industries and other kinds of model (image, audio, later video) are added as new families **without changing the database** (§4.3).

### 1.1 How it sits next to Vision AI STD

```
vision-ai-std/  (one repository, one git history, one push)
├── backend/  frontend/  motion/     Vision AI STD: makes the videos           → http://localhost:5480
└── demo-lab/
    ├── backend/                     Demo lab API, worker, its own database
    └── frontend/                    Demo lab screens                           → http://localhost:5490
```

**What the two share:**
- the repository;
- the `.env` file, so the Bitdeer key lives in one place;
- the data folder on the Mac, where the lab has its own subfolder;
- a **Demo** link in Vision's sidebar that opens the lab.

**What they never share:** code imports, database tables or migrations.

**How they talk:** only through the **video pack** folder. The lab writes its results there, and Vision's agents read them, the same way evidence rounds work today.

### 1.2 The flow, as the owner sees it

The owner opens the lab from **Demo** in Vision's sidebar.

| # | Screen | What the owner does and sees |
|---|---|---|
| 1 | **Test sets** | Presses **Import CUAD** once. Sees the 100 contracts: each one's PDF, its expected answers, where each answer comes from, and the step-by-step calculation of the deadline. Reads the prompt. Presses **Approve and freeze**. |
| 2 | **Prices** | Sees each model's price per million tokens, with its source link and date. Confirms them. |
| 3 | **Runs → New run** | Picks the models, the quick or full set, the repeats and a budget cap. Sees the estimated cost **before** starting. Presses **Start**. |
| 4 | **Run page, progress** | Sees calls done, money spent against the cap, and errors. Can **Stop** and **Resume**. |
| 5 | **Run page, results** | One row per model: accuracy, fully correct contracts, cost per attempt, **cost per correct contract**, tokens, time. **Every number opens its calculation.** |
| 6 | **Proof view** (one attempt) | The question, the PDF page with the clause highlighted, the model's answer field by field, **right or wrong and why**, the cost calculation, the raw answer and the model's reasoning. |
| 7 | **Compare view** (one contract) | The same contract, all models side by side. |
| 8 | **Video pack** | Story angles to pick from, then the pack written to the folder Vision's agents read. |

An agent can do every step through the lab's API (§4.14).

**The owner's time:** about 40 minutes:
- approve the test set
- confirm the prices
- spot-check 10 failures, twice
- pick the story

### 1.3 What the video can claim

CUAD contracts are public, so models have probably seen them.

| Measure | Can the video rely on it? |
|---|---|
| Tokens, reasoning share, time, cost per attempt | **Yes.** Having seen a contract barely changes how much a model spends on it. |
| Accuracy | **Only between models, not as an absolute number.** Show one line on screen: "Public contracts; models may have seen them." |

**After the video:** CL-009 adds a clean check on fresh contracts, and CL-010 adds a contract generator.

**Ideas kept for later** (owner brainstorm, 2026-12-19; not in the MVP): asking one question per call instead of all ten at once, its cost with caching, and sending only the relevant clause. They are in `Demo_lab_roadmap.md`, phase 2, under "Ideas recorded for phase 2".

---

## 2. What exists today

Vision AI STD has solved most of the problems this service meets. **The lab copies its patterns. It does not import its code.**

### 2.1 Patterns to copy from Vision AI STD

| What | Where in Vision AI STD | What to copy |
|---|---|---|
| The one HTTP path | `backend/app/core/outbound.py` | Only `http` and `https`. Never follow redirects. A time limit for the whole call and for silence (`idle_timeout_s`). A size limit on answers. An explicit User-Agent (Cloudflare rejects Python's default with error 1010). **A key is attached only for its own host** (`BITDEER_HOST = "api-inference.bitdeer.ai"`, `BITDEER_KEY_ENV = "BITDEEP_API_KEY"`). The key is read from the environment for each call and is never stored, logged or returned. `localhost` is mapped to `host.docker.internal`. |
| Calling a chat model | `backend/app/providers/llm.py` | `complete()` sends one request and reads a streamed or a whole answer into `ChatResult` (`content`, `finish_reason`, `usage`, `response_id`, `reasoning`). `_read_stream` joins the pieces: `delta.content` is the answer, `delta.reasoning_content` or `delta.reasoning` is the thinking, blank and `:` lines are keep-alives, and the stream ends with `data: [DONE]`. `usage_counts` reads prompt, completion and reasoning tokens (Bitdeer puts `reasoning_tokens` at the top level of `usage`, OpenAI-style servers under `completion_tokens_details`; reasoning is counted inside completion). `parse_json_object` reads a JSON answer. |
| Asking for usage when streaming | `backend/app/jobs/write_chat_reply.py` | `"stream": true, "stream_options": {"include_usage": true}` |
| Long text kept out of the database | `backend/app/jobs/llm_call.py` (`THINKING_DIR`) | A call's reasoning is written to a file, and the database keeps the path. |
| Files on the Mac, database in a volume | `docker-compose.files.yml`, `backend/app/core/config.py` | The data folder on the Mac is bind-mounted with `create_host_path: false` and a marker file (`.vision-ai-std-files`). The SQLite database stays in a Docker volume. nginx serves the media folder read-only. |
| Containers | `docker-compose.yml`, `backend/Dockerfile`, `frontend/` | A FastAPI backend that runs as a non-root user (uid 10001), with a health check. An nginx frontend published on `127.0.0.1` only. |
| Backend stack | `backend/pyproject.toml` | Python 3.13, uv, FastAPI, SQLAlchemy (aiosqlite), Alembic, httpx, pypdfium2, pillow; pytest and ruff (line length 100). |
| Frontend stack | `frontend/package.json` | React 19, Mantine 9, TanStack Query, `openapi-fetch` with types generated by `openapi-typescript` (`npm run gen:api`), React Router, Vite, TypeScript. There is no chart library and no PDF viewer, and the lab doesn't need either (§4.12). |
| Tabs in the address | `frontend/src/pages/LabPage.tsx` | `/lab/:tab` |
| An orchestrated run that survives restarts | `backend/app/jobs/story_pipeline.py` | A run that starts work as capacity allows and carries on after a restart. The lab uses a much smaller worker of its own (§4.9). |
| Rounds the agents read | the evidence and footage rounds in `~/VisionAIStdData/evidence|footage/<project>/r<n>/` | One folder per round with a README. The agents work inside it. The video pack follows the same idea. |
| Showing proof in a video | the evidence capture tool, `tools/evidence-capture/` (`pdf --url`); owner files on a footage mark (FTG-003) | Capture a quote from a public PDF with the highlight drawn by code; add the owner's own screenshot or recording to a mark. |

### 2.2 The one change Vision AI STD gets

A **Demo** item in the sidebar, which opens the lab in a new tab. `NAV_ITEMS` lives in `frontend/src/components/AppLayout.tsx`. Its items are internal `Link`s today; this one is an external link.

### 2.3 The data folder

`~/VisionAIStdData/` already holds `evidence/`, `footage/`, `media/` and other folders. The lab gets its own subfolder, `~/VisionAIStdData/demo-lab/`. Because it is under the same parent, Vision AI STD's agents can read the lab's packs, and Vision AI STD itself could read them later (it sees the parent folder as `/files`).

### 2.4 Models on Bitdeer

From `backend/app/services/chat_models.py`:

| Model id | Note |
|---|---|
| `deepseek-ai/DeepSeek-V4.1-Flash-1017` | in Vision's chat list |
| `deepseek-ai/DeepSeek-V4.1-Flash-1214` | the owner says it is on Bitdeer; CL-004 confirms |
| `zai-org/GLM-5.3` | accepts `reasoning_effort` |
| `zai-org/GLM-5.3-Flash` | accepts `reasoning_effort` |
| `zai-org/GLM-5.4` | optional extra, added 2026-12-24 when Bitdeer listed it; not one of the MVP's five (CD-10) |
| `Qwen/Qwen3.8-27B` | |
| `nvidia/NVIDIA-Nemotron-3.5-Super-VL-120B-A12B` | optional extra |

The base address is `https://api-inference.bitdeer.ai/v1`. It is OpenAI-compatible, and the path is `/chat/completions`.

### 2.5 The video this feeds

`explainer_scripts/_deepseek_flash_1214_short/` holds the short, and its research is in `research_notes/DeepSeek Flash 1214 claims and reception/`.

### 2.6 CUAD v1

The Atticus Project's dataset, licence CC BY 4.0. Checked 2026-12-16 on Hugging Face, `theatticusproject/cuad`. Its single release archive is on Zenodo, record 4595826.

**Files:**
- 510 commercial contracts from SEC EDGAR filings
- PDFs in `CUAD_v1/full_contract_pdf/<Part>/<Type>/`
- text in `CUAD_v1/full_contract_txt/`
- every contract's text also in `CUAD_v1/CUAD_v1.json` (SQuAD format)

**`CUAD_v1/master_clauses.csv`:** one row per contract, 83 columns.
- For each of 41 categories there are two columns: one with the labelled clause text (a list of quoted passages), and `<Category>-Answer` with a short answer.
- One column name is irregular: `Notice Period To Terminate Renewal- Answer` (with a space before "Answer").
- `Filename` ends in `.pdf` and encodes the filer, filing date, form and exhibit, for example `CybergyHoldingsInc_20140520_10-Q_EX-10.27_8605784_EX-10.27_Affiliate Agreement.pdf`.

**The answers this MVP uses:**

| Column | Non-empty of 510 | Example values |
|---|---|---|
| `Parties-Answer` | 509 | `Ingram Micro ("Distributor"); NETGEAR, Inc. ("NETGEAR")` |
| `Agreement Date-Answer` | 465 | `5/8/14`, `[]/[]/2020` (year only) |
| `Effective Date-Answer` | 359 | `7/11/06` |
| `Expiration Date-Answer` | 329 | `12/31/14`, `perpetual`, `Perpetual` |
| `Renewal Term-Answer` | 163 | `successive 1 year`, `3 years`, `perpetual`, `7/22/2019; 7/22/2022` |
| `Notice Period To Terminate Renewal- Answer` | 100 | `30 days`, `90 days`, `6 months` |
| `Governing Law-Answer` | 433 | `New York`, `California`, `Ontario, Canada` |
| `Termination For Convenience-Answer` | 510 | `Yes` (183), `No` (327) |
| `Cap On Liability-Answer` | 510 | `Yes` (275), `No` (235) |

**Two more facts:**
- 89 contracts have an expiration date, a renewal term and a notice period all labelled.
- The contracts have been public since 2021 and appear in LegalBench tasks, which is why accuracy will be flattering.

---

## 3. Decisions

| ID | Decision |
|---|---|
| CD-1 | **A separate service in this repository:** `demo-lab/` with its own backend, frontend, database, migrations and containers. It never imports Vision AI STD's code, and Vision AI STD never imports its code. |
| CD-2 | **The only change to Vision AI STD** is a **Demo** link in its sidebar (§2.2). |
| CD-3 | **The only link between the two is the video pack folder** (§4.13). An API link to Vision projects is a later phase (roadmap phase 4). |
| CD-4 | **The database has no industry-specific tables or columns.** The same tables serve every task family, industry and kind of model (§4.2). What a family asks, how it checks answers and how it shows proof lives in the family's code (§4.3). |
| CD-5 | **Ports:** the lab's screens are on `127.0.0.1:5490` (`DEMO_LAB_PORT`). The lab's nginx serves the screens, forwards `/api/` to the lab's backend, and serves the lab's files at `/files/` read-only. |
| CD-6 | **Data:** the database is SQLite in a Docker volume of its own. Files go to `~/VisionAIStdData/demo-lab/` on the Mac (`DEMO_LAB_DATA_DIR`), bind-mounted with a marker file `.demo-lab-files` and `create_host_path: false`, as Vision AI STD does. |
| CD-7 | **Keys** are read from the repository's `.env` (the Bitdeer key stays `BITDEEP_API_KEY`). Each provider's key goes only to its own host. Keys are never stored, logged or returned. |
| CD-8 | **Starting:** `docker compose up` starts both apps. The root `docker-compose.yml` includes `demo-lab/compose.yml`, and the lab's services can also be started alone. Planning decides the exact mechanism. |
| CD-9 | **Test set:** 100 CUAD contracts, chosen once with a fixed seed and frozen as the suite `contracts_cuad_v1`, in the family `legal_contracts`. Text input only. |
| CD-10 | **Models:** DeepSeek V4.1 Flash 1017 and 1214, GLM-5.3, GLM-5.3 Flash and Qwen3.8 27B, all on Bitdeer. Nemotron can be added in the New run form. |
| CD-11 | **The same settings for every model:** one prompt; the model's default temperature (not sent); no `reasoning_effort`; `max_tokens` 16,000; `response_format: {"type": "json_object"}`. If a model refuses `json_object`, it runs without it and the results say so. |
| CD-12 | **3 repeats** per model and contract. |
| CD-13 | **One call per attempt.** Only transport failures are retried. An unusable answer is never sent back with a correction, because that would change what is measured. |
| CD-14 | **Code checks every answer**, and every verdict comes with a **why** in plain words. There is no LLM judge in this MVP; the design allows one later, and human judges for images. |
| CD-15 | **Every number on screen can be opened to its calculation**, with the real figures: the cost of an attempt, cost per correct contract, accuracy, the deadline. That is the proof. |
| CD-16 | **Cost = units × a dated price.** For text models the units are tokens. Costs are never typed in by hand, so old runs can be re-priced. |
| CD-17 | **Budget cap:** a run refuses to start when its estimate is over the cap, and stops starting new calls when its spend reaches the cap. The default is $50. |
| CD-18 | **Nothing is thrown away.** Every answer and its reasoning are kept, so any number in a video can be traced back to the calls behind it. |
| CD-19 | **As-of date:** the deadline field uses an as-of date fixed in the suite, `2026-12-16`, so it always has the same right answer. |
| CD-20 | **Credit:** CUAD is credited on the lab's screens and in the video: "Contracts: CUAD, The Atticus Project, CC BY 4.0". |
| CD-21 | **Format is strict** (owner, 2026-12-19). A value not in the form the prompt asks for (a date not `YYYY-MM-DD`, `"Yes"` for `true`, `"1 year"` for `{"months": 12}`) is never right. It is counted as a format problem, per model (§4.7). |
| CD-22 | **Label fixes after the freeze** go through `PUT /cases/{id}/expected/{item}`, with a reason, and the same fix goes into `label_overrides.json`. A fix moves the suite to the next minor version (`1` → `1.1`) when a run already used the current version (owner, 2026-12-19; §4.14, `demo-lab/DATABASE.md`). |

---

## 4. Design

### 4.1 Folders, containers and data

```
demo-lab/
  README.md                    how to start it, where its data is, how the pack works
  DATABASE.md                  its tables, kept up to date by every phase that changes them
  compose.yml                  its two services
  backend/
    pyproject.toml  uv.lock  Dockerfile
    app/
      main.py                  FastAPI app; starts the worker
      core/                    config, outbound (the one HTTP path), errors
      db/                      models, session, migrations/versions/0001_…
      providers/               base.py, bitdeer.py  (later: openrouter, openai, anthropic, google, vllm, image APIs)
      families/                base.py, registry.py
        legal_contracts/       fields.py, normalise.py, deadline.py, prompt.py, judge.py, cuad.py, locate.py, overrides.py
      engine/                  suites.py, runs.py, worker.py, pricing.py, results.py, pack.py
      api/                     routers
    tests/
  frontend/
    package.json  Dockerfile  nginx.conf
    src/                       app shell, pages, components, api/schema.d.ts
```

| Service | Image | Network | Published | Mounts |
|---|---|---|---|---|
| `demo-backend` | `demo-lab/backend` | default (needs the internet for the model APIs and the CUAD download) | nothing | DB volume `demo_lab_db` at `/db`; `${DEMO_LAB_DATA_DIR}` at `/data` |
| `demo-frontend` | `demo-lab/frontend` (nginx) | default | `127.0.0.1:${DEMO_LAB_PORT:-5490}` | `${DEMO_LAB_DATA_DIR}` at `/data`, read-only, served at `/files/` |

**The data folder** (`~/VisionAIStdData/demo-lab/` on the Mac):

```
.demo-lab-files                     marker: the folder is really there
datasets/cuad_v1/                   CUAD as downloaded, unchanged, plus SOURCE.md
suites/<suite key>/cases/<case key>/  input files: contract.txt, contract.pdf
runs/<run id>/reasoning/<attempt id>.txt
packs/<run id>/                     the video pack (§4.13)
tmp/                                caches: page images in tmp/pages/<suite>/<case>/ (CL-003)
```

### 4.2 The database: the same tables for every family

The final names, as built in CL-002 (migration `0002`); `demo-lab/DATABASE.md` lists every column, type and constraint. `case` and `check` are SQL keywords, so the tables are called `test_case` and `judgement`. Status columns have a CHECK constraint listing their values.

**`suite`** — a versioned test set.

| Column | Notes |
|---|---|
| `id`, `key` | `key` is unique, e.g. `contracts_cuad_v1` |
| `family_key` | e.g. `legal_contracts` |
| `version` | `1`, then `1.1` after a label fix |
| `title` | |
| `prompt_version`, `prompt_text` | `p1` and its exact text |
| `settings` | JSON, family-specific, e.g. `{"as_of_date": "2026-12-16"}` |
| `seed`, `quick_case_keys` | `quick_case_keys` is a JSON list of case keys, so the quick tier stays the same when a draft is rebuilt |
| `status` | `draft` / `frozen` |
| `frozen_at`, `created_at`, `updated_at` | |

**`test_case`** — one thing to test.

| Column | Notes |
|---|---|
| `id`, `suite_id`, `case_key` | `case_key` like `cuad-042`; unique per suite. A draft rebuild matches cases by `case_key`, so ids stay. |
| `position` | display order in the suite |
| `source`, `source_ref`, `source_url` | `source` is `cuad_v1`; `source_ref` is its file name; `source_url` is the public address |
| `inputs` | JSON: what is sent (e.g. `{"text": "suites/…/contract.txt", "pdf": "suites/…/contract.pdf"}`) |
| `meta` | JSON: family-specific facts shown on screen (contract type, filer, filing date, pages, characters, estimated tokens, length bucket in `meta.bucket`, selection group) |
| `expected` | JSON: the expected answers in the family's format (§4.4) |
| `labels_raw` | JSON: the source labels used, word for word |
| `label_notes` | JSON: owner fixes with reasons; `[]` at first |

**`price`** — one dated price.

| Column | Notes |
|---|---|
| `id`, `provider`, `model` | |
| `unit_kind` | `tokens` now; later `images`, `seconds`, `characters`, `gpu_hours` |
| `rates` | JSON, e.g. `{"input_per_m": 0.0, "cached_input_per_m": null, "output_per_m": 0.0}` |
| `valid_from`, `source_url`, `read_on`, `note` | |
| `confirmed_at` | null until the owner confirms |
| `created_at` | |

**`run`** — one run.

| Column | Notes |
|---|---|
| `id`, `suite_id`, `suite_version`, `label` | |
| `targets` | JSON: `[{"provider": "bitdeer", "model": "…", "label": "…", "settings": {…}, "price_id": n}]`. `settings` is the exact request body minus `model` and `messages`; `price_id` is the price the target is costed with (CL-004) |
| `case_ids`, `repeats` | |
| `cap_usd`, `estimate` | `estimate` is JSON, with its calculation |
| `status` | `planned` / `running` / `stopping` / `stopped` / `done` / `failed`. A run is created `running`, so `planned` is unused for now (CL-004) |
| `stop_reason`, `spend_usd` | `stop_reason`: `owner`, `cap`, `restart`, `auth`, `data_folder` (CL-004) |
| `story_angles`, `story_pick` | JSON, filled in CL-008, including the cost of the call that wrote them |
| `created_at`, `finished_at` | |

**`attempt`** — one call to one model for one case.

| Column | Notes |
|---|---|
| `id`, `run_id`, `provider`, `model`, `case_id`, `repeat` | unique on (`run_id`, `provider`, `model`, `case_id`, `repeat`) |
| `status` | `waiting` / `running` / `done` / `failed` / `interrupted` |
| `started_at`, `ttft_s`, `total_s` | |
| `http_status`, `finish_reason`, `error`, `transport_retries` | |
| `usage`, `usage_missing` | `usage` is JSON |
| `output_text`, `output_files`, `reasoning_path` | `output_files` is JSON, for images later |
| `cost` | JSON, the calculation (§4.8) |
| `tries`, `response_id` | added in CL-004 (migration `0003`). `tries` is a JSON list with one entry per try of the call: the answer, a retried 429 or 5xx, a cut-off stream, an interruption, each with whether it may have been billed. `response_id` is the provider's id for the answer |

**`judgement`** — one judge's verdict on one attempt.

| Column | Notes |
|---|---|
| `id`, `attempt_id`, `judge` | `judge` is `code` now; later `llm` or `human`. Unique on (`attempt_id`, `judge`). |
| `judge_version` | e.g. the checker version |
| `items` | JSON: one verdict per item, with its why (§4.7) |
| `passed`, `parse_failed` | `passed` = every scored item right |
| `created_at` | |

The judgement is deleted with its attempt (`ON DELETE CASCADE`).

**`task`** — a background task the screens poll (§4.14).

| Column | Notes |
|---|---|
| `id`, `kind`, `key` | `kind` like `import`; `key` like `import:legal_contracts/cuad_v1`. At most one task per `key` is queued or running. |
| `params` | JSON |
| `status` | `queued` / `running` / `done` / `failed` / `interrupted` |
| `progress`, `message` | `progress` is JSON `{step, done, total}`; `message` is a readable line |
| `result`, `error` | `result` is JSON; `error` is a readable sentence, never a traceback |
| `created_at`, `started_at`, `finished_at` | |

**Adding a family never needs a migration.** Only a new *kind* of thing would, for example storing human review sessions.

### 4.3 Task families

A family is a folder under `demo-lab/backend/app/families/` that implements one interface (`base.py`: the `Family` class and the `Importer` protocol); `registry.py` lists the families. The engine only talks to the interface. A family never touches the database: it gets plain frozen dataclasses (`SuiteData`, `CaseData`) and returns plain ones (`Item`, `ExpectedEntry`, `ChatRequest`, `SuiteDraft`). The signatures were fixed in CL-002; the parts marked with a later phase raise `NotImplementedError` naming that phase until it builds them. CL-005 added `data_dir` to `judge` and `selftest` (the quote check reads the input), and the `fix_label` hook.

| Part | What it does | `legal_contracts` |
|---|---|---|
| `key`, `title`, `input_kind`, `output_kind` | what the family is | `legal_contracts`, "Contract key terms", `document_text`, `json_fields` |
| `items(suite \| None) -> list[Item]` | what is asked: id, label, level, the question in plain words, `value_kind`. `None` gives the family's default settings. | the ten fields of §4.4 |
| `importers() -> {key: Importer}` | how test sets are made. An importer has `key`, `title`, `suite_key` and `async run(ctx) -> SuiteDraft`; `ctx` gives `data_dir`, `data_host_dir` and `progress(step, done, total)`. A `SuiteDraft` holds the suite, its `CaseDraft`s and the `FileCopy`s to write (from a source path or from bytes). | `cuad_v1` (CL-002); later `edgar_fresh`, `generated` |
| `build_request(suite, case, data_dir) -> ChatRequest` | the provider-neutral request: `messages` and `json_output`. Reads the suite's saved prompt, never the code's, so a frozen suite sends what was approved. | `prompt_text` + `settings.user_template` with the contract text |
| `judge(suite, case, output_text, data_dir) -> JudgeResult` | a verdict per item, with the why. `data_dir` gives the input, for the quote check. `judge_version` names the rules; a judgement made with another version is stale (CL-005) | §4.7; `judge_version` `1` |
| `expected_view(suite, case) -> list[ExpectedEntry]` | each expected answer with its status, `scored`, value, `value_shown`, `reason`, sources, clause passages, calculation and review, for the screens | CUAD column, raw value, clause text, deadline steps |
| `locate(case, text, data_dir) -> LocateResult` | where some text is in the input, for the case screen and the proof view (CL-003). `LocateResult` holds `locations` (each a `Location`: page from 1, boxes, `exact`), `text_spans` in the text input, and `exact`. Blocking. | page and boxes in the PDF, and spans in `contract.txt` (§4.12) |
| `estimate_units(suite, case) -> {"prompt_tokens": n}` | for the cost estimate | (contract + system prompt + template characters) ÷ 4, rounded up |
| `pick_examples(results)` | the video pack's examples (CL-008) | contracts where models disagree |
| `selftest(suite, cases, data_dir) -> SelfTestResult` | proves the judge on the suite: the true answers, and broken ones that must be caught (CL-005). Blocking; nothing saved | §4.7: eleven checks |
| `fix_label(case, item, status, reason, fixed_on) -> expected` | the case's expected answers after an owner's label fix. The default changes only that item and records `fix: {reason, fixed_on, was}` (CL-005) | also unlabels `notice_deadline` when it is derived and the fix is to `renewal_term` or another of its inputs |

The screens show what a family returns (items, expected answers, verdicts, proof locations) without knowing what a contract is. A medical family later returns other items and verdicts, and the same screens show them.

### 4.4 The `legal_contracts` family: fields and rules

**A case's `expected`:**

```json
{
  "parties":                     {"status": "stated", "value": ["Ingram Micro", "NETGEAR, Inc."]},
  "agreement_date":              {"status": "stated", "value": "2014-05-08"},
  "effective_date":              {"status": "unlabelled", "reason": "CUAD has no answer for this field."},
  "governing_law":               {"status": "stated", "value": "New York"},
  "expiration_date":             {"status": "stated", "value": "2016-12-31"},
  "renewal_term":                {"status": "stated", "value": {"months": 12}},
  "notice_period":               {"status": "stated", "value": {"amount": 90, "unit": "day"}},
  "termination_for_convenience": {"status": "stated", "value": true},
  "cap_on_liability":            {"status": "stated", "value": false},
  "notice_deadline":             {"status": "derived", "value": "2027-10-02",
                                  "calculation": ["Expiration date: 2016-12-31 (CUAD \"Expiration Date-Answer\" = \"12/31/16\")", "…"],
                                  "review": "renews automatically unless notice; notice counted back from the end of the term"}
}
```

| Status | Meaning | Scored? |
|---|---|---|
| `stated` | the contract states it; `value` is the right answer | yes |
| `not_stated` | the contract does not say; the right answer is `null` | yes |
| `derived` | calculated from stated values; `calculation` holds the steps the screens show | yes |
| `unlabelled` | no reliable answer | no, skipped |

Every `not_stated` and `unlabelled` entry carries a `reason` the screens show, for example "CUAD gives only the year ([]/[]/2020)." A `renewal_term` that renews only a limited number of times also carries `limit`.

**The fields.** **Level** is how hard the field is: 1 = stated plainly, 2 = needs reading legal wording, 3 = needs a calculation.

| Field | Level | The model answers | Right when | Answer from CUAD |
|---|---|---|---|---|
| `parties` | 1 | list of party names | every CUAD party is matched by one of the model's names after normalising | `Parties-Answer`, split on `;`. Removed: brackets holding a straight or curly quote (role labels, also `("Marketing Affiliate", "MA")`), entries that are only a defined term or say "referred to as" / "hereinafter", and repeats. Fewer than 2 names left → `unlabelled`. |
| `agreement_date` | 1 | `YYYY-MM-DD` or `null` | same date | `Agreement Date-Answer`. A year-only or partial value (`[]/[]/2020`, `09/[]/2019`, `04/30/[]`), two dates, or a date that does not exist → `unlabelled`. Empty → `unlabelled`. |
| `governing_law` | 1 | jurisdiction, e.g. `New York` | same after normalising | `Governing Law-Answer`. Empty → `not_stated`. Several values (`Texas; Singapore; Belgium`) → `unlabelled`. |
| `effective_date` | 2 | `YYYY-MM-DD` or `null` | same date | `Effective Date-Answer`. Empty → `unlabelled`. |
| `expiration_date` | 2 | `YYYY-MM-DD`, `"perpetual"` or `null` | same date, or both perpetual | `Expiration Date-Answer`. `perpetual` in any case → `"perpetual"`. Empty → `unlabelled`. |
| `renewal_term` | 2 | `{"months": n}`, or `null` when the contract does not renew | same number of months | `Renewal Term-Answer`: `successive 1 year` and `1 year` → 12; also the misspellings (`succesive`, `successine`, `succsive`, `sucessive`), `0.5 year`, `three (3) years`. A count first (`3 successive 1 year`, `2 5 years`) → 12 or 60 months plus `limit`. Empty → `not_stated`. Anything else (dates, `perpetual`, days, several lengths, `[]`) → `unlabelled`. |
| `notice_period` | 2 | `{"amount": n, "unit": "day"/"week"/"month"/"year"}` or `null` | same amount and unit, the same number of days (day 1, week 7, month 30, year 365), or the same number of months (year 12; added in CL-005, so 1 year = 12 months) | `Notice Period To Terminate Renewal- Answer` (CUAD's spelling). Stray brackets are dropped (`60) days`, `(6) months`). Several values (`6 months; 12 months`, `180 days / 6 months`) or `[]` → `unlabelled`. Empty → `not_stated` when `renewal_term` is also `not_stated`, else `unlabelled`. |
| `termination_for_convenience` | 2 | `true` / `false` | same | `Yes` / `No` |
| `cap_on_liability` | 2 | `true` / `false` | same | `Yes` / `No` |
| `notice_deadline` | 3 | `YYYY-MM-DD` or `null` | same date | derived, see below |

**Normalising** (each rule gets a pytest test):
- **Dates.** CUAD writes `M/D/YY`. To pick the century, use the filing year from `Filename`:
  - agreement and effective dates take the century that puts the year nearest the filing year, and not after filing year + 1;
  - expiration dates take the century that puts the year between filing year − 20 and filing year + 79.
  - An agreement or effective date more than 50 years from the filing year → `unlabelled`.
  - Four-digit years (`M/D/YYYY`) are taken as they are.
  - The filing date comes from the file name, in either of CUAD's two forms (`Name_YYYYMMDD_…` and `NAME_MM_DD_YYYY-EX-…`). The 27 contracts whose names have no date are left out of the suite, since their two-digit years cannot be placed.
  - Anything unclear → `unlabelled`.
- **Jurisdictions.** Lower case; drop "the", "state of", "laws of", "commonwealth of" and trailing punctuation. Aliases: `NY` = `New York`, `England` = `England and Wales`, `PRC` and `China` = `People's Republic of China`, `UK` = `United Kingdom`. `normalise_jurisdiction` is in `families/legal_contracts/normalise.py`; only the judge uses it. **Added in CL-005:**
  - the prefixes "internal laws of", "federal laws of", "province of";
  - a trailing country is dropped when something comes before it: ", Canada", ", UK", ", United Kingdom", ", USA", ", US", ", United States (of America)". So "Ontario, Canada" = "Ontario", and "England and Wales, UK" = "England and Wales";
  - the aliases "Federal Republic of Germany" = Germany, "Republic of Kazakhstan" = Kazakhstan, "Hong Kong SAR" and "Hong Kong Special Administrative Region" = Hong Kong, "Washington State" = Washington.
- **Party names.**
  - Lower case; drop punctuation and quotes.
  - Treat legal suffixes the same way (`inc`, `incorporated`, `corp`, `corporation`, `ltd`, `limited`, `llc`, `co`, `company`).
  - A model name matches a CUAD name when, after normalising, the **words** of one appear as consecutive words of the other (`party_words_match`, CL-005). Whole words only, so "Co" never matches "Cooper"; "Netgear" matches "NETGEAR, Inc." and "NETGEAR Inc. (Delaware)". No fuzzy score.
  - Every CUAD party must be matched by one of the model's names. Extra names are allowed. An empty list counts as `null`.
  - CUAD entries that are not names (for example containing "referred to as") are dropped by the importer. **Found in CL-005:** the rule misses "referred to **herein** as" and 'Individually as "Party"' (see CL-005's notes). The importer is not changed: the suite is frozen, and a frozen suite's import must stay `unchanged`. Such labels are fixed through the endpoint.

**The derived `notice_deadline`.** It is computed only when all four of these are true:
- `expiration_date` is a full date;
- `renewal_term` is a number of months;
- the renewals have no `limit`;
- `notice_period` is known.

Otherwise:
- the contract does not renew (`renewal_term` is `not_stated`) → `not_stated`: the right answer is `null`, and it is scored (owner decision, 2026-12-17);
- a notice period without a renewal term → `unlabelled`;
- a renewal with a `limit` → `unlabelled`, because the as-of date may fall after the last renewal (owner decision, 2026-12-17);
- no full expiration date (missing, partial or perpetual), or an unlabelled renewal or notice → `unlabelled`.

The calculation (`families/legal_contracts/deadline.py`):
- The renewal dates are **Eₖ = E₀ + k·R**, with E₀ = the expiration date and R = the renewal term in calendar months. Each is counted from E₀, never from the previous date, so a month end does not drift (31 Jan, 28 Feb, 31 Mar, not 31 Jan, 28 Feb, 28 Mar).
- For each Eₖ, the deadline is Dₖ = Eₖ − notice period. Months and years are subtracted as calendar months, and days and weeks as days.
- The answer is the first Dₖ that is **on or after** the as-of date (2026-12-16). A Dₖ on the as-of date counts.
- When a month has no such day (for example the 31st, or 29 February), use the month's last day.
- At most 1,200 renewals are counted.

The steps are saved in `calculation`, so the screens can show them. For example:

```
1. Expiration date: 2016-12-31 (CUAD "Expiration Date-Answer" = "12/31/16")
2. Renews every 12 months (CUAD "Renewal Term-Answer" = "successive 1 year")
3. Notice: 90 days (CUAD "Notice Period To Terminate Renewal- Answer" = "90 days")
4. Renewal dates: 2017-12-31, 2018-12-31, …, 2026-12-31, 2027-12-31
5. 2026-12-31 − 90 days = 2026-10-02, which is before 2026-12-16: too late
6. 2027-12-31 − 90 days = 2027-10-02, the first on or after 2026-12-16
→ Answer: 2027-10-02
```

**Reviewing derived deadlines.** The builder reads CUAD's labelled clause text for `Renewal Term` and `Notice Period To Terminate Renewal` in every derived case. A derived value is kept only when all three of these hold:
- the contract renews **automatically unless notice is given**;
- the notice is counted back from the end of the term;
- the renewals repeat **without a limit** (the clause, not only CUAD's short answer).

A `problem` the builder notes (for example "sixty 90 days" in the clause) also stops it. The decisions are in `families/legal_contracts/data/deadline_review.json`, keyed by CUAD file name, so a rebuild gives the same answers. A kept value saves the builder's sentence in `review`. Otherwise the field becomes `unlabelled`, and its `reason` says which condition failed. A candidate with no decision is `unlabelled` ("not reviewed"), and the import's report lists it.

**The owner's label fixes (CL-003).** A wrong CUAD label found before freezing is fixed in `families/legal_contracts/data/label_overrides.json`, never in the database, because a draft rebuild would undo it.
- **Format:** keyed by CUAD file name, then by field: `status`, `value` (for `stated` and `derived`; `derived` also needs `calculation`), `reason` and `fixed_on`.
- **When applied:** by the importer, after the 100 are chosen, so the choice and the case ids never move.
- **What it keeps:** a fixed entry keeps `fix: {reason, fixed_on, was}`. The screens show it as a source ("Owner fix") with a **Fixed** badge.
- **Guard:** a fix to `expiration_date`, `renewal_term` or `notice_period` must come with a `notice_deadline` fix.
- **Report:** the import lists `label_fixes.applied` and `label_fixes.unused`.

After freezing, a fix makes a new version (CL-007, CL-009).

### 4.5 The prompt (version `p1`)

**The system message** says, in plain words:
- the job: read the contract and fill in the fields;
- what each field means, as in §4.4, including the `notice_deadline` rule written out with the as-of date;
- answer `null` when the contract does not say;
- dates as `YYYY-MM-DD`;
- for each field, `quote` holds the exact words from the contract that support the value, at most 300 characters, and `null` when the value is `null` or calculated;
- answer with the JSON object only.

**The user message** is the contract text between clear markers:

```
Contract:
<<<
{contract text}
>>>
```

**The answer format:**

```json
{
  "parties":                     {"value": ["..."], "quote": "..."},
  "agreement_date":              {"value": "YYYY-MM-DD", "quote": "..."},
  "effective_date":              {"value": null, "quote": null},
  "governing_law":               {"value": "New York", "quote": "..."},
  "expiration_date":             {"value": "perpetual", "quote": "..."},
  "renewal_term":                {"value": {"months": 12}, "quote": "..."},
  "notice_period":               {"value": {"amount": 90, "unit": "day"}, "quote": "..."},
  "termination_for_convenience": {"value": true, "quote": "..."},
  "cap_on_liability":            {"value": false, "quote": null},
  "notice_deadline":             {"value": "YYYY-MM-DD", "quote": null}
}
```

`items()` gives each field's question in plain words for the screens. For example, `notice_deadline`: "Counting from 2026-12-16, what is the last day to send a notice so the contract does not renew?"

The builder writes the exact text, and the owner approves it with the test set (CL-003). A changed prompt is a new version (`p2`), never an edit to `p1`.

### 4.6 Providers and recording an attempt

**A provider** is a module in `providers/` with:
- its host, which is the only address its key goes to;
- its key's environment variable;
- a call that returns the answer, the reasoning, `usage`, `finish_reason` and timings.

The MVP has one provider, `bitdeer`, an OpenAI-compatible chat call, built on the lab's own `core/outbound.py` (§2.1).

**The request body:** `model`, `messages`, `max_tokens` 16,000, `stream: true`, `stream_options: {"include_usage": true}`, `response_format: {"type": "json_object"}`.

**Recording:**
- **Timing:** `ttft_s` is the time to the first piece of answer **or** reasoning.
- **Transport failures** (no answer, 429, 5xx, an error piece in a stream, a stream cut off without `usage`) are retried up to 3 times, after 2 s, 10 s and 30 s, or after the server's `Retry-After` (at most 60 s). They are counted in `transport_retries` and each is kept in `attempt.tries`. They cost nothing unless the server returned `usage`. A refused request (400, 404, 422) is never retried. A missing or refused key (401, 403) puts the attempt back to waiting and stops the run (`auth`) (CL-004).
- **Possibly billed:** a stream cut off after the model had started, and a call interrupted by a restart, may have been billed with no record. Their try in `tries` says `possibly_billed` with its estimate. The budget counts them, and the run's progress shows them (CL-004).
- **An answer that has `usage` always counts its cost**, even when its JSON is broken or cut off (`finish_reason: "length"`).
- **An answer without `usage`** gets `usage_missing: true`. Its cost is estimated from characters (4 characters ≈ 1 token), and the results count these.
- **`cached_tokens`** comes from `usage.prompt_tokens_details.cached_tokens` when present.
- **Where things are kept:** `output_text` in the row; the reasoning in a file (§4.1).
- **`json_object`:** never dropped automatically, since that would change what is measured. A model that refuses it fails its attempt with Bitdeer's message, and a target can be created with `settings: {"json_object": false}` (CL-004).

### 4.7 Judging, with the why

For each attempt, the family's `judge`:

1. **Parses the JSON.** A Markdown code fence around it is allowed; nothing else is. If parsing fails, every scored item counts as wrong, `parse_failed` is `true`, and the why is "The answer was not valid JSON." ("The answer was empty."; "The answer was valid JSON, but not an object with the ten fields.")
2. **Reads each field** in the asked form, `{"value": …, "quote": …}` (§4.5). **Format is strict** (owner decision, 2026-12-19). A value not in the asked form is never right, and is flagged `format_problem`; the results count these per model. Examples: a date not written `YYYY-MM-DD`, `"Yes"` for `true`, `"1 year"` for `{"months": 12}`, or a field missing. A few forms are read anyway: "Perpetual" in any case, the unit "days" or "Day", and `12.0` for `12`. A wrong form where the answer is `not_stated` is still `made_up`.
3. **Scores each item:**

   | Result | Meaning |
   |---|---|
   | `right` | matches the expected answer |
   | `wrong` | a different value |
   | `made_up` | a value where the answer is `not_stated` |
   | `missed` | `null` where there is an answer |
   | `skipped` | the item is `unlabelled` |

4. **`passed`** is `true` when every scored item is `right`. For contracts, this is a **fully correct contract**.
5. **Finds the quote** (per item): the quote, after normalising spaces and quote marks, appears in the contract text. A quote with "..." or "…" in it is split there, and every piece must be found whole. The result is reported, but it does not change `right`. `null` when there is no quote.
6. **Records an `answer_key`:** the answer normalised, so two answers the judge treats as the same get the same key. It is used for consistency across repeats (§4.10).

**One item's verdict:**

```json
{"item": "notice_deadline", "result": "wrong",
 "expected": "2027-10-02", "answer": "2027-09-30",
 "expected_shown": "2 October 2027", "answer_shown": "30 September 2027",
 "why": "Dates differ: the model's date is 2 days earlier than the expected 2 October 2027.",
 "quote": null, "quote_found": null,
 "expected_status": "derived", "format_problem": false, "answer_key": "2027-09-30"}
```

**Why** sentences come from code templates, one per field type and result (`families/legal_contracts/judge.py`). For example:
- "Same date."
- "Dates differ: the model's date is 1 day later than the expected 2019-07-01."
- "Same jurisdiction after normalising ('State of New York' = 'New York')."
- "Same length: 3 months = 90 days."
- "All 2 parties named." / "Missing party: Valeant Pharmaceuticals North America LLC (1 of 2 parties named)."
- "The model said No; the expected answer is Yes."
- "The contract does not say this, but the model gave 12 months."
- "The model said the contract does not say this; it does (expected …)."
- `Not a date in the form YYYY-MM-DD: "July 1, 2019".` (the model's value as JSON)
- "Not scored: CUAD has no answer for this field."

**`judge_version`:** a re-check after a judge fix replaces the `code` judgement of every attempt and records the new version.

**Saving and staleness (CL-005):** a judgement is saved with an upsert on (`attempt_id`, `judge`), so the worker and a Re-check never collide. It is **stale** when its `judge_version` is not the family's, or when its case got a label fix after it was made (`label_notes[].fixed_at`). Stale judgements are counted in the results, which say "press Re-check".

**Self-test** (`POST /suites/{id}/selftest`, CL-005):
- The true answers of every case must score 100%.
- Each of these broken answers must be caught, with the result shown, and with every other scored item still right. Each is built only where it applies, for example a party is removed only from a case with parties:
  - a date moved by one day (`wrong`, "1 day later")
  - yes swapped for no (`wrong`)
  - another jurisdiction (`wrong`)
  - the renewal doubled, e.g. 24 months instead of 12 (`wrong`)
  - the notice period changed, e.g. 60 days instead of 90 (`wrong`)
  - a party removed (`wrong`, "Missing party")
  - a value where the answer is `not_stated` (`made_up`)
  - a value removed (`missed`)
  - a date in the wrong form (`wrong`, with `format_problem`)
  - invalid JSON (`parse_failed`)
- The result has one line per check: how many cases it applied to, how many were caught, and the first 20 failures.

### 4.8 Prices and the cost of an attempt

- **Cost of an attempt** (tokens) = prompt tokens × input price + completion tokens × output price, both per million. Reasoning tokens are inside the completion tokens. Cached tokens use the cached price when there is one.
- **The calculation is saved on the attempt** (`attempt.cost`), so the proof view shows the real figures:

  ```json
  {"price_id": 7, "unit_kind": "tokens",
   "prompt_tokens": 12010, "input_per_m": 0.0, "input_usd": 0.0,
   "completion_tokens": 2304, "reasoning_tokens": 1870, "output_per_m": 0.0, "output_usd": 0.0,
   "total_usd": 0.0, "estimated": false}
  ```

- **Which price:** a run uses the price valid on the run's date; each target records `price_id` and `priced_on`. **Re-price** (`POST /runs/{id}/reprice`, body `{prices_on, allow_unconfirmed_prices}`, CL-005) recalculates every attempt's cost with the prices valid on another date. It uses the token counts saved in each cost, keeps `estimated`, and updates each target's `price_id` and `priced_on` and the run's spend. Nothing else changes: tokens, verdicts, statuses and tries are the same. It is refused (409) while the run is running or stopping, and for a missing or unconfirmed price, with the same rules as creating a run. Possibly-billed estimates in `tries` stay as they were, since they are budget estimates. The results show which prices were used.
- **Filling the table:** the builder fills the prices from Bitdeer's public price page, with the address and the date read. The owner confirms each row on the Prices screen. **Built (CL-004):** the rows are in `app/engine/price_list.py`, and missing ones are added at each start. The page's table comes from `POST https://www.bitdeer.ai/api/model/v1/ListPublicModelPricings`, which gives US cents (the page shows ÷ 100). A price a run uses never changes: a new dated row is added instead. **Read again on 2026-12-27 (CL-006):** two prices had changed, so DeepSeek 1214 and GLM-5.4 each have a second row, and the other five stayed as they were.
- **The estimate** (CL-004): estimated prompt tokens (characters ÷ 4) × input price + estimated completion tokens × output price, per call. Completion tokens are 6,000 per call until a pilot exists. After that, the estimate uses the mean of at least 5 finished attempts with real `usage` for the same model on the same suite. A worst case at `max_tokens` is shown next to it.
- **Later kinds of model** use the other `unit_kind` values and their own formula in `engine/pricing.py`, for example price per image × images.

### 4.9 The worker

The worker is small and runs inside the lab's backend process. It is started with the app, and Vision AI STD's dispatcher is not used.

- **Creating a run** creates all its `attempt` rows as `waiting`, ordered case by case across all targets (case 1 for every model, then case 2, and so on), so a stopped run is still balanced. With repeats, the first repeat of every case comes before any second repeat (CL-004).
- **Starting calls:** the worker starts waiting attempts while within limits: per target (default 4) and overall (default 8). Both are settings.
- **Budget:** before each start, the worker checks the spend so far plus the estimate of the calls in flight against the cap. The tries that may have been billed and the call about to start are counted too (CL-004). At the cap it starts nothing more, lets the calls in flight finish, and sets `status = stopped`, `stop_reason = "cap"`. Because the check uses estimates, the spend can pass the cap by at most the calls in flight.
- **Stop:** no new calls; calls in flight finish. **Resume:** carries on with the waiting attempts.
- **After a restart:** attempts left `running` become `interrupted`. Such a call may have been billed without a record. The run becomes `stopped` with `stop_reason = "restart"`, and nothing more is spent until **Resume** (owner decision, 2026-12-18). Resume sends them again, and the results count them.
- **Timeouts:** 10 minutes in total and 2 minutes idle, the first piece included (CL-004). Both, and the two limits, are settings: `DEMO_LAB_CALL_TIMEOUT_S`, `DEMO_LAB_IDLE_TIMEOUT_S`, `DEMO_LAB_TARGET_CALLS`, `DEMO_LAB_MAX_CALLS`.
- **Judging:** a finished attempt is judged straight away (`app/engine/judging.py`). A judge that fails leaves the attempt unjudged, and the run carries on; **Re-check** judges it later. Re-check is a background task (kind `recheck`, key `recheck:run/<id>`) that judges every `done` attempt again, and it is allowed while the run is running (CL-005).

### 4.10 Results and their calculations

**Per target** (provider and model), and broken down by length bucket and by level:

| Group | Measures |
|---|---|
| Attempts | calls; done / failed / interrupted / waiting; judged / unjudged / stale; parse failures; cut-off answers; API errors by kind; missing usage; format problems |
| Quality | item accuracy; passed rate (fully correct contracts) with a 95% range (Wilson); made-up answer rate (on `not_stated` items); consistency (cases where all of a target's judged repeats gave the same answers) |
| Tokens per attempt | prompt, completion and reasoning (mean and median); reasoning as a share of completion |
| Money | cost per attempt (mean, median, 90th percentile); total spend; **cost per passed case = total spend ÷ passed attempts**; possibly billed tries, shown beside it |
| Time | time to first token and total time (median, 90th percentile) |
| At scale | for 1,000 and 100,000 cases: the bill (cost per attempt × N) and cases needing a human fix ((1 − passed rate) × N) |

Any two targets can be shown side by side, for example 1017 against 1214.

**Decided in CL-005** (`app/engine/measures.py`, `app/engine/results.py`):
- **Which attempts count:** quality uses judged `done` attempts only. `failed` attempts (provider errors after retries, refused) and `interrupted` ones are counted in the Attempts group, not in quality; Resume with `retry_failed` sends them again. A cut-off answer (`finish_reason: length`) is `done` and counts, usually as a parse failure.
- **The 95% range:** Wilson, z = 1.96. **Median:** `statistics.median`. **90th percentile:** `statistics.quantiles(n=10, method="inclusive")[8]`, or the only value.
- **Consistency:** cases where every judged repeat has the same `answer_key` on every scored item ÷ cases with 2 or more judged repeats. With 1 repeat it is empty: "Needs 2 or more judged repeats of a case."
- **Reasoning share:** Σ reasoning tokens ÷ Σ completion tokens. Token measures use attempts with real `usage`, and say how many.
- **Cost per passed case:** the target's recorded spend ÷ passed attempts. Possibly-billed tries are shown next to it, not in it.
- **Breakdowns:** by length bucket (short, medium, long, very long), by level (1–3) and by item: right, wrong, made up, missed, skipped and format problems for each field.
- **Side by side:** `?a=&b=` are target indexes. The default is 1017 against 1214 when the run has both, otherwise the first two. The pair block gives each headline measure for both, with the difference and ratio. It also gives paired outcomes on the same case and repeat, judged for both: both fully right, only A, only B, neither.
- **Messages:** how many answers are not judged with the current judge and labels ("press Re-check"), and whether the run was sent with an older version of the test set than its labels now have.

**Every measure comes with its calculation.** The results endpoint returns, next to each value, the inputs and the formula in words. For example:

```json
{"value": 0.0, "formula": "total spend ÷ passed attempts",
 "inputs": {"total_spend_usd": 0.0, "passed_attempts": 212, "attempts": 300},
 "shown": "$… ÷ 212 = $… per fully right answer"}
```

- Results are worked out when read, from attempts and judgements. **Not cached** (CL-005): the results of 1,500 attempts take well under a second, as a test checks.
- A CSV gives one row per attempt, with its verdicts: the attempt's columns, then three per item (`<item>_result`, `<item>_answer`, `<item>_expected`).

### 4.11 Screens

The lab's frontend is the same stack as Vision AI STD's, with its own app shell. Its sidebar has **Test sets**, **Runs** and **Prices**, and a footer with the CUAD credit and a link back to Vision AI STD.

**Addresses:**

| Address | Screen |
|---|---|
| `/` | goes to `/runs` |
| `/suites` | Test sets: the list |
| `/suites/:suiteId` | a test set: its cases and its prompt |
| `/suites/:suiteId/cases/:caseId` | one case |
| `/prices` | Prices |
| `/runs` | Runs: the list and **New run** |
| `/runs/:runId` | a run's progress and results |
| `/runs/:runId/attempts/:attemptId` | the proof view |
| `/runs/:runId/cases/:caseId` | the compare view |

**Test sets.** One card per suite: family, version, status, number of cases. **Import CUAD** while there is no suite.

**A test set.** One row per case: id, the family's short facts (contract type, pages, length bucket), and counts of items stated, not stated, derived or unlabelled. Filters by bucket and status. Also:
- the **Prompt** panel with the exact text;
- **Self-test** with its result;
- **Approve and freeze**.

**One case.**
- **Left:** the PDF page viewer (§4.12), with an **Open PDF** link.
- **Right:** the expected answers from `expected_view`. For each: its status, **where it comes from** (the CUAD column and raw value, for example `Notice Period To Terminate Renewal- Answer = "90 days"`), and the clause text.
- Clicking an answer moves the viewer to its clause's page and highlights it.
- **The deadline** shows its steps and the review note.

**Prices.** One row per model with the price in force today: rates, valid from, source link, read on, note, and **Confirm**. Its other prices fold under it. **Edit** shows only while no run uses the price. **New price** adds a dated row, filled in from the old one.

**New run** (a panel on `/runs`, address `?new=1`):
- choices: targets (the five MVP models ticked, GLM-5.4 and Nemotron not), cases (quick 10 or all 100), repeats, cap, label;
- **the estimate updates by itself** when a choice changes: the number of calls, the estimated cost and the worst case, with the calculation;
- **Start** carries the estimated cost and is off while the estimate is loading or the run is refused, with each reason listed. It is enabled only when the suite is frozen, every target has a confirmed price, and the estimate is under the cap.

**A run, progress:** attempts done of total, by target; spend against the cap (a bar); errors by kind; **Stop** and **Resume**.

**A run, results.** It has a table and simple bars, but no chart library.

```
Model           Fully right      Fields right  Cost/attempt  Cost/fully right answer    Reasoning share  Median time
DeepSeek 1017   …% (…–… range)   …%            $…            $…                          …%               … s
DeepSeek 1214   …
GLM-5.3         …
```

- **Every cell opens "How this was worked out"** with the real numbers.
- **Breakdowns** follow by length bucket and by level, then the made-up answer rate, then a side-by-side of two chosen targets (1017 against 1214 by default).
- **At the bottom:** the at-scale block.
- **Buttons:** **Re-check**, **Re-price**, **Download CSV**.
- **A filterable list of attempts**, on its own tab, links to the proof views. Tabs, filters, the chosen pair and the open field are in the address, so a reload or Back keeps the place.

**The proof view** (one attempt):

```
┌ DeepSeek V4.1 Flash 1214 · cuad-042 (Distributor Agreement, 14 pages) · repeat 2 of 3 ── 9 of 10 fields right ┐
│ THE QUESTION                │ THE CONTRACT                          │ THE ANSWER                               │
│ Prompt p1 (open)            │ [PDF page 7 of 14]                    │ Field            Model    Expected  ✓/✗  │
│ 10 fields asked             │   green box: the expected clause      │ Agreement date   …        …         ✓    │
│ As of 2026-12-16            │   blue box: the model's quote         │ Notice deadline  …        …         ✗    │
│ Contract sent as text       │ ◀ page ▶   Open PDF                    │   Why: …                                 │
├─────────────────────────────┴───────────────────────────────────────┴──────────────────────────────────────────┤
│ COST   12,010 prompt tokens × $… per 1M = $…                                                                   │
│        2,304 completion tokens (1,870 of them reasoning) × $… per 1M = $…        Total for this attempt: $…    │
│ TIME   first token 2.1 s · total 41.7 s · finish: stop                                                         │
│ RAW    the model's answer (open) · its reasoning (open) · the request settings (open)                          │
└────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- Clicking an item row moves the PDF to that item's page and draws both boxes: green for the expected clause, blue for the model's quote. It opens on a page that has both when there is one. The page starts on the first item that isn't right.
- When the model's quote is not in the contract, the row says so.
- The deadline row also shows the expected calculation.
- The page ends with links to the same case's other repeats and to the compare view.

**The compare view:** one case, one column per target, one row per item. Each cell shows the answer and ✓/✗, and links to the proof view. The PDF viewer sits above it.

**The video pack panel** on the run page: **Write story angles**, the three angles with **Pick** buttons, and **Write pack** with the folder path shown (§4.13).

### 4.12 The PDF page viewer and the highlights

- **Page image:** an endpoint renders one page of a case's PDF to PNG with pypdfium2. It encodes the PNG itself with zlib, so no pillow is needed. Widths are 800, 1200 or 1600, and the screen asks for the narrowest one that is sharp enough. Images are cached in `tmp/pages/<suite>/<case>/`, named after the PDF's size and modification time.
- **Finding text:** the family's `locate` takes some text (the expected clause, or the model's quote). It returns the pages and the boxes of the matching words, one box per line, as fractions of the page as shown (crop box and rotation applied). It also returns the spans of the same text in `contract.txt`.
- **The matching rules** (`app/core/textmatch.py`, family-neutral):
  - Both sides are normalised one character at a time: lower case, curly quotes made straight, dashes evened out, ligatures split. **All whitespace** and soft hyphens are dropped.
  - CUAD's `<omitted>` splits a passage into pieces, and each piece is looked for on its own.
  - A piece not found whole is looked for by its first 60 characters. That match is marked `exact: false`, and the screen says only part was found.
  - A match may run over a page break; each page then gets its own `Location`.
  - On the 100 CUAD cases (measured 2026-12-18), every answer with clause text is found in the PDF: 1,362 passages in all, 1,317 of them exact. Only two passages, both in `cuad-007`, are found in the text alone.
- **The frontend** shows the image and draws the boxes over it: green for the expected clause, blue for the model's quote. There are page arrows, and **Open PDF** opens the file at `/files/…`.
- **When the PDF has no text layer, or the text is not found,** the viewer falls back to the contract text with the passage highlighted, and says so.
- **CUAD's clause columns** hold a list of passages. The viewer searches for each passage and shows the first page found.

### 4.13 The video pack: the link to Vision AI STD

- **Story angles:** a helper call through the lab's provider layer (GLM-5.3 on Bitdeer, a JSON answer checked by code, with a correction allowed since it is not a measurement) reads the findings and writes 3 angles. Each angle has a title, a one-line thesis, the findings it rests on (F ids) and what would prove it wrong. **Every number in an angle must appear in the findings.** The owner picks one. The call's usage and cost are saved with the angles.
- **Findings** are written by code, not by an LLM:
  - one fact per line, with its number, what it is compared with and the sample size, for example "1214 used … reasoning tokens per contract on average, 1017 used … (100 contracts × 3 runs)";
  - ranked by the size of the difference, each with an id (F1, F2, …) and the measure it came from;
  - then a fixed **Method** paragraph and the on-screen caveat line: "100 public contracts (CUAD), 3 runs per model, Bitdeer API, prices of <date>. Models may have seen these contracts."
- **Write pack** writes `~/VisionAIStdData/demo-lab/packs/<run id>/`:

  ```
  README.md          what the pack is, and how Vision AI STD's agents use it
  findings.md        the facts (F1, F2, …), Method, caveat line, credit line
  story.md           the chosen angle
  results.csv        one row per attempt
  examples.json      3 cases where the models disagree:
                       case, public PDF address, page, exact clause words,
                       right answer, each model's answer, the proof view's address
  examples.md        the same, readable
  ```

- **How the pack reaches the video** (no Vision AI STD code changes):
  - the owner or the visuals agent turns findings into claims and graphic suggestions in a project;
  - the evidence agent captures each example clause from its public PDF (`vision-evidence-capture pdf --url <address> --page <n>`);
  - the owner may screenshot the lab's proof view and add it to a footage mark (FTG-003);
  - the script follows the `vision-explainer-script` skill.

  Rendering proof images in the lab, and sending a pack into a project directly, are roadmap phase 4.

### 4.14 API

All under `/api/` of the lab's backend, reached through the lab's nginx. The rows built so far are final:
- health (CL-001);
- families, the import, tasks, suites and cases (CL-002);
- page images, locate and freeze (CL-003);
- prices, estimate, runs, progress, stop and resume (CL-004);
- self-test, the label fix, re-check, re-price, results, attempts with verdicts, one attempt, compare and the CSV (CL-005);
- three more fields on a price, for the screens (CL-006).

Story angles, pick and pack are settled in CL-008.

| Action | Endpoint |
|---|---|
| Health | `GET /health` |
| Families | `GET /families` |
| Start the CUAD import (download or read the folder, build the suite) | `POST /families/{family}/import/{importer}`, e.g. `/families/legal_contracts/import/cuad_v1` → 202 and the task; 409 with the running task's id; 404 for an unknown family or importer; 503 without the data folder |
| A task; recent tasks | `GET /tasks/{id}`; `GET /tasks?kind=&key=&limit=` (newest first, so a screen finds a running import after a reload) |
| Suites, one suite, freeze, self-test | `GET /suites`, `GET /suites/{id}`, `POST /suites/{id}/freeze` (→ the suite; 409 when already frozen or while its import runs), `POST /suites/{id}/selftest` (→ `{suite_id, suite_version, judge_version, passed, checks[{key, label, cases, caught, passed, failures}]}`; runs in a thread and saves nothing; 501 for a family with no judge; 503 without the data folder) |
| Cases (filters) and one case with its expected view | `GET /suites/{id}/cases?bucket=&quick=&item=&status=`, `GET /cases/{id}` (with its file addresses under `/files/`) |
| A PDF page image; locate text | `GET /cases/{id}/pages/{n}?width=800\|1200\|1600` (PNG, pages from 1; 404 for no such page, 422 for another width, 503 without the data folder); `POST /cases/{id}/locate` with `{"texts": [...]}` (1–50 texts of at most 20,000 characters) → one `{locations, text_spans, exact, found: pdf\|text\|none}` per text |
| Fix a label (owner, with a reason) | `PUT /cases/{id}/expected/{item}` with `{"status": "unlabelled", "reason": "…"}` (5–500 characters; the MVP allows `unlabelled` only, value edits come in CL-009) → the case. Frozen suites only: 409 for a draft ("fix a draft in `label_overrides.json` and import again") and for an item already unlabelled; 404 for an unknown case or item. Moves the suite's version on when a run used the current one (DATABASE.md, the version rule) |
| Prices: list, add, change, confirm | `GET /prices?provider=&model=` (each with `label`, `current`: the price in force today, UTC, and `default_target`: one of the five MVP models), `POST /prices` (201; 409 for a second price on the same date), `PUT /prices/{id}` (clears the confirmation; 409 when a run uses it), `POST /prices/{id}/confirm` |
| Estimate, create a run | `POST /runs/estimate` (the calculation and `refusals`, nothing created), `POST /runs` (201, created `running`; 409 with the refusals as a sentence; 422 for bad input; 503 without the data folder). Body: `suite_id`, `targets[{provider, model, settings}]`, `cases` (`"quick"`, `"all"` or case ids), `repeats` 1–5, `cap_usd`, `label`, `allow_unconfirmed_prices` |
| Runs, one run's progress | `GET /runs`, `GET /runs/{id}` (with `progress`: counts overall and per target, spend, cap, `possibly_billed_usd`, in flight, errors by kind, the stop sentence) |
| Stop, resume, re-check, re-price | `POST /runs/{id}/stop`, `/resume` (body optional: `cap_usd` not lower than the old cap, `retry_failed` for transport failures), `/recheck` (202 and the task; 409 with the running task; 503 without the data folder), `/reprice` (`{prices_on, allow_unconfirmed_prices}` → the run; 409 while running, or for a missing or unconfirmed price) |
| Results with calculations | `GET /runs/{id}/results?a=&b=` (every measure as `{value, formula, inputs, shown}`; the judging counts and messages; per target the groups, breakdowns, at-scale block and price; the pair block; 422 for a bad `a` or `b`) |
| Attempts (filters), one attempt with everything the proof view shows | `GET /runs/{id}/attempts?status=&model=&case_id=&passed=&result=&item=` (CL-004: status, tokens, cost, tries; CL-005 adds `case_key`, `judged`, `stale`, `passed`, `parse_failed`, `right`, `scored`, `format_problems` and each item's result; `result` finds attempts with an item of that result, `item` narrows it to one field). `GET /attempts/{id}`: the attempt with its cost calculation, answer, `reasoning_url`, settings and tries; the run, price, suite (prompt and as-of date) and case (files); the judgement (`stale`, right of scored); per item the expected entry, the verdict, and `locate` results for each expected passage and for the model's quote; the other repeats. 503 without the data folder |
| Compare one case | `GET /runs/{id}/cases/{case_id}` (the case; each target's attempts; per item the expected answer and each target's answer and result per repeat) |
| CSV | `GET /runs/{id}/attempts.csv` (`text/csv`, `run-<id>-attempts.csv`) |
| Story angles, pick, pack | `POST /runs/{id}/story-angles`, `POST /runs/{id}/story-pick`, `POST /runs/{id}/pack` |

**Background tasks** (the import, Re-check, story angles) are rows in the generic `task` table (§4.2) that the screens poll. They are not Vision AI STD's jobs, and they do not use the attempt worker: each is an asyncio task in the backend (`app/engine/tasks.py`), with at most one per `key`. A task left running when the backend stops is marked `interrupted` at the next start; the import is safe to start again. A failure's message is a readable sentence that says what to do; anything unexpected says "Unexpected error; see the backend log."

### 4.15 Conventions for every phase

- **Migrations:** `demo-lab/backend/app/db/migrations/versions/`, numbered from `0001`. Every schema change updates `demo-lab/DATABASE.md`.
- **API changes:** run `npm run gen:api` in `demo-lab/frontend` against the running lab backend.
- **Standard checks:**
  - `cd demo-lab/backend && uv run ruff check . && uv run ruff format --check . && uv run pytest`
  - `cd demo-lab/frontend && npm run lint && npm run typecheck`
  - `docker compose up --build -d` starts **both** apps healthy.
  - **Vision AI STD still works:** it opens on 5480, its health check passes, and nothing in `backend/`, `frontend/` or `motion/` changed except the sidebar link (CL-001).
- **Never** `docker compose down -v`: it deletes Vision AI STD's database volume.

---

## 5. Phase overview

**Progress snapshot:** Completed: CL-001, CL-002, CL-003 (test set frozen 2026-12-19), CL-004 (one-call check passed 2026-12-19), CL-005 (judge and results, 2026-12-19; the test set is at version 1.1 after 5 label fixes, and 4 more on 2026-12-27). In progress: CL-006, built and checked; **waiting for the owner to confirm the prices** at http://localhost:5490/prices. Next: CL-007.

| Phase | Title | Kind | Who | Depends on | Status |
|---|---|---|---|---|---|
| CL-001 | The Demo lab service | backend + frontend + compose | builder; **owner creates the data folder** | none | Completed |
| CL-002 | The engine's data and the legal family | backend | builder | CL-001 | Completed |
| CL-003 | Test set screens | frontend + page endpoints | builder; **owner approves the test set** | CL-002 | Completed |
| CL-004 | Provider, prices and the worker | backend | builder | CL-002 | Completed |
| CL-005 | Judging and results | backend | builder | CL-002 | Completed |
| CL-006 | Run screens and the proof view | frontend | builder; **owner confirms prices** | CL-003, CL-004, CL-005 | In Progress (waiting for the owner's price check) |
| CL-007 | Pilot and full run | **Owner** | owner (builder prepares) | CL-006 | Not Started |
| CL-008 | Story angles and the video pack | backend + frontend | builder; **owner picks the story** | CL-007 | Not Started |
| CL-009 | Fresh contract check (after the video) | backend + frontend | owner labels; builder | CL-008 | Not Started |
| CL-010 | Contract generator (after the video) | backend | builder | CL-008 | Not Started |

CL-003, CL-004 and CL-005 can be built at the same time once CL-002 is done.

```
CL-001 ── CL-002 ──┬── CL-003 ──┐
                   ├── CL-004 ──┼── CL-006 ── CL-007 ── CL-008 ──┬── CL-009
                   └── CL-005 ──┘                                 └── CL-010
```

**The complete flow, phase by phase:**

| Step | Phase |
|---|---|
| The service runs, and Vision's sidebar opens it | CL-001 |
| Contracts and their expected answers exist | CL-002 |
| The owner sees them and approves | CL-003 |
| Calls are made and recorded within a budget | CL-004 |
| Answers are judged and numbers worked out | CL-005 |
| The owner sees runs, results, the proof and the calculations | CL-006 |
| Real numbers | CL-007 |
| The story and the pack for the video | CL-008 |
| A clean check | CL-009 |
| Unlimited fresh contracts | CL-010 |

---

## 6. Phases

### CL-001 — The Demo lab service

**Status:** Completed (2026-12-17).

**Objective.** `demo-lab/` exists with a running backend and frontend, its own database and data folder, started with Vision AI STD and opened from Vision's sidebar. There are no features yet.

**Starting points.** §2.1, §4.1 and §4.15; Vision AI STD's `docker-compose.yml`, `docker-compose.files.yml`, `backend/Dockerfile`, `frontend/` (nginx and Vite setup) and `AppLayout.tsx`.

**Scope.**
- **`demo-lab/backend`:**
  - a FastAPI app, `GET /api/health`, and config from the environment (`DEMO_LAB_DB`, the data path, keys);
  - SQLAlchemy with aiosqlite in WAL mode, and Alembic with an empty first migration `0001` (CL-002 adds the tables);
  - the worker's start and stop hooks (empty);
  - the lab's own `core/outbound.py`, copying Vision's rules (§2.1), with a table of providers, each with its host and key variable;
  - the data-folder check: refuse to start file work when `.demo-lab-files` is missing, and say so in `/api/health`;
  - a Dockerfile with a non-root user and a health check; ruff and pytest set up.
- **`demo-lab/frontend`:**
  - Vite, React, Mantine, TanStack Query, `openapi-fetch`, React Router;
  - the app shell with its sidebar (Test sets, Runs, Prices, each saying "coming soon"), the backend status, the CUAD credit and a link back to Vision AI STD;
  - nginx that serves the app, forwards `/api/` to `demo-backend`, and serves `/files/` read-only;
  - `npm run gen:api` wired to the lab's backend.
- **`demo-lab/compose.yml`** with `demo-backend` and `demo-frontend` (§4.1), the DB volume `demo_lab_db` and the bind mount of `DEMO_LAB_DATA_DIR` with `create_host_path: false`.
- **The root `docker-compose.yml`** includes it, so `docker compose up` starts both apps. Planning decides the mechanism (`include:`, or `COMPOSE_FILE` in `.env`), keeping `docker-compose.files.yml` working.
- **`.env.example`** gets `DEMO_LAB_PORT` and `DEMO_LAB_DATA_DIR`, with comments.
- **Vision AI STD's sidebar:** a **Demo** item that opens the lab in a new tab. Planning decides how the frontend learns the address; the default is `http://localhost:5490`.
- **`demo-lab/README.md`** and an empty `demo-lab/DATABASE.md`.
- **Owner step:** create the data folder and its marker. The builder gives the commands:

  ```
  mkdir -p ~/VisionAIStdData/demo-lab
  touch ~/VisionAIStdData/demo-lab/.demo-lab-files
  ```

  Then add the two lines to `.env`.

**Out of scope.** Tables, families, model calls, real screens.

**Depends on.** Nothing.

**Done when.**
- `docker compose up --build -d` starts all of Vision AI STD's services and the lab's two, every one healthy.
- `http://localhost:5490` shows the lab's shell with the backend status green.
- Vision AI STD at 5480 works as before, and its **Demo** item opens the lab.
- Stopping the lab's services leaves Vision AI STD running.
- Without the marker file, the lab's health says the data folder is missing.
- The standard checks (§4.15) pass.

**Completion checklist.**
- [x] Backend skeleton, config, DB, Alembic `0001`, outbound copy, health
- [x] Frontend shell, nginx, `gen:api`
- [x] `demo-lab/compose.yml`, root include, `.env.example`
- [x] Vision sidebar link
- [x] README, DATABASE.md
- [x] Owner created the folder; standard checks

**Completion notes.** Completed 2026-12-17.

- **Planning decisions:**
  - **Compose (Q-C7):** the root `docker-compose.yml` has a top-level `include: [demo-lab/compose.yml]`. The root `.env` reaches the included file, and `docker-compose.files.yml` still applies through `COMPOSE_FILE`. `DEMO_LAB_DATA_DIR` is required (`:?`), so without it every `docker compose` command in the repository stops with "Set DEMO_LAB_DATA_DIR in .env".
  - **Sidebar address:** `frontend/src/components/AppLayout.tsx` builds `DEMO_LAB_URL` from the page's own protocol and host plus a fixed `DEMO_LAB_PORT = 5490`, and shows a **Demo ↗** `NavLink` (`component="a"`, `target="_blank"`). The lab's link back to Vision (`demo-lab/frontend/src/links.ts`, `VISION_URL`) works the same way with port 5480. A changed port must be edited in code too.
  - **Keys:** `demo-backend` gets only `BITDEEP_API_KEY`, by name under `environment:`. It has no `env_file`, so the other secrets in `.env` never reach the lab.
- **Services:**
  - `demo-backend` and `demo-frontend` share their own network, `demo_lab`. It reaches the internet but no Vision container.
  - The database volume is named explicitly: `demo_lab_db`, at `/db`.
  - Container settings: `DEMO_LAB_DB=/db/demo_lab.db`, `DEMO_LAB_DATA=/data` and `DEMO_LAB_DATA_HOST_DIR` (the Mac path, for messages).
  - `demo-frontend` is published on `127.0.0.1:${DEMO_LAB_PORT:-5490}`, and its nginx serves the data folder read-only at `/files/`. It allows GET only, refuses hidden files (the marker returns 403), and sends `nosniff`.
- **Health:**
  - `GET /api/health` returns `status`, `database{ok, journal_mode, foreign_keys, revision}`, `data_folder{ok, host_path, problem}` and `worker{running}`: 200 when `ok`, 503 when `degraded`.
  - `GET /api/health/live` returns `{ok: true}`. Docker's `HEALTHCHECK` (in `demo-lab/backend/Dockerfile`) uses it, so a missing marker leaves the container healthy and the screens can show the problem.
- **Backend modules:**
  - `app/core/config.py` (`LabConfig`, `get_config`, `env_value`);
  - `app/core/data_folder.py` (`MARKER = ".demo-lab-files"`, `data_folder_problem`, `require_data_folder`, `DataFolderUnavailable`, which returns 503);
  - `app/core/outbound.py` (`PROVIDERS`, `ProviderAuth`, `provider_for`, `auth_headers_for`, `request`, `download_to_file`, `OutboundError`);
  - `app/db/{base,types,session,models}.py`;
  - the migration `0001` (empty);
  - `app/engine/worker.py` (`start`, `stop`, `is_running`; nothing more yet);
  - `app/api/health.py`.
- **Different from the Scope:**
  - `outbound.py` copies only `request()` and a plain `download_to_file()` (no resume). Not copied: `upload`, `post_form` and the resume logic.
  - The health check lives in the Dockerfile, not in `compose.yml`.
  - Each file copied from Vision names its source in its first lines.
- **Frontend:**
  - `demo-lab/frontend` uses the same stack and versions as Vision's, without the markdown libraries.
  - Routes: `/` → `/runs`, plus `/suites`, `/runs` and `/prices`, each a `ComingSoonPage` that names the phase that builds it.
  - `DataFolderBanner` shows the problem and the commands that fix it.
  - `gen:api` reads `http://127.0.0.1:5490/api/openapi.json`.
- **Checks run:**
  - backend: ruff and pytest, 29 tests;
  - lab and Vision frontends: lint and typecheck;
  - all five services healthy, with `/api/health` OK on 5480 and 5490;
  - without the marker: 503 with the reason, while `live` stays 200;
  - `/files/` serves a text file and refuses the marker and POST;
  - stopping only the lab leaves Vision answering, and the lab comes back alone;
  - Vision's bundle contains the Demo link;
  - `gen:api` against the running lab leaves `schema.d.ts` unchanged.

---

### CL-002 — The engine's data and the legal family

**Status:** Completed 2026-12-17. Plan approved 2026-12-17.

**Objective.** The tables of §4.2, the family interface, and the `legal_contracts` family with its CUAD importer. The draft suite `contracts_cuad_v1` holds 100 cases with expected answers, readable through the API.

**Starting points.** §2.6, §4.2 to §4.5 and §4.14.

**Scope.**
- **Migration `0002`:** the six tables of §4.2, plus the task table if Planning chooses one (§4.14). Update `DATABASE.md`.
- **The family interface and registry** (§4.3), with the exact signatures settled in the plan.
- **`legal_contracts`:**
  - `items`, normalisers and the deadline calculation with its steps;
  - `expected_view`;
  - `estimate_units`;
  - the CUAD importer.
- **The CUAD importer** (a background task):
  - **Getting the files.** Download the CUAD v1 archive through the lab's outbound, then unpack it into `datasets/cuad_v1/`. Guard the unpacking: no paths outside the folder, size limits.
  - **If the source redirects** (outbound never follows redirects), the task fails with a clear message giving a one-line command. The owner or an agent runs it on the Mac to place the files in the folder, and the task then reads them from there.
  - **Planning decides** the source address (Zenodo record 4595826, or the Hugging Face files).
  - **Checking the files:** `master_clauses.csv` has 510 rows, and every row has a PDF and a text. The text comes from `full_contract_txt/`, or from `CUAD_v1.json` when the file is missing. Write `SOURCE.md`.
  - **Running it again** reuses files that are already there and complete.
  - **Measuring** characters, PDF pages and estimated tokens.
  - **Context limits:** confirm each model's context window from Bitdeer's documentation. Leave out contracts longer than the smallest window minus 20,000 tokens.
  - **Length buckets:** four buckets. Planning decides the edges after measuring; a starting guess is under 5K, 5–15K, 15–40K and over 40K tokens.
  - **Expected answers** by §4.4, with the review of every derived deadline.
  - **Choosing the 100**, with the seed recorded: about 50 with a renewal term and notice period labelled (as many derived deadlines as possible), about 50 with no renewal term, spread across the buckets. Leave out garbled texts (Planning decides the test).
  - **Quick tier:** 10 cases: 2 or 3 per bucket, at least 3 with a derived deadline and at least 3 with no renewal term.
  - **Storing each case:** `contract.txt` and `contract.pdf` copied into `suites/<key>/cases/<case>/`.
  - **The prompt** `p1`, saved on the suite.
- **Read endpoints:** families, suites, cases and one case with its expected view.

**Out of scope.** Screens. Model calls. Judging. Freezing (CL-003).

**Depends on.** CL-001.

**Done when.**
- The migration applies when the lab starts.
- The import runs to the end, or stops with the clear redirect message, after which the folder import works.
- Running the import again changes nothing.
- Building the suite twice with the same seed gives identical cases and answers.
- At least 30 cases have a derived deadline, or the notes say why there are fewer.
- pytest tests pass for: CUAD dates with the century rule, durations, splitting parties, and the deadline calculation (including a month-end case and a 29 February case).
- The standard checks pass.

**Completion checklist.**
- [x] Migration `0002`, `DATABASE.md`
- [x] Family interface and registry
- [x] `legal_contracts`: items, normalisers, deadline, expected view
- [x] CUAD importer: files, checks, measuring, buckets, answers, review, choosing, quick tier, prompt
- [x] Read endpoints, `gen:api`
- [x] Tests, standard checks

**Completion notes.**
- **The suite** `contracts_cuad_v1` (draft, version `1`, prompt `p1`, seed `20261216`, as-of 2026-12-16):
  - 100 cases: 42 with a derived deadline, 8 more that renew, 50 that do not renew;
  - by length: short 21, medium 28, long 31, very long 20;
  - quick tier: 10 cases (6 derived, 4 with no renewal; 3/3/2/2 by bucket);
  - `notice_deadline`: 42 derived, 50 `not_stated`, 8 unlabelled. Other items: see `GET /api/suites/1` (`statuses_by_item`).
- **What was used.** 510 CUAD rows, 480 usable. Left out: 27 with no date in the file name, 3 with unusable text (under 1,000 characters). No contract is too long. Two file names needed an alias (`FILE_ALIASES` in `cuad.py`; both are listed in `SOURCE.md`).
- **Source.** Zenodo record 4595826, pinned by size and md5. It serves the zip directly to the lab's User-Agent (curl's default User-Agent gets 403), so the curl fallback was not needed; it is tested with a fake redirect. Hugging Face redirects every file, so it is only used for each case's public `source_url`, which a browser follows.
- **Length buckets:** under 4K, 4K–10K, 10K–25K and over 25K estimated tokens, not the 5K/15K/40K first guess. All 510 contracts measured: median 8,286, p90 30,514, longest 84,553. With 5K/15K/40K, the top bucket held only 1 derived and 2 renewing contracts, and the 100 split 23/40/22/15 by bucket; with the final edges it holds 3 and 8, and the split is 21/28/31/20.
- **Unusable-text test:** under 1,000 characters, under 95% readable characters, or under 70% plain words. Only the length rule removes anything in CUAD.
- **Derived deadlines:** 66 candidates reviewed, 42 kept and 24 not (`data/deadline_review.json`). The usual reasons:
  - termination at any time, not tied to the end of the term (7);
  - a limited number of renewals in the clause, though CUAD's short answer has no count (5);
  - a notice to *renew* rather than to stop renewing, or renewal by written agreement;
  - a "within" window;
  - clauses that contradict themselves (ICORE's "sixty 90 days").
- **Context windows:** see Q-C4. The window for Qwen3.8 is an assumption.
- **Decided while building** (also in §4.4):
  - renewal dates are counted from the expiration date (Eₖ = E₀ + k·R);
  - the review's third condition, and the `problem` field;
  - several governing laws → `unlabelled` (3 cases);
  - fewer than 2 parties → `unlabelled`;
  - the 50-year bound on dates;
  - every `not_stated` and `unlabelled` entry carries a `reason`.
- **CUAD's own oddities left as labelled, for CL-003 and CL-005:**
  - `cuad-015` (Buffalo Wild Wings franchise form) lists the party "Franchisee", because the form leaves the franchisee blank. Such a label is fixed through `data/label_overrides.json` (§4.4, CL-003), with the owner's reason, before freezing.
- **Interface details** (§4.3):
  - `estimate_units` takes the suite as well, to count the suite's own prompt;
  - `FileCopy` can carry bytes as well as a source path.
- **Also built:**
  - `app/core/unpack.py`: guarded unzip;
  - `app/core/pdf.py`: page count and text-layer check with pypdfium2, for CL-003's page images too;
  - `app/engine/models.py`: the five models and their windows;
  - the generic `task` table and runner.
- **Checks run:**
  - backend: ruff and pytest, 239 tests (normalisers on every real CUAD variant; the deadline with month ends, 29 February and a deadline on the as-of date; expected answers; unsafe zips; the importer on a fake 18-row CUAD with download, redirect, wrong file and placed file; idempotency; the API with 404, 409 and `interrupted` after a restart);
  - frontend: lint and typecheck after `gen:api`;
  - migration `0002`: upgrade, `alembic check`, downgrade and upgrade again;
  - the real import in the container: 74 s. A second import said `unchanged`, with byte-identical API output and no file's mtime changed. After the governing-law fix, an import said `updated`, kept every case id, rewrote no file, and the next said `unchanged`;
  - three cases (`cuad-002`, `cuad-004`, `cuad-015`) checked by hand against the CSV row and the contract text. `contract.pdf` and `contract.txt` are byte-identical to CUAD's files;
  - Vision on 5480 healthy throughout.

---

### CL-003 — Test set screens

**Status:** Completed 2026-12-19. Plan approved 2026-12-18. Built and checked 2026-12-18; the owner checked 5 cases and froze the test set on 2026-12-19.

**Objective.** The owner can browse the 100 contracts, see each PDF with its expected answers and where they come from, read the prompt, and approve and freeze the test set.

**Starting points.** §4.11 (Test sets, a test set, one case), §4.12 and §4.14.

**Scope.**
- **Screens:** Test sets (with **Import CUAD** and the task's progress), a test set (with filters, the **Prompt** panel and **Approve and freeze**), and one case (the PDF viewer, the expected answers with sources, clause text and the deadline steps).
- **Backend:** the page-image endpoint; the locate endpoint (the family's `locate`, §4.12); freeze, which refuses unless the suite is `draft` and records `frozen_at`.
- **Owner checkpoint.** The owner opens 5 cases and checks their answers against the PDF, reads the prompt, then presses **Approve and freeze**. Changes go into §4.4 and the prompt before freezing.

**Out of scope.** Self-test (its button comes with CL-005's endpoint, in CL-006). Runs, prices, results. Editing labels (CL-009).

**Depends on.** CL-002.

**Done when.**
- Every address of these screens loads directly (a page reload works).
- For 5 cases, clicking each stated answer shows the right page with the clause boxed.
- For one case without a text layer, or with text that cannot be found, the text fallback shows.
- The deadline steps show for a derived case.
- Freezing works once and is refused the second time.
- The owner approved the test set (date in the notes).
- The standard checks pass.

**Completion checklist.**
- [x] Test sets, a test set, one case
- [x] Page-image and locate endpoints, viewer with boxes, text fallback
- [x] Prompt panel, import, freeze
- [x] Owner approval (standard checks pass)

**Completion notes.** Built 2026-12-18. The owner approved and froze `contracts_cuad_v1` on 2026-12-19 (`frozen_at` 2026-12-19T09:00:45Z), with no label fixes: `label_overrides.json` is empty, so the 100 cases are exactly as imported.

- **Planning decisions:**
  - **Label fixes before freezing (owner, 2026-12-18):** wrong CUAD labels are fixed through an override file in the importer (§4.4), not by editing the database. The editing screen stays in CL-009.
  - **Text matching:** whitespace is dropped entirely, CUAD's `<omitted>` pieces are matched one by one, and there is a 60-character prefix fallback (§4.12). This was measured on the real 100 before building.
  - **The `locate` interface:** it returns `LocateResult` (PDF locations and text spans) instead of `list[Location]`. `Location` gained `exact`. Both searches run in Python, so the text fallback uses the same normaliser.
  - **Page widths** are fixed at 800, 1200 and 1600, so the cache stays small.
  - **PNG encoding:** done with zlib, without pillow, which is not a dependency.
  - **The selected answer** is kept in the case address (`?item=…&passage=…`).
- **Backend:**
  - `app/core/textmatch.py`: `normalise_char`, `IndexedText`, `index_text`, `pieces`, `find`, `text_spans`, `PREFIX_CHARS`.
  - `app/core/pdf.py` gained `render_page_png`, `PageOutOfRange`, `pdf_text` (an LRU of 8, by size and mtime) and `char_boxes`, which uses loose char boxes joined into lines and follows the crop box and rotation.
  - `app/families/base.py`: `LocateResult`; `Location.exact`; `ExpectedEntry.fixed`; `locate` is now abstract.
  - `app/families/legal_contracts/locate.py`: the PDF and text indexes, each an LRU of 8.
  - `app/families/legal_contracts/overrides.py` (`LabelFix`, `parse_overrides`, `load_overrides`, `apply_fixes`, `OverrideError`) and `data/label_overrides.json` (empty). `CuadImporter.overrides` defaults to the file.
  - `app/api/cases.py`: `GET /api/cases/{id}/pages/{n}`, `POST /api/cases/{id}/locate`.
  - `app/api/suites.py`: `POST /api/suites/{id}/freeze`, and `ExpectedOut.fixed`.
  - No migration.
- **Frontend:**
  - `src/api/suites.ts`: hooks for suites, cases, locate, the import task (polled while it runs), import and freeze.
  - Pages: `src/pages/SuitesPage.tsx`, `SuitePage.tsx` and `CasePage.tsx`.
  - Components: `src/components/PdfViewer.tsx` (generic `highlights` of `{page, boxes, color}`, for CL-006), `TextFallback.tsx` and `StatusBadge.tsx`; plus `src/status.ts` and `src/format.ts`.
  - Routes: `/suites`, `/suites/:suiteId`, `/suites/:suiteId/cases/:caseId`.
- **Also changed:** the root `.gitignore` ignores every `data/` folder, so it now has an exception for `demo-lab/backend/app/families/legal_contracts/data/`. `deadline_review.json` had been force-added.
- **Different from the Scope:**
  - The case screen adds an **Expected answers by field** table and prev/next links between cases.
  - Each answer's passages can also be clicked one at a time.
- **Checks run:**
  - backend: ruff and pytest, 291 tests (52 new: text matching, locate on a two-page text PDF, page images, the endpoints, freezing, label fixes);
  - frontend: lint and typecheck after `gen:api`;
  - locate on all 1,362 passages of the real 100 cases took 14 s through the API, with 1,360 found in the PDF;
  - headless Chrome screenshots of `/suites`, `/suites/1`, a case with the governing law boxed (`cuad-002`), a derived deadline with its steps (`cuad-008`), and the text fallback (`cuad-007`, expiration date, passage 3);
  - a real re-import said `unchanged`, with `label_fixes` empty;
  - all five services healthy, with Vision on 5480 unchanged.
- **For the owner's checkpoint:** check `cuad-002`, `cuad-004` (derived deadline), `cuad-015` (very long; the "Franchisee" party), `cuad-008` (derived) and `cuad-019` (154 pages). Then press **Approve and freeze** on `/suites/1`. Send any wrong label with a reason, so it can go into `label_overrides.json` first.

---

### CL-004 — Provider, prices and the worker

**Status:** Completed 2026-12-19. Plan approved 2026-12-18. Built and checked 2026-12-18; the one-call check passed 2026-12-19, after the owner's freeze and OK.

**Objective.** Run a plan of targets × cases × repeats against Bitdeer safely, within a budget, and record everything in §4.6.

**Starting points.** §2.1 (the call and usage patterns), §4.6, §4.8, §4.9 and §4.14.

**Scope.**
- **The `bitdeer` provider** (§4.6) on the lab's outbound.
- **Prices:** the endpoints, plus filling the rows from Bitdeer's public page with the address and date. Rows stay unconfirmed until CL-006.
- **Estimate:** estimated prompt tokens × prices plus an output estimate per model. Planning decides the default output estimate; once a pilot exists, its averages are used. The calculation is returned with the result.
- **Creating a run:** it refuses when:
  - the suite is not frozen;
  - a target has no confirmed price (allowed with an explicit flag, for tests and the one-call check);
  - the estimate is over the cap.

  Creating a run creates its attempts (§4.9).
- **The worker** (§4.9): limits, budget stop, stop, resume, interrupted attempts after a restart, timeouts.
- **Recording** and the cost calculation on each attempt (§4.8).
- **Judging:** when CL-005 is present, a finished attempt is judged straight away. Otherwise it waits for **Re-check**.
- **The run progress endpoint.**

**Out of scope.** Judging logic. Screens. Providers other than Bitdeer.

**Depends on.** CL-002.

**Done when.**
- **Tests with a fake server:** pytest tests with the HTTP layer faked record correct attempts. The fake streams like Bitdeer: reasoning pieces, answer pieces, `usage` in the last piece, a 429 followed by success, and a stream that is cut off.
- **One-call check (owner, a few cents):** one real call per model on one short case. It records `usage`, and reasoning tokens for the reasoning models. It also confirms that 1214 exists under its id and that every model accepts `json_object`. The answers go to §7.
- Stopping a run halfway and resuming it gives no duplicates and no gaps.
- Restarting the lab's backend during a run marks the calls in flight `interrupted`, and the run resumes.
- A cap below the estimate refuses to start; a tiny cap stops the run with `stop_reason = "cap"`.
- The Bitdeer key appears in no row, file or log line the lab writes (checked with a search).
- The standard checks pass.

**Completion checklist.**
- [x] Bitdeer provider
- [x] Prices and their endpoints
- [x] Estimate and run creation with refusals
- [x] Worker: limits, budget, stop, resume, restart, timeouts
- [x] Recording and cost
- [x] Fake-server tests, key search and standard checks done; the one-call check passed (2026-12-19)

**Completion notes.** Built 2026-12-18. The one-call check passed 2026-12-19.

- **Owner decisions (2026-12-18):**
  - after a restart, a run waits for **Resume** (`stopped`, `restart`);
  - the one-call check waits for the freeze, with no `allow_draft` flag;
  - migration `0003` adds `attempt.tries` and `attempt.response_id`;
  - the builder sends the one-call check after the owner's OK.
- **Planning decisions:**
  - **Timeouts:** 600 s in all and 120 s idle.
  - **Limits:** 4 per model across runs, and 8 in all.
  - **Retries:** 3, after 2 s, 10 s and 30 s, or `Retry-After` up to 60 s.
  - **Output estimate:** 6,000 completion tokens until a pilot of at least 5 finished attempts exists.
  - **Order:** each repeat, then each case, then each target.
  - **Price:** fixed at creation, by date, as the target's `price_id`.
  - **`json_object`:** no automatic fallback (`settings.json_object = false` per target).
  - **Key safety:** error texts are scrubbed of the key before they are stored or logged.
  - All of these are written into §4.6, §4.8 and §4.9.
- **Prices (Q-C2):**
  - **Source:** read 2026-12-18 from Bitdeer's page (its data endpoint gives cents). Per 1M tokens, input / output / cached input:
    - 1017: $0.144 / $0.576 / $0.0029;
    - 1214: $0.10 / $0.40 / $0.002;
    - GLM-5.3: $0.63 / $1.98 / $0.117;
    - GLM-5.3 Flash: $0.0825 / $0.275 / $0.0165;
    - Qwen3.8 27B: $0.40 / $2.40 / $0.08;
    - Nemotron: $0.10 / $0.40 / $0.08.
  - **Discounts:** all but Nemotron are discounted (20–67%). Each row's note keeps the full price. At these prices, **1214 is cheaper per token than 1017**, because its discount is larger (67% against 52%); both have the same full price.
  - **Estimate on the real suite:** the full run (5 models × 100 × 3 = 1,500 calls) is estimated at $16.66 (worst case $33.56). The quick pilot (10 cases, 1 repeat) is $0.51.
- **Backend:**
  - `app/providers/`: `base.py` (`ChatResult`, `ProviderError`, `Provider`, `usage_counts`, `scrub_secrets`), `bitdeer.py` (copied from Vision's `llm.py`), `registry.py`.
  - `app/engine/`:
    - `pricing.py` (`price_for`, `cost_of`, `attempt_cost`, `call_usd`, `price_in_use`, `seed_prices`) and `price_list.py`;
    - `runs.py` (`estimate`, `create_run`, `stop_run`, `resume_run`, `progress`, `attempt_estimate_usd`, `possibly_billed_usd`, `STOP_MESSAGES`);
    - `attempts.py` (`run_attempt`);
    - `judging.py` (`judge_attempt`);
    - `worker.py` (`start`, `stop`, `poke`, `in_flight`, `recover_after_restart`, `Limits`).
  - `app/api/prices.py` and `app/api/runs.py`.
  - Also:
    - `LabConfig` gains `call_timeout_s`, `idle_timeout_s`, `target_calls` and `max_calls`;
    - `Family.judge_version` (default `"0"`);
    - `OPTIONAL_MODELS` (Nemotron) in `engine/models.py`;
    - the health check's `worker.in_flight`;
    - migration `0003`.
- **Different from the Scope:**
  - `GET /runs/{id}/attempts` is built here in a basic form, for the one-call check; CL-005 adds the verdicts.
  - Resume can raise the cap and re-send transport failures (`retry_failed`).
  - A missing data folder stops a run (`data_folder`).
- **Checks run:**
  - **Backend:** ruff and pytest, 359 tests, 68 of them new:
    - streams, errors and the request body;
    - the cost formula, prices by date, seeding and the endpoints;
    - the estimate, with a default and with a pilot;
    - every refusal and bad input;
    - recording: answer, reasoning file, cost, spend;
    - retries: 429, 5xx, 400, a cut-off stream;
    - the key: refused, and missing;
    - the limits per model and in all, a tiny cap, stop and resume with no gaps or duplicates (12 attempts, 12 calls);
    - a restart in the middle of a run, and a crash;
    - the judge hook;
    - a key search over the database, its WAL, the data folder and the logs.
  - **Migration `0003`:** upgrade, `alembic check`, downgrade and upgrade again.
  - **Frontend:** `gen:api`, lint and typecheck.
  - **The stack:** `docker compose up --build -d`, with all five services healthy. On the lab: revision `0003`, six prices seeded and unconfirmed, the worker running, no runs. Vision on 5480 is healthy, and nothing outside `demo-lab/` changed.
- **One-call check (2026-12-19, after the owner's freeze and OK in chat):** two runs on the real stack, 6 attempts, all `done`, no retries.
  - **Run 1** (run A): the five models × `cuad-049`, 1 repeat. Every model accepted `json_object` and answered with all ten fields. Every finish reason was `stop`. Recorded spend: $0.0267.

    | Model | Prompt | Completion (reasoning) | Time | Cost |
    |---|---|---|---|---|
    | 1017 | 3,032 | 6,480 (6,103) | 20.9 s | $0.00417 |
    | 1214 | 3,032 | 4,129 (3,775) | 14.0 s | $0.00195 |
    | GLM-5.3 | 2,995 | 2,384 (2,005) | 17.3 s | $0.00661 |
    | GLM-5.3 Flash | 2,995 | 1,405 (1,012) | 4.0 s | $0.00063 |
    | Qwen3.8 27B | 3,127 | 5,028 (4,597) | 65.5 s | $0.01332 |

  - **Run 2** (run B): Qwen3.8 × `cuad-019`, the longest case.
    - Its first call was in flight when `docker compose restart demo-backend` ran. The shutdown marked it `interrupted`, with a try entry of `possibly_billed` $0.048. At startup, the worker set the run to `stopped`/`restart` and spent nothing more.
    - **Resume** sent it again: 83,739 prompt tokens, of which 83,712 were cached, and 15,501 completion tokens (15,065 reasoning) in 231.7 s. The answer was JSON with all ten fields. Cost: $0.0439.
    - The attempt keeps both tries (interrupted, then the answer).
  - **Every cost recomputes exactly** from tokens × the target's price. Each run's spend equals the sum of its attempts.
  - **The raw `usage`** has `prompt_tokens_details.cached_tokens` and `completion_tokens_details.reasoning_tokens` from every model. A top-level `reasoning_tokens` is there for all but GLM-5.3 Flash, which also reports `created_cache_tokens` (2,304). That is kept in the raw usage only: Bitdeer lists no price for writing to the cache.
  - **Key search on the real stack:** 0 matches in `demo_lab.db`, its `-wal` and `-shm`, every file under `/data`, and 997 lines of `demo-backend` logs. The search ran inside the container, without printing the key.
  - **Spend:** $0.0706 recorded, plus at most $0.048 possibly billed for the interrupted call. The upper bound is $0.12 in all, against the $0.14 estimate given to the owner.
  - **Lessons for the pilot (CL-007):**
    - **Bitdeer caches prompts automatically.** The resent call got 83,712 of 83,739 prompt tokens at the cached price, because the interrupted call had just sent the same contract. Repeats of a contract within the cache's lifetime will cost less on input. That is the real price and is recorded as such. It changes cost only, never the answer. It is not tested on purpose (roadmap, phase 2).
    - **Qwen3.8 used 15,501 of the 16,000 `max_tokens`** on the longest contract. Long contracts may end with `length` (Q-C8).
    - **Completion tokens ranged from 1,405 to 15,501** against the default estimate of 6,000. Prompt tokens were 9–14% above the characters ÷ 4 estimate on the short contract (2,995–3,127 against 2,749), and the same on the long one (83,739 against 83,821). The pilot's mean replaces the default.
    - **The judge is not built yet** (CL-005). The 6 attempts wait for **Re-check**. *Re-checked in CL-005 on 2026-12-19: see its notes.*

---

### CL-005 — Judging and results

**Status:** Completed (2026-12-19)

**Objective.** Judge every attempt by code, with a why for each item, and work out every result together with its calculation.

**Starting points.** §4.4, §4.7, §4.10 and §4.14. The normalisers from CL-002: reuse them, don't write them twice.

**Scope.**
- **`legal_contracts.judge`** (§4.7), including the why templates and `judge_version`.
- **`selftest`** and its endpoint.
- **Re-check:** a run endpoint that judges every attempt again (free, no calls).
- **Results** (§4.10): every measure with its calculation; side by side for two targets; the at-scale numbers; the Wilson range; worked out when read.
- **Re-price.**
- **Endpoints** for attempts, one attempt (everything the proof view needs, including `locate` results for each item's expected clause and quote), compare, and the CSV.
- **Planning decides:** the jurisdiction alias list, and the party-name matching rule. *Settled: §4.4.*

**Out of scope.** Screens. An LLM judge.

**Depends on.** CL-002. Its tests use hand-made attempts, not real calls.

**Done when.**
- The self-test passes on the frozen suite, and every broken answer in §4.7 is caught, each with the right why.
- pytest tests pass for each normaliser, each item result and each why template.
- On a hand-made run with known numbers, every measure and its calculation match a hand calculation written in the test.
- Re-pricing changes the costs and nothing else.
- The standard checks pass.

**Completion checklist.**
- [x] Judge with the why templates, self-test
- [x] Re-check
- [x] Results with calculations, re-price
- [x] Attempt, compare and CSV endpoints
- [x] Tests, standard checks

**Completion notes.**
- **Owner decisions (2026-12-19):**
  - broken labels are fixed now, through a new endpoint (CD-22);
  - format is strict (CD-21).
- **Built** (all in `demo-lab/backend/`, no migration):
  - `families/legal_contracts/judge.py`: parsing, one comparer per value kind, the why templates, the quote check and `answer_key`. `judge_version` is `1`;
  - `selftest.py`: the true answers plus 10 kinds of broken answer;
  - `shown.py`: how values are shown, moved out of `family.py`;
  - `normalise.py`: the jurisdiction rules and `party_words_match` (§4.4);
  - the family's `judge`, `selftest` and `fix_label` (the deadline rule). The contract text is cached for the quote check.
  - `engine/judging.py`: the upsert, staleness, the Re-check task;
  - `engine/labels.py`: the label fix and the version rule;
  - `engine/measures.py` and `engine/results.py`: every measure as `{value, formula, inputs, shown}`;
  - `engine/runs.py`: `reprice_run`;
  - API:
    - the self-test, label fix, Re-check and Re-price;
    - results, compare and the CSV (`api/results.py`), and one attempt (`api/attempts.py`);
    - verdicts and the filters `case_id`, `passed`, `result` and `item` on the attempts list.
  - **Also changed:**
    - new runs record `priced_on` on each target (DATABASE.md);
    - a frozen suite's import no longer compares `version`, so after label fixes that are also in `label_overrides.json`, Import again still says "nothing changed" (`engine/suites.py`).
- **Label fixes:**

  | Case | Item | Why |
  |---|---|---|
  | `cuad-027` | governing law | CUAD's answer is the redaction "[* * *]" |
  | `cuad-057` | governing law | two governing-law clauses, Illinois and Delaware |
  | `cuad-037` | parties | one entry is a sentence ("Each of the MG Capital Parties and the Company are referred to herein as a 'Party'…") |
  | `cuad-053` | parties | one entry lists defined short names, and another runs words together ("SMBCNikko Securities Inc.") |
  | `cuad-083` | parties | two entries are lists of defined short names |

  - All 5 were marked `unlabelled` through the endpoint on 2026-12-19. The suite is now at **version 1.1**: the one-call check's runs used version 1.
  - The same 5 are in `label_overrides.json`. Import again on the real stack said "nothing changed", with the 5 fixes applied and none unused.
- **Found while scanning the suite (Q-C9; settled in CL-006):**
  - **4 more cases have party entries that are not names**, so a right answer scores "Missing party":
    - `cuad-046`: "Transporter and Shipper shall collectively be referred to herein as the "Parties".";
    - `cuad-054`: `"FRANCHISOR")`, a fragment of Pretzel Time's defined term;
    - `cuad-072`: "Each Party or any of its Affiliates providing services hereunder", and the same with "receiving";
    - `cuad-088`: 'Individually as "Party" and collectively as "Parties"'.
  - **The cause:** the importer's party filter drops "referred to as" but not "referred to herein as". It is not changed, because the suite is frozen.
  - **Checked and harmless:**
    - 11 more long or odd entries contain the real name, which matches by whole words: cuad-003, 007, 009, 055, 069, 073, 091, 098, and "Customer" in cuad-078, which never names the customer;
    - "British Columbia, Canada", "Ontario, Canada" and "England and Wales, UK" are handled by the trailing-country rule.
- **Checks run:**
  - **backend:** ruff, and 473 pytest tests. These include:
    - the judge: 63 tests on real answers from cuad-049 and cuad-019, each kind and result, format problems, parsing and quotes;
    - the self-test, and a broken judge that fails it;
    - Re-check and Re-price: costs change and nothing else;
    - label fixes: drafts refused, the deadline rule, the version rule, "Owner fix";
    - results on a hand-made run of 2 targets × 4 cases × 3 repeats, every measure against a hand calculation in the test, with a failed attempt, a cut-off parse failure, an unjudged attempt and a possibly-billed try;
    - 1,500 attempts read in under 1 s;
    - one attempt with locate on a PDF, compare, the CSV and the filters.
  - **frontend:** `gen:api`, lint, typecheck.
  - **stack:** `docker compose up --build -d` healthy; Vision on 5480 healthy.
- **On the real stack** (no model calls, no spend):
  - **Self-test on `contracts_cuad_v1`:** passed in 0.1 s. The true answers were 100/100. Broken answers caught, out of the cases each applied to:
    - date moved 93/93, yes/no swapped 100/100, other jurisdiction 85/85;
    - renewal doubled 50/50, notice changed 50/50, party removed 97/97;
    - made up 53/53, removed 100/100, date in the wrong form 93/93, invalid JSON 100/100.
  - **Re-check of runs 1 and 2** matched the hand-worked verdicts:
    - run 1: all 5 models fully right on `cuad-049` (9 of 9; expiration date skipped);
    - run 2: Qwen3.8 8 of 10 on `cuad-019`. Termination for convenience and cap on liability are wrong: "The model said No; the expected answer is Yes."
  - **Run 1's results, checked by hand:**
    - the targets' spends add up to $0.026683, CL-004's $0.0267;
    - each passed rate is 1 ÷ 1, with the Wilson range 20.7%–100%;
    - consistency says it needs 2 repeats;
    - the pair defaults to 1017 against 1214;
    - the message says the run was sent with version 1 and its answers are judged against 1.1.
  - **`GET /attempts/6`:** every expected passage and every quote was found in the PDF, on its page.
    - Qwen3.8's quote for termination for convenience is on page 23; CUAD's passage is on page 37.
    - Its cap-on-liability quote is on page 22, one of CUAD's three passages, yet it said No.
    - The first call took 1.04 s (the PDF parsed once), later ones 0.11–0.15 s.
  - **The CSV:** run 2 downloads with 61 columns.
- **Lessons:**
  - **The self-test proves the judge against the labels; it cannot find a wrong label.** The spot-checks in CL-007 are still needed.
  - **"1 year" against "12 months" needed a same-months rule**, besides same-days (§4.4).

---

### CL-006 — Run screens and the proof view

**Status:** In Progress (built and checked 2026-12-27; waiting for the owner to confirm the prices)

**Objective.** The owner can confirm prices, start and watch a run, read the results, and open the proof of any answer, with every number's calculation.

**Starting points.** §4.11 (Prices, Runs, a run, the proof view, the compare view) and §4.14. The PDF viewer from CL-003 is reused.

**Scope.**
- **Prices:** the table, editing, **Confirm**, source links.
- **Runs:** the list; **New run** with **Estimate**, its calculation and the refusal reasons; **Start**.
- **The run page:**
  - progress, **Stop** and **Resume**;
  - the results table with simple bars;
  - every cell's calculation panel, the breakdowns, the side-by-side, the at-scale block;
  - **Re-check**, **Re-price**, **Download CSV**;
  - the attempts list with filters.
- **The proof view** and **the compare view.**
- **Self-test** on the test set screen.
- **Owner checkpoint:** the owner confirms the prices.

**Out of scope.** Story angles and the pack (CL-008). Label editing (CL-009).

**Depends on.** CL-003, CL-004, CL-005.

**Done when.**
- **Every screen with fake data:** with a run of hand-made attempts (or the real one-call check from CL-004), every screen in this phase shows the right figures:
  - the proof view's cost line equals the attempt's saved calculation;
  - every calculation panel adds up.
- **Every address loads directly.**
- **The proof view, checked by hand on 3 attempts:**
  - the PDF page and boxes match each item;
  - the why matches the expected and given answers;
  - the cost line matches the tokens × prices.
- The owner confirmed the prices (date in the notes).
- The standard checks pass.

**Completion checklist.**
- [x] Prices screen and confirmation
- [x] Runs, New run, estimate
- [x] Run page: progress, results, calculations, breakdowns, attempts
- [x] Proof view, compare view, self-test button
- [ ] Owner confirms prices (standard checks: pass)

**Completion notes.**

- **Backend** (no migration):
  - `app/api/prices.py`: `PriceOut` gains `label`, `current` and `default_target`.
  - `app/engine/price_list.py`: two new dated rows, added unconfirmed at the next start. The old rows stay, because run 1 uses 1214's.

    | Model | Valid from | Input | Output | Cached input | Before |
    |---|---|---|---|---|---|
    | DeepSeek V4.1 Flash 1214 | 2026-12-27 | $0.09 | $0.36 | $0.0018 | $0.10 / $0.40 / $0.002 |
    | GLM-5.4 | 2026-12-27 | $1.12 | $4.40 | $0.18 | $1.40 / $4.40 / $0.18 |

- **Frontend** (`demo-lab/frontend/src`):
  - API: `api/prices.ts`, `api/runs.ts`, `api/tasks.ts` (`useLatestTask`, now also used by the import) and `api/client.ts` (`errorText`, `fail`).
  - Pages: `PricesPage`, `RunsPage`, `RunPage`, `AttemptPage`, `ComparePage`, and `pages/runs/` (`NewRunPanel`, `ProgressCard`, `RunActions`, `ResultsTab`, `AttemptsTab`). `SuitePage` has the **Self-test** panel. `ComingSoonPage` is deleted.
  - Components: `Calculation` (a number that opens "How this was worked out"), `Bar`, `CaseViewer` (PDF or text, shared by the case, proof and compare screens), `ResultMark`, `RunStatusBadge`, `TaskState`, `ExpectedDetail`, `Crumbs`.
- **How it behaves:**
  - **Nothing is recalculated in the browser.** Every number, formula and input comes from the API. `format.ts` rounds the same way as `engine/measures.py`.
  - **Polling:** progress every 2 s and results every 10 s (every 2 s until the first answer) while a run is running or stopping, then it stops.
  - **The cap:** when the spend passes the cap, the run page says why (calls already in flight were allowed to finish, §4.9).
  - **Resume** refuses a cap below the current one and keeps the typed number on screen.
- **Q-C9:** `parties` is `unlabelled` on `cuad-046`, `cuad-054`, `cuad-072` and `cuad-088`, in the database and in `label_overrides.json`. The suite is still at 1.1, and runs 1 and 2 need no Re-check. The self-test passed on the real suite afterwards.
- **Checks run** (no model calls, no spend):
  - **Standard:** ruff, 475 pytest tests; frontend lint, typecheck and build.
  - **With fake data**, on a temporary database with a fake Bitdeer, driven by a browser script (30 checks):
    - confirm, edit and add prices; estimate; refusals for an unconfirmed price and for the cap;
    - start, stop, resume, stop at the cap, send failed calls again;
    - Re-check, Re-price, CSV, filters, self-test;
    - all 112 numbers on CL-005's hand-worked run appear in their own calculation line.
  - **Every address** opens directly (24 tried, about 1.2 s each, including a run of 1,500 attempts). A wrong id gives a sentence.
  - **The proof view by hand on 3 real attempts:** boxes on the right clauses, every why matches the two answers, and each cost equals tokens × price:

    | Attempt | Model and case | Cost |
    |---|---|---|
    | 6 | Qwen3.8 27B, `cuad-019` | $0.04391016 |
    | 1 | DeepSeek 1017, `cuad-049` | $0.004169088 |
    | 2 | DeepSeek 1214, `cuad-049` | $0.0019548 |

  - **Vision AI STD** on 5480 is healthy and was not restarted.
- **For CL-007:**
  - **New run** starts with five models and 3 repeats, so for the pilot untick three models and choose 1 repeat.
  - **Estimates on 2026-12-27:** the pilot (20 calls) $0.09; the full run (1,500 calls) $16.54, at most $33.32.
  - **A label to look at in the spot-check:** on `cuad-019`, the clause CUAD marks for termination for convenience (page 37) is in a blank form attached to the contract ("[Party]", "[CERES/IGER]"). Qwen3.8 answered from the contract itself, so its "wrong" there is debatable.

---

### CL-007 — Pilot and full run (Owner)

**Status:** Not Started

**Objective.** Real numbers for the video, checked by the owner in the proof view.

**Steps.** All of these are in the lab. The builder stands by to fix problems.

1. **Pilot:** quick tier, 1017 and 1214, 1 repeat. Look at the results and several proof views. The builder fixes whatever breaks.
2. **Spot-check (about 15 minutes):** open 10 item results marked wrong, made up or missed, picked across models from the attempts list. For each one, decide from the proof view:
   - a real model mistake;
   - a wrong CUAD label;
   - a judge bug.

   Judge bugs are fixed, then **Re-check** (free). Wrong labels are noted for the builder, who marks them `unlabelled` with a reason through `PUT /cases/{id}/expected/{item}` (built in CL-005), adds the same fix to `label_overrides.json`, and presses Re-check. The screen for it comes in CL-009.
3. **Versions:** the suite is frozen (CL-003), and at version 1.1 after CL-005's fixes. A fix moves the version on only when a run has used the current one (CD-22). Fixes after the pilot make 1.2, and the pilot is re-checked against it. Fixes made before the full run share that version, so the full run uses one version.
4. **Full run:** 5 models × 100 cases × 3 repeats = 1,500 calls, cap $50. Raise the cap only if the estimate needs it, and only with the owner's go-ahead.
5. **Second spot-check** of 10 failures on the full run.

**Depends on.** CL-006.

**Done when.**
- The full run is done, or stopped with the reason written down.
- Both spot-checks are in the notes, with how many of each kind.
- The total spend is in the notes.

**Completion checklist.**
- [ ] Pilot and fixes
- [ ] First spot-check
- [ ] Full run
- [ ] Second spot-check

**Completion notes.** —

---

### CL-008 — Story angles and the video pack

**Status:** Not Started

**Objective.** From a finished run, three story angles for the owner to pick from, and the pack in the folder that Vision AI STD's agents read.

**Starting points.** §4.13 and §4.14, the `vision-explainer-script` skill, and the evidence capture tool's `pdf` command.

**Scope.**
- **Findings** written by code.
- **The story-angles helper call** with its number check.
- **`pick_examples`** for `legal_contracts`.
- **On the run page:** the angles, **Pick**, and **Write pack** (the folder of §4.13, with its `README.md`).
- **A trial hand-over:** the owner, or an agent working from the pack's README, creates the first claims and graphic suggestions in a Vision AI STD project from it. Anything unclear goes back into the README.

**Out of scope.** Writing the script. Any change to Vision AI STD. Rendering proof images (roadmap phase 4).

**Depends on.** CL-007.

**Done when.**
- The pack exists.
- Code confirms that each example's clause is on the stated page.
- The angles pass the number check.
- The owner picked an angle.
- The trial hand-over worked from the README alone.
- The standard checks pass.

**Completion checklist.**
- [ ] Findings
- [ ] Story angles with the number check, pick
- [ ] Examples, pack folder and README
- [ ] Trial hand-over, standard checks

**Completion notes.** —

---

### CL-009 — Fresh contract check (after the video)

**Status:** Not Started

**Objective.** A clean accuracy number, on contracts the models cannot have seen, and a screen for confirming and fixing expected answers.

**Scope.**
- **Label editing on the one-case screen.** The owner can:
  - confirm a pre-filled answer;
  - change it, with a reason;
  - mark it `unlabelled`.

  Every change is kept in `label_notes`. Changes to a frozen suite make a new version, as in CL-007.
- **A new importer, `edgar_fresh`, for `legal_contracts`:** the agent finds 10 recent SEC EDGAR Exhibit 10 contracts, filed in the last 3–4 months: SaaS or subscription, supply, and services contracts, each with renewal terms. It adds the text, a PDF and the filing address.
- **Pre-filling:** a model that is **not** being tested pre-fills the answers with quotes. The owner confirms or fixes each one on the new screen (about 1–2 hours).
- **The suite:** `contracts_edgar_fresh_v1`.
- **The comparison:** run all the models. A screen compares two runs: CUAD against fresh, and whether the ranking held.

**Depends on.** CL-008.

**Done when.**
- 10 confirmed cases exist.
- The run is done.
- The comparison shows on screen.

**Completion notes.** —

---

### CL-010 — Contract generator (after the video)

**Status:** Not Started

**Objective.** As many fresh contracts as needed, with known answers, at chosen lengths, shown in the same screens.

**Scope.** A new importer, `generated`, for `legal_contracts`:
- **Facts first:** the facts come from a seed (parties, dates, term, renewal, notice period, liability cap, payment terms, governing law).
- **Clause library:** several wordings per clause. An LLM writes them once and the owner skims them once. **Code inserts every fact; the LLM never writes one.**
- **Padding:** contracts are padded to length with open standard terms (Common Paper, CC BY 4.0), schedules and exhibits. Key clauses are placed at chosen depths.
- **Traps** in about a third of the contracts:
  - an amendment at the end that changes the term
  - a missing field
  - an effective date that differs from the signing date
  - a term defined in another section
- **Output:** text and a PDF with a text layer. Page images and scans belong to roadmap phase 2.
- **Self-check:** after building, every fact is found in the text where intended.
- **The suite:** `contracts_gen_v1`, 120 cases: 30 each at 3, 10, 30 and 80 pages.
- **Labels:** the expected answers come from the generator, and the case screen shows "generated" as their source.

**Depends on.** CL-008.

**Done when.**
- Two builds with the same seed are identical.
- The self-check passes.
- A run on the suite works end to end in the screens.
- The comparison covers the CUAD, fresh and generated runs.

**Completion notes.** —

---

## 7. Open questions and risks

### 7.1 Open questions

| ID | Question | Default until answered |
|---|---|---|
| Q-C1 | Is 1214 on Bitdeer as `deepseek-ai/DeepSeek-V4.1-Flash-1214`? | The owner says yes, and Artificial Analysis lists it on Bitdeer (read 2026-12-17). Bitdeer's catalog still does not, but its price page does, under that id (read 2026-12-18). **Settled (CL-004, 2026-12-19):** it answers under that id. |
| Q-C2 | Bitdeer's price for each model | **Filled in CL-004** (read 2026-12-18), and read again in CL-006 (2026-12-27: DeepSeek 1214 and GLM-5.4 had changed). The owner confirms them on the Prices screen. |
| Q-C3 | Does every model accept `response_format: json_object`? | **Settled (CL-004, 2026-12-19):** yes. All five accepted it and answered in JSON with all ten fields, so every target keeps `json_object`. |
| Q-C4 | Each model's context window on Bitdeer | **Partly settled (CL-002):** Bitdeer's own pages give no windows (developers.bitdeer.ai, read 2026-12-17). Artificial Analysis's Bitdeer page (artificialanalysis.ai/providers/bitdeer) gives 1M tokens for DeepSeek V4.1 Flash 1017 and 1214, GLM-5.3 and GLM-5.3 Flash. **Qwen3.8 27B is not listed: 131,072 is assumed.** So contracts over 111,072 estimated tokens are left out (none are: the longest CUAD contract is about 84,553). **CL-004's one-call check (2026-12-19)** sent the longest contract (`cuad-019`) to Qwen3.8: 83,739 prompt tokens and 15,501 completion tokens (99,240 in all) were accepted. So every contract in the suite fits. The full window is still unconfirmed, and 131,072 stays assumed. The figures are in `app/engine/models.py` and the suite's `settings.context_windows`. |
| Q-C5 | Which video gets the results? | The follow-up to the DeepSeek 1214 short. |
| Q-C6 | The lab's port and data folder | `5490` and `~/VisionAIStdData/demo-lab/`. |
| Q-C7 | Does the root compose include the lab, or does `.env` list its compose file? | **Settled (CL-001):** the root `docker-compose.yml` has `include: [demo-lab/compose.yml]`. |
| Q-C8 | Is `max_tokens` 16,000 enough for long contracts? | Qwen3.8 used 15,501 of the 16,000 (15,065 of them reasoning) on `cuad-019` in CL-004's one-call check, and still finished with `stop`. **Kept at 16,000 (CD-11).** An answer that ends with `length` is recorded as such. The pilot (CL-007) shows how often that happens, and the owner decides before the full run whether to raise it for every model. |
| Q-C9 | Four more cases have party entries that are not names (`cuad-046`, `cuad-054`, `cuad-072`, `cuad-088`; CL-005's notes). Mark their parties `unlabelled`, as with the five fixed in CL-005? | **Settled (CL-006, 2026-12-27):** the owner chose to mark them `unlabelled`. Applied on the real stack and in `label_overrides.json`; the suite stays at 1.1. |

### 7.2 Risks

- **Contamination.** Accuracy will be flattering. Put the caveat on screen; CL-009 fixes it.
- **Label errors in CUAD.** Caught by the spot-checks and marked `unlabelled` with a reason.
- **1017 and 1214 may come out the same.** That is still a finding ("on document work the bill doesn't change"), and the other models give contrast. Pick the story after the data.
- **Provider.** Bitdeer may serve a model differently from its maker's own API, for example quantised. Name the provider on screen.
- **Prices change.** The price table is dated, and runs can be re-priced.
- **Breaking Vision AI STD while wiring compose.** The standard checks require Vision AI STD to start and work after every phase. Never `docker compose down -v`.
- **Copied code drifting** (the outbound rules, the stream reading). Each copy names its source in a comment. A fix to one is checked against the other.
- **Licence.** CUAD is CC BY 4.0, so credit it (CD-20). The contracts are public SEC filings.
- **YouTube.** A legal topic: frame it as document-processing cost, not legal advice, and present it on camera yourself.
- **Spend.** The budget cap, the estimate before every run, and the pilot before the full run.

---

## Appendix A: Progress log

| Date | Phase | Event | Notes |
|---|---|---|---|
| 2026-12-16 | — | Document written | As a standalone command-line tool. |
| 2026-12-17 | — | Revised | Moved into the app, with screens for the proof and the calculations. |
| 2026-12-17 | — | Revised | Made a separate service in this repository (`demo-lab/`): own backend, frontend, database and containers; the same tables for every task family; linked to Vision AI STD only by a sidebar link and the video pack. Phases renumbered CL-001 to CL-010. |
| 2026-12-17 | CL-001 | Started | Plan approved. Built the backend, frontend, compose include and sidebar link; backend and frontend checks pass. Waiting for the owner step. |
| 2026-12-17 | CL-001 | Completed | Owner created the data folder and the `.env` lines; every Done-when check passed on the running stack. |
| 2026-12-17 | CL-002 | Started | Plan approved, with two owner decisions: a contract that renews only a limited number of times gets `notice_deadline` unlabelled, and a contract that does not renew expects `null`. |
| 2026-12-17 | CL-002 | Completed | Draft suite `contracts_cuad_v1` built from the real CUAD download: 100 cases, 42 derived deadlines, quick tier of 10. Qwen3.8's context window is assumed (131,072) until CL-004's one-call check. |
| 2026-12-18 | CL-003 | Started | Plan approved, with one owner decision: wrong labels before freezing are fixed through `label_overrides.json`. Screens, page images, locate and freeze built; 291 backend tests pass. Waiting for the owner to check 5 cases and freeze. |
| 2026-12-18 | CL-004 | Started | Plan approved, with four owner decisions: Resume after a restart, the one-call check after the freeze, migration `0003` (`tries`, `response_id`), and the builder sends the check. Provider, prices, estimate, runs and worker built; 359 backend tests pass. Prices read from Bitdeer's page. Waiting for the freeze, then the one-call check. |
| 2026-12-19 | CL-003 | Completed | Owner checked 5 cases and pressed **Approve and freeze**; `contracts_cuad_v1` frozen with no label fixes. |
| 2026-12-19 | CL-004 | Completed | One-call check, after the owner's OK: 6 real calls, all done. 1214 answers under its id; all five accept `json_object`; costs recompute exactly; Qwen3.8 took the longest contract; restart and Resume worked on the real stack; key search 0. Spent $0.07 (plus at most $0.05 possibly billed). New Q-C8: `max_tokens` headroom on long contracts. |
| 2026-12-19 | CL-005 | Started | Plan approved, with two owner decisions: fix broken labels now through a new endpoint (CD-22), and strict format (CD-21). |
| 2026-12-19 | CL-005 | Completed | Judge, self-test, Re-check, Re-price, results with calculations, compare, CSV and the proof view's attempt built; 473 backend tests pass. On the real stack the self-test passed on all 100 cases, 5 labels were fixed (suite version 1.1), and Re-check of the one-call check matched the hand-worked verdicts. No model calls. New Q-C9: 4 more party labels for the owner. |
| 2026-12-27 | CL-006 | Started | Plan approved, with one owner decision: the 4 party labels of Q-C9 become not scored. Prices, Runs, run page, proof view, compare view and self-test built and checked with fake data and on 3 real attempts; 475 backend tests pass. Two Bitdeer prices had changed and got new rows. No model calls. Waiting for the owner to confirm the prices. |
