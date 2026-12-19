# Demo lab: database

The lab's own SQLite database, in the Docker volume `demo_lab_db` (`/db/demo_lab.db`). It shares nothing with Vision AI STD's database.

**Convention:** every schema change is a migration in `backend/app/db/migrations/versions/`, numbered from `0001`, and updates this file in the same phase. Migrations run when the backend starts. The database has no industry-specific tables or columns: a task family keeps its specifics in JSON columns and in its own code (Demo_lab_mvp_implementation_phases.md §4.2, CD-4). Adding a family never needs a migration.

| Revision | Phase | Change |
|---|---|---|
| `0001` | CL-001 | Empty: starts the history (`alembic_version` only). |
| `0002` | CL-002 | `suite`, `test_case`, `price`, `run`, `attempt`, `judgement` and `task`. |
| `0003` | CL-004 | `attempt.tries` and `attempt.response_id`. |

The models are in `backend/app/db/models.py`. Times are UTC (`UTCDateTime`). JSON columns hold plain JSON. `case` and `check` are SQL keywords, so those tables are called `test_case` and `judgement`. Status columns have a CHECK constraint listing their values.

## Tables

### `suite`: a versioned test set

Its cases share one prompt and one set of settings. A `frozen` suite never changes; a change needs a new version (CL-003, CL-007).

| Column | Type | Notes |
|---|---|---|
| `id` | integer | |
| `key` | text, unique | e.g. `contracts_cuad_v1` |
| `family_key` | text | e.g. `legal_contracts` |
| `version` | text | `1`, then `1.1` after a label fix |
| `title` | text | |
| `prompt_version`, `prompt_text` | text | `p1` and the exact system message |
| `settings` | JSON | family-specific. `legal_contracts`: `as_of_date`, `user_template`, `buckets`, `token_estimate`, `max_contract_tokens`, `context_windows`, `source`, `credit` |
| `seed` | integer, null | the seed the cases were chosen with |
| `quick_case_keys` | JSON list | the quick tier, by `case_key`, so it stays stable when a draft is rebuilt |
| `status` | text | `draft` / `frozen` |
| `frozen_at` | datetime, null | |
| `created_at`, `updated_at` | datetime | |

### `test_case`: one thing to test

Unique on (`suite_id`, `case_key`).

| Column | Type | Notes |
|---|---|---|
| `id` | integer | stays the same when a draft is rebuilt (cases are matched by `case_key`) |
| `suite_id` | → `suite.id` | |
| `case_key` | text | e.g. `cuad-042` |
| `position` | integer | display order in the suite |
| `source`, `source_ref`, `source_url` | text | e.g. `cuad_v1`, the CUAD file name, its public address |
| `inputs` | JSON | what is sent, as paths in the data folder: `{"text": "suites/…/contract.txt", "pdf": "suites/…/contract.pdf"}` |
| `meta` | JSON | family-specific facts for the screens. `legal_contracts`: `contract_type`, `filer`, `filing_date`, `form`, `pages`, `characters`, `estimated_tokens`, `bucket`, `pdf_text_layer`, `group`, `text_from` |
| `expected` | JSON | the expected answers in the family's format (phases doc §4.4) |
| `labels_raw` | JSON | the source labels used, word for word |
| `label_notes` | JSON list | the owner's fixes, with reasons (CL-003); `[]` at first |

### `price`: one dated price

Index on (`provider`, `model`, `valid_from`).

| Column | Type | Notes |
|---|---|---|
| `id` | integer | |
| `provider`, `model` | text | |
| `unit_kind` | text | `tokens`; later `images`, `seconds`, `characters`, `gpu_hours` |
| `rates` | JSON | e.g. `{"input_per_m": 0.0, "cached_input_per_m": null, "output_per_m": 0.0}` |
| `valid_from` | date | |
| `source_url`, `note` | text, null | |
| `read_on` | date, null | when the source was read |
| `confirmed_at` | datetime, null | null until the owner confirms |
| `created_at` | datetime | |

### `run`: one run

