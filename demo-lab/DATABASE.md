# Demo lab: database

The lab's own SQLite database, in the Docker volume `demo_lab_db` (`/db/demo_lab.db`). It shares nothing with Vision AI STD's database.

**Convention:** every schema change is a migration in `backend/app/db/migrations/versions/`, numbered from `0001`, and updates this file in the same phase. Migrations run when the backend starts. The database has no industry-specific tables or columns: a task family keeps its specifics in JSON columns and in its own code (Demo_lab_mvp_implementation_phases.md §4.2, CD-4).

| Revision | Phase | Change |
|---|---|---|
| `0001` | CL-001 | Empty: starts the history (`alembic_version` only). |

## Tables

None yet. CL-002 adds `suite`, `test_case`, `price`, `run`, `attempt` and `judgement`.
