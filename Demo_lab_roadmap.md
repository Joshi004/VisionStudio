# Demo Lab Roadmap

**In one line:** the Demo lab is a separate service in this repository (`demo-lab/`). It measures what real AI jobs cost with each model, checks every answer, shows the proof for every answer, and turns the results into videos, public data pages and paid client audits.

- **History:**
  - 2026-12-16: written from a discussion with the owner.
  - 2026-12-17: the MVP became a separate service in the same repository, with its own backend, frontend, database and containers, built to grow across industries and kinds of model.
- **Phase 1 (the MVP)** is specified in detail in `Demo_lab_mvp_implementation_phases.md`. Every later phase is described here at a high level. When a phase starts, it gets its own implementation document in the same style. Phase ids continue from the MVP: CL-011, CL-012, …
- **The channel strategy** behind this is in `reports/Techsergy YouTube channel strategy.md`.

---

## 1. Why build it

- **The channel promise:** "How AI models really work, and what they really cost, so you choose the right one."
- **The lane:** cost per completed task. Few channels measure it. It is what Techsergy sells, and it draws managers and engineers who buy, not only hobbyists.
- **One engine, three uses:**

  | Use | What it gives |
  |---|---|
  | Videos | numbers nobody else has, from the same tests every time, with proof on screen |
  | Public data pages and a calculator | trust, and a reason to come back |
  | Paid audits | the same engine run on a client's own task |

  "Every company's task is different" is answered by the audit, not by the public tests.

---

## 2. The shape: a separate service in the same repository

```
vision-ai-std/  (one repository, one git history, one push)
├── backend/  frontend/  motion/     Vision AI STD: makes the videos             → localhost:5480
└── demo-lab/
    ├── backend/                     API, worker, providers, task families,
    │                                its own SQLite database and migrations
    └── frontend/                    test sets, runs, results, proof views        → localhost:5490
```

| | Shared with Vision AI STD | Its own |
|---|---|---|
| Repository and git | yes | |
| `.env` (keys) | yes | |
| Data folder on the Mac | the parent `~/VisionAIStdData/` | its subfolder `demo-lab/` |
| Backend, frontend, containers | | yes |
| Database and migrations | | yes |
| Code | nothing imported either way | yes |

**How the two talk:**
- **Now:** a **Demo** link in Vision's sidebar, and the **video pack** folder the lab writes and Vision's agents read.
- **Later (phase 4):** Vision attaches a lab run to a project through the lab's API.

**Why separate:**
- **It is a different job.** Vision makes videos; the lab produces measurements.
- **It grows sideways.** New industries and kinds of model must not touch the studio's schema.
- **Different data.** A run is thousands of rows with long text, so it gets its own backups and migrations.
- **Client data for audits** stays isolated.
- **It can leave home.** If it becomes a Techsergy product, `demo-lab/` moves to its own repository, or is deployed on its own, with little change.

---

## 3. Built to grow: task families

The database has **no industry-specific tables or columns**. The same tables serve everything:

| Table | Holds |
|---|---|
| `suite` | a versioned, frozen test set of one task family |
| `test_case` | one thing to test: its inputs (text, PDF, images…) and expected answers as JSON |
| `price` | a dated price per unit: tokens now; images, seconds, characters, GPU hours later |
| `run` | which models (targets), which cases, repeats, budget |
| `attempt` | one call: what came back, usage, cost, time, generated files |
| `judgement` | the verdicts, each with its why, from a judge: code now; an LLM or a person later |

A **task family** is a folder of code in `demo-lab/backend/app/families/`. It says:
- what is asked;
- how a request is built;
- how answers are judged, and why;
- where proof is found in the input;
- how test sets are imported.

The screens show whatever a family returns, so a new family needs no new screens for the basics.

