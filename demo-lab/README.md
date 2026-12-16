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
  tmp/                                  page images and other caches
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

**If the download fails** (the lab never follows a redirect, and checks the size and md5), the task's error gives one command to run on the Mac. It places the file where the importer looks, for example:

```
mkdir -p '<data folder>/datasets/cuad_v1' && curl -fL -o '<data folder>/datasets/cuad_v1/CUAD_v1.zip' 'https://zenodo.org/records/4595826/files/CUAD_v1.zip?download=1'
```

Start the import again: it finds the file, checks its md5, and goes on. A file there with the wrong md5 is never deleted by the lab: the error says to remove it.

**Derived deadlines** are only kept after the builder has read the contract's renewal and notice clauses. The decisions are in `backend/app/families/legal_contracts/data/deadline_review.json`, keyed by CUAD file name. A candidate with no entry is unlabelled, and the import's report lists it under `deadline_reviews.not_reviewed`.

## How the pack reaches a video

The lab writes `packs/<run id>/` (findings, the chosen story, results, examples). Vision AI STD's agents read it like an evidence round: the owner or the visuals agent turns findings into claims, and the evidence agent captures each example clause from its public PDF. No Vision AI STD code is involved (CL-008).

## Checks

```
cd demo-lab/backend && uv run ruff check . && uv run ruff format --check . && uv run pytest
cd demo-lab/frontend && npm run lint && npm run typecheck
```

After a change to the API, with the lab running: `cd demo-lab/frontend && npm run gen:api` (writes `src/api/schema.d.ts`).

## Code copied from Vision AI STD

Some files copy Vision AI STD's solutions; each names its source in its first lines (`app/core/outbound.py`, `urls.py`, `security.py`, `logging.py`, `app/db/types.py`, `base.py`, the Alembic `env.py`). A fix to one is checked against the other.

## Credit

Contracts: CUAD, The Atticus Project, CC BY 4.0.