| Column | Type | Notes |
|---|---|---|
| `id` | integer | |
| `suite_id` | → `suite.id` | |
| `suite_version` | text | |
| `label` | text, null | |
| `targets` | JSON list | `[{"provider": "bitdeer", "model": "…", "label": "…", "settings": {…}, "price_id": n}]`. `settings` is the exact request body minus `model` and `messages` (CL-004); `price_id` is the price every attempt of the target is costed with |
| `case_ids` | JSON list | |
| `repeats` | integer | |
| `cap_usd` | real | |
| `estimate` | JSON, null | with its calculation |
| `status` | text | `planned` / `running` / `stopping` / `stopped` / `done` / `failed`. `planned` is not used yet: a run is created `running` (CL-004) |
| `stop_reason` | text, null | `owner`, `cap`, `restart`, `auth`, `data_folder` (CL-004) |
| `spend_usd` | real | 0 at first |
| `story_angles`, `story_pick` | JSON, null | CL-008 |
| `created_at` | datetime | |
| `finished_at` | datetime, null | |

### `attempt`: one call to one model for one case

Unique on (`run_id`, `provider`, `model`, `case_id`, `repeat`). Indexes on (`run_id`, `status`) and (`case_id`).

| Column | Type | Notes |
|---|---|---|
| `id` | integer | |
| `run_id` | → `run.id` | |
| `provider`, `model` | text | |
| `case_id` | → `test_case.id` | |
| `repeat` | integer | |
| `status` | text | `waiting` / `running` / `done` / `failed` / `interrupted` |
| `started_at` | datetime, null | |
| `ttft_s`, `total_s` | real, null | |
| `http_status` | integer, null | |
| `finish_reason`, `error` | text, null | |
| `transport_retries` | integer | 0 at first |
| `usage` | JSON, null | |
| `usage_missing` | boolean | |
| `output_text` | text, null | |
| `output_files` | JSON, null | for images later |
| `reasoning_path` | text, null | in the data folder |
| `cost` | JSON, null | the calculation (phases doc §4.8): `price_id`, `unit_kind`, `prompt_tokens`, `cached_tokens`, `input_per_m`, `cached_input_per_m`, `input_usd`, `cached_input_usd`, `completion_tokens`, `reasoning_tokens`, `output_per_m`, `output_usd`, `total_usd`, `estimated` |
| `tries` | JSON list | `[]` at first (CL-004). One entry per try of the call: `n`, `at`, `outcome` (`answer`, `rate_limited`, `server_error`, `unreachable`, `cut_off`, `auth`, `refused`, `bad_answer`, `interrupted`, `lab_error`), `http_status`, `error`, `finish_reason`, `total_s`, `possibly_billed` and its `estimate_usd` |
| `response_id` | text, null | the provider's id for the answer (CL-004) |

### `judgement`: one judge's verdict on one attempt

Unique on (`attempt_id`, `judge`). Deleted with its attempt.

| Column | Type | Notes |
|---|---|---|
| `id` | integer | |
| `attempt_id` | → `attempt.id`, on delete cascade | |
| `judge` | text | `code` now; later `llm` or `human` |
| `judge_version` | text | |
| `items` | JSON list | one verdict per item, with its why |
| `passed` | boolean | every scored item right |
| `parse_failed` | boolean | |
| `created_at` | datetime | |

### `task`: a background task the screens poll

An import, later story angles (phases doc §4.14). Not a model call: those are attempts, run by the worker. At most one task per `key` is queued or running; the API answers 409 for a second. When the backend starts, a task left `queued` or `running` becomes `interrupted` ("The lab restarted while this was running. Start it again."). Index on (`key`, `status`).

| Column | Type | Notes |
|---|---|---|
| `id` | integer | |
| `kind` | text | e.g. `import` |
| `key` | text | e.g. `import:legal_contracts/cuad_v1` |
| `params` | JSON | |
| `status` | text | `queued` / `running` / `done` / `failed` / `interrupted` |
| `progress` | JSON, null | `{"step", "done", "total"}` |
| `message` | text, null | a readable line: where it is, or how it ended |
| `result` | JSON, null | when done. An import: `suite_id`, `suite_key`, `outcome` (`created` / `updated` / `unchanged`), `files_written`, `folders_removed`, `report` |
| `error` | text, null | when failed: a readable sentence, never a traceback |
| `created_at` | datetime | |
| `started_at`, `finished_at` | datetime, null | |