| Family | Input → output | Judged by | Phase |
|---|---|---|---|
| `legal_contracts` | contract text → key terms as JSON | code | 1 |
| `legal_contracts` (as images, scans) | page images → JSON | code | 2 |
| `support_routing`, `invoices`, `text_to_sql` | text or documents → labels, fields, SQL | code | 8 |
| `medical_records` (synthetic) | records → fields | code | 8 |
| `speech_to_text` | audio → transcript | code (word error rate) | 8 |
| `image_generation` | prompt → image | a person (with an LLM's first pass) | 8 |
| agent tasks, coding fixes | task → actions, code | code (final state, hidden tests) | 6 |

---

## 4. The core number

**Cost per completed task = total spend over all attempts ÷ tasks done correctly.**

Price per token is only an input. These things move the real number, and each can carry a video:

| Cost driver | What it shows | Phase |
|---|---|---|
| Tokens (input, cached input, output) | price × tokens used | 1 |
| Reasoning tokens | hidden thinking, billed as output | 1, 2 |
| Failures and retries | a cheap model that fails more often costs more per correct task | 1 |
| Input format | text vs page images vs scans | 2 |
| Context strategy | the whole document vs retrieved pieces | 2 |
| How you ask | all questions in one call vs one question per call: accuracy, the contract re-sent, reasoning redone | 2 |
| Discounts | caching, batch APIs | 2 |
| Provider | the same open model on different hosts: price, speed, quality | 3, 7 |
| Agent loops | every step re-sends the growing history | 6 |
| Self-hosting | GPU $/hour ÷ tasks per hour at real load | 7 |
| Fine-tuning | training cost against cheaper running cost | 9 |

**Kept out of the measured numbers:** human review time and the cost of a wrong answer. They differ too much by company, so the calculator asks the viewer for them (phase 5).

---

## 5. How it works

```
Task family (code)      what is asked, how it is judged, where the proof is
     │
Suite (versioned)       cases with known answers, frozen
     │
Run                     targets × cases × repeats, with an estimate and a budget cap
     │
Worker + providers      calls the models; keeps answers, reasoning, usage, time
     │
Judges                  verdicts with a why; code first, then an LLM or a person
     │
Pricing                 units × dated prices; any run can be re-priced
     │
Results                 cost per correct task, accuracy, time, each number with its calculation
     │
Screens                 test sets, runs, results, the proof view of every answer
     │
     ├── Video pack     findings, story angles, example cases → folder → Vision AI STD's agents
     ├── Data page      the same numbers and proof views, public                    (phase 5)
     ├── Calculator     the viewer's volume and error cost                          (phase 5)
     └── Audit          the same engine on a client's task                          (phase 5)
```

---

## 6. Trust rules (they apply to every phase)

1. **Code checks the answers** wherever it can. An LLM judge or a person is used only where code cannot judge, and the screens say which judge gave each verdict.
2. **Every number carries its date, provider, settings and price-table version**, and opens to its calculation.
3. **At least 3 repeats.** Show the spread; when models are within the margin, call it a tie.
4. **The same prompt for every model, with each vendor's default settings.** The settings are published.
5. **Name the provider** when testing an open model.
6. **Narrow claims:** "on 50-page contracts", not "model X is cheaper".
7. **Raw answers are kept**, so every number on screen can be traced back.
8. **Budget caps** on every run, with an estimate before it starts.
9. **Suites are versioned.** Most cases stay private, and they rotate in new versions so models cannot train on them.
10. **A control model** in every run from phase 4 on, to catch a provider changing its behaviour.

---

## 7. What stays human

The owner makes four calls. Everything else is automated.

| Call | When | About |
|---|---|---|
| Pick the question | per video, from the ranked findings and story angles | 5 minutes |
| Approve a new test set (the test design) | once per suite | 15–30 minutes |
| Spot-check about 10 failures in the proof view | per run | 15 minutes |
| Give the verdict on camera | per video | recording |

---

## 8. Phases

Size is a rough guide: **S** = days, **M** = one to two weeks, **L** = several weeks.

### Phase 1 — MVP: the Demo lab and cost per correct contract (CL-001 to CL-010)

- **Goal:** the Demo lab service, its engine with the first task family, and the numbers for the next video.
- **Builds:**
  - **The service:** `demo-lab/` with its backend, frontend, database and containers, started with Vision AI STD and opened from its sidebar.
  - **The engine:** the general tables, the family interface, the Bitdeer provider, the worker with an estimate and a budget cap, pricing, and results with their calculations.
  - **The `legal_contracts` family:** a 100-contract suite from CUAD, judged by code with a why for every field.
  - **Screens:**
    - test sets: each PDF with its expected answers and where they come from;
    - runs and results, where every number opens its calculation;
    - a proof view per answer: the question, the PDF page with the clause highlighted, the answer, right or wrong and why, the cost;
    - a compare view.
  - **The video pack:** story angles to pick from, findings and example contracts, in a folder Vision's agents read.
  - **After the video:** fresh SEC contracts with a screen for confirming labels, and a contract generator.
- **Videos:**
  - "Does DeepSeek's new Flash cost more per contract?"
  - "Cheapest per token vs cheapest per contract"
- **Depends on:** nothing.
- **Size:** M to L.
- **Details:** `Demo_lab_mvp_implementation_phases.md`.

### Phase 2 — Formats and strategies

- **Goal:** measure how *the way you run a job* changes its cost, on the same contracts.
- **Builds:**
  - new input kinds for `legal_contracts`: PDF pages as images, and scans with noise and skew (from the phase 1 generator);
  - vision-capable models;
  - OCR first, then a text model, as the alternative route;
  - thinking on/off and effort levels as target settings;
  - a retrieval route (split, index, fetch the relevant parts) against sending the whole contract;
  - caching and batch discounts as pricing options;
  - **how you ask** (owner idea, 2026-12-19; see "Ideas recorded for phase 2" below).
- **Videos:**
  - "Send the PDF as text or as images?"
  - "Is thinking mode worth paying for?"
  - "Long context or retrieval (RAG)?"
  - "How much do caching and batch really save?"
  - "One question at a time, or all at once?"
- **Depends on:** phase 1 (CL-010 for scans).
- **Size:** M.

#### Ideas recorded for phase 2 (owner brainstorm, 2026-12-19)

Kept out of the MVP on purpose: the next video needs one clear number first (cost per correct contract, 1017 against 1214). **The aim is to test the models, not the provider:** caching is measured only as a cost factor of a way of asking, never as a test of Bitdeer.

**1. How you ask: all ten questions in one call, or one question per call.**
- **What it measures:**
  - whether focus helps (is each field more accurate when asked alone?);
  - whether a bigger answer breaks more often;
  - how much reasoning is redone, since a thinking model re-reads and re-thinks the contract on every call;
  - and so the cost per correct contract of each way of asking.

  It measures how sensitive a model is to the way it is asked, not how well it thinks.
- **Two arms first: 10 at once, and 1 per call.** A middle arm (5 at once) only if the two differ a lot, and only with a grouping chosen on purpose: a split is arbitrary, and splitting the deadline from the three dates it is worked out from makes it harder.
- **One prompt layout for both arms:** general instructions, then the contract, then the question(s) at the end. Today's `p1` puts the questions before the contract. Otherwise the wording and the batching change at once, and calls cannot share a cached start.
- **Caching:** only the input is ever discounted; reasoning and answer tokens are always paid in full. From the CL-004 estimate (full run, 5 models), the input side of one question per call is about $65 without caching and about $16 if caching worked perfectly, against $6.53 today. The output side is unknown until a pilot; with about 1,500 output tokens per question, it would be about 2.5 times today's. For caching to work, the first call of a contract must finish before the other nine are sent.
- **What it needs:**
  - a new prompt version;
  - a "part" of an attempt (several calls for one contract and repeat), so a migration;
  - the worker sending a contract's calls in order;
  - results that combine a contract's calls into one verdict (every field right?) and one cost (all its calls).
- **Sample:** 1017 against 1214 on the quick 10 or 30 contracts, not the full 100 × 3. A rough guess for a full run of one question per call is $40–90.

**2. Perfect retrieval: send only CUAD's clause for each question.**
- CUAD gives the exact clause behind every answer. Sending only that clause gives the best case any retrieval system could reach. It separates finding the clause in a long contract from reading it correctly.
- A real retrieval route (vector database, the "retrieval route" above) is then judged against that best case, and a failure can be blamed on the retrieval or on the model.
- It needs the one-question-per-call design of idea 1 first, since retrieval works per question.

### Phase 3 — More models and providers

- **Goal:** cover the models the audience actually chooses between.
- **Builds:**
  - new provider modules: OpenRouter, other inference hosts, and the frontier APIs (OpenAI, Anthropic, Google);
  - each key sent only to its own host;
  - prices per provider;
  - the same open model run on several hosts, and on its maker's own API;
  - suite version 2, with private cases and rotation.
- **Videos:**
  - "Same model, five hosts, different answers"
  - "Frontier vs open: cost per correct contract"
  - a cost segment in every launch video
- **Depends on:** phase 1.
- **Size:** S to M.

### Phase 4 — Autopilot and the project link

- **Goal:** let the lab start itself when something changes, and hand its results to a Vision AI STD project with no copying by hand.
- **Builds:**
  - **A launch watcher:** checks the providers' model lists and prices on a schedule. A new model starts an automatic quick run and sends a notification; a price change re-prices past runs.
  - **The project link:** Vision AI STD attaches a lab run to a project through the lab's API. Findings become claims and graphic suggestions, and numbers become graphic shots. This is the first time Vision AI STD calls the lab; it stays an API call, never a shared database.
  - **Proof images made by the lab:** it renders the proof view and the compare view as images or short clips for footage, instead of the owner taking screenshots.
  - **A control model** in every run.
  - **One screen across runs:** each model's results over time and across suites.
- **Videos:** a launch follow-up with real cost numbers within hours of a release.
- **Depends on:** phases 1 and 3.
- **Size:** M to L.

### Phase 5 — Data pages, calculator and audit funnel

- **Goal:** turn viewers into leads.
- **Builds:**
  - **A public data page per video:** numbers, method, sample cases with their proof views (read-only) and the date. It refreshes when prices change.
  - **A cost calculator:** the viewer enters their volume, review time and the cost of a mistake, and gets a monthly bill and a recommended model.
  - **An audit request:** "Send us your task." Techsergy runs it through the same engine. Client data stays in a separate, private deployment and never enters a public suite.
  - Every video's description and end screen point to the page and the calculator.
- **Deployment:** the public parts run outside the Mac (Vision AI STD only listens on 127.0.0.1). This is where `demo-lab/` may move to its own repository and to Postgres.
- **Videos:** every cost video gains a call to action with a real tool behind it.
- **Depends on:** phase 1 (phase 4 helps).
- **Size:** M.
- **Planning decides:** hosting, how audit requests arrive, and how client data is kept apart.

### Phase 6 — Agent and coding tasks

- **Goal:** measure the jobs where costs grow fastest.
- **Builds:**
  - **New families** for agent and coding tasks.
  - **Our own small tool loop,** the same for every model.
  - **Fake business APIs** (CRM, bookings, tickets), with checks on the final state of their data.
  - **Coding fixes** checked by hidden tests, in a locked-down sandbox container next to the lab.
  - **Vendor agents** (command-line coding agents) run headless as a separate harness.
  - **New measures:** cost per completed agent task, steps, re-sent context ("loop tax"), and time.
- **Videos:**
  - "What an agent really costs vs one call"
  - "Which coding agent fixes the bug cheapest?"
  - a follow-up on DeepSeek 1214's "more autonomy" claim, on agent work
- **Depends on:** phases 1 and 3.
- **Size:** L.

### Phase 7 — Self-hosting and break-even

- **Goal:** answer "API or our own GPUs?", which is Techsergy's core pitch.
- **Builds:**
  - a `vllm` provider for open models served on the H100 server (vLLM or SGLang);
  - load tests at several concurrency levels → tasks per GPU hour;
  - cost per task = GPU $/hour ÷ tasks per hour (the `gpu_hours` unit);
  - break-even curves against the APIs by monthly volume;
  - the effect of quantisation on accuracy.
- **Videos:**
  - "At what volume does an H100 beat the API?"
  - "Does quantising your model cost you accuracy?"
- **Depends on:** phases 1 and 3.
- **Size:** M to L.

### Phase 8 — More task families and industries

- **Goal:** cover the jobs companies run at volume, across industries and kinds of model.
- **Builds:** each family is a new folder with its importer and judge. The engine, screens and pack are reused, and each family appears as another test set in the lab.
  - support-ticket routing and email intent (label match)
  - questions over data, as text to SQL (compare the result rows)
  - invoices and receipts (field match)
  - synthetic medical records (Synthea-style, no real patient data)
  - speech to text (word error rate against known transcripts)
  - charts and forms (vision)
  - image generation: cost per usable image, with a human-review screen (a person judges, an LLM gives a first pass), using the `images` price unit
  - later: video generation (cost per usable second), and summaries with a rubric
- **Videos:** one family per video, each tied to a business decision.
- **Depends on:** phase 1. Families can be added at any time after it; human-judged families need the review screen first.
- **Size:** S to M per family.

### Phase 9 — Fine-tuning economics

- **Goal:** answer "small tuned model or big general one?".
- **Builds:** fine-tune a small open model on a task family. Measure training cost, accuracy and running cost against the big general models, then the break-even volume.
- **Videos:** "We fine-tuned a small model to beat a big one: here's the math."
- **Depends on:** phases 7 and 8.
- **Size:** L.

---

## 9. Order

```
1 MVP ──┬── 2 Formats
        ├── 3 Providers ──┬── 4 Autopilot + project link
        │                 ├── 6 Agents and coding
        │                 └── 7 Self-hosting ── 9 Fine-tuning
        ├── 5 Data pages, calculator, audits
        └── 8 More task families (any time)
```

**A suggested sequence:** 1 → 2 → 3 → 5 → 4 → 6 → 7 → 8 (ongoing) → 9.

- Phase 5 comes early because it is what turns views into clients.
- Phase 4 comes after it because the autopilot only pays off once several videos use the engine.

---

## 10. How the lab feeds the channel

| Video type | Source in the lab | Rhythm |
|---|---|---|
| Launch comparison with a cost segment | an automatic quick run on the new model (phase 4) | when a relevant model ships |
| Cost flagship | a full run that answers one decision | about 2 a month |
| Architecture explainer | a cost finding that ties the design to the bill | about 1 a month |
| Shorts | one number from a flagship | several a month |

The video ends on the data page, the calculator, or an audit request.

---

## 11. Open questions

| ID | Question | Default until answered |
|---|---|---|
| R-1 | Which frontier providers to include, given their run costs | Decided in phase 3, with an estimate per suite. |
| R-2 | Where the data pages and the calculator live | Decided in phase 5. |
| R-3 | How audit requests arrive and how client data is kept separate | Decided in phase 5. Client data never enters a public suite. |
| R-4 | How many cases stay private per suite | About 80% private, about 20% published as samples. |
| R-5 | Which H100 rental price to use for break-even charts | The owner's real cost, plus a public market price for comparison. |
| R-6 | When does `demo-lab/` move to its own repository? | When a public or client-facing deployment starts (phase 5), or earlier if the owner prefers. |
