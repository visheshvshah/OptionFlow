# 05 — Backend Issues

---
### Issue #1 — `DATABASE_URL` environment variable is documented but never read; DB is hardcoded to SQLite
**Severity:** Critical
**Category:** Backend / Configuration
**Location:** `optionflow_backend/database.py`
**Confidence:** Confirmed

**Evidence:**
```python
DATABASE_URL = "sqlite:///./optionflow.db"

engine = create_engine(
    DATABASE_URL, connect_args={"check_same_thread": False}
)
```
No `os.getenv("DATABASE_URL")` call exists anywhere in the file or the rest of the backend (`grep -rn "DATABASE_URL" .` finds only this literal assignment and the README's documentation of the variable — the two never connect).

**Root Cause:** The variable name was documented in the README as part of the intended `.env` contract, but the actual `create_engine` call was never updated to read it.

**Impact:** Regardless of what `DATABASE_URL` is set to in Railway/any host, the app always opens `./optionflow.db` — a SQLite file on local disk. On most PaaS platforms (Railway included, unless a persistent volume is explicitly mounted) the filesystem is ephemeral across deploys/restarts, meaning **user accounts and saved analyses can vanish on every redeploy**. It also means the "PostgreSQL (Supabase) in production" architecture claimed in the README is not something the current code can do without a change.

**Recommended Solution:**
```python
import os
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./optionflow.db")
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args)
```
**Best Industry Practice:** Database connection strings must always come from environment configuration, never be hardcoded, especially when a README already documents the intended variable.
**Estimated Difficulty:** Low **Estimated Time:** 1–2 hrs (incl. testing against a real Postgres instance, verifying SQLAlchemy dialect/driver `psycopg2`/`asyncpg` is in `requirements.txt`) **Priority:** P0
**Files to modify:** `database.py`, `requirements.txt` (add `psycopg2-binary` if targeting Postgres)
**Dependencies:** None, but should land alongside Issue #1 in `03_API_Issues.md` before any real deployment attempt.
**Testing Required:** Point `DATABASE_URL` at a local Postgres container, run signup/login/save/history/delete end-to-end.

---
### Issue #2 — No Alembic/migration tooling; schema managed only via `create_all` on startup
**Severity:** Medium
**Category:** Backend / Data layer
**Location:** `main.py` (`startup_event`), `models.py`
**Confidence:** Confirmed
**Description:** `Base.metadata.create_all(bind=engine)` creates tables that don't yet exist, but has no mechanism to alter existing tables (add/remove/rename columns) as the schema evolves. Any future schema change requires either manual `ALTER TABLE`s in production or a full data wipe.
**Recommended Solution:** Introduce Alembic for versioned migrations before the schema needs its first change.
**Estimated Difficulty:** Medium **Estimated Time:** 3–4 hrs initial setup **Priority:** Medium

---
### Issue #3 — Unpinned dependencies in `requirements.txt`
**Severity:** Medium
**Category:** Backend / Reproducibility
**Location:** `optionflow_backend/requirements.txt`
**Confidence:** Confirmed
**Evidence:** Every line is a bare package name with no version pin: `fastapi`, `uvicorn`, `sqlalchemy`, `python-jose[cryptography]`, `passlib[bcrypt]`, `python-dotenv`, `pydantic-settings`, `yfinance`, `numpy`, `scipy`.
**Impact:** A fresh `pip install -r requirements.txt` today vs. six months from now can silently pull breaking major-version upgrades (FastAPI/Pydantic v1→v2-style breaking changes are a well-known historical example; `yfinance` in particular changes its internal Yahoo scraping logic frequently and unpinned upgrades can both fix and break price-fetching behavior unpredictably).
**Recommended Solution:** Pin exact versions (`fastapi==0.11x.x`) or at least compatible-release specifiers (`fastapi~=0.115`), and commit a lockfile-equivalent (`pip freeze` output or `uv.lock`/`poetry.lock` if migrating to a modern tool).
**Best Industry Practice:** Reproducible builds require pinned, hash-verified dependencies, especially for a finance-adjacent app.
**Estimated Difficulty:** Low **Estimated Time:** 1 hr **Priority:** Medium

---
### Issue #4 — `pydantic-settings` is declared as a dependency but never imported/used anywhere in the codebase
**Severity:** Low
**Category:** Backend / Dead dependency
**Location:** `requirements.txt`
**Confidence:** Confirmed (`grep -rn "pydantic_settings\|pydantic-settings" .` returns no matches outside `requirements.txt`)
**Description:** Unused dependency inflates install size/attack surface for no benefit; config is instead read ad hoc via bare `os.getenv` calls in `auth.py`.
**Recommended Solution:** Either remove the unused dependency, or actually adopt it — define a single `Settings(BaseSettings)` class centralizing `SECRET_KEY`, `DATABASE_URL`, `ALGORITHM`, `ACCESS_TOKEN_EXPIRE_HOURS` (which would also directly fix Issues #1 and the README/env-var mismatches noted in `01_Project_Architecture.md`).
**Estimated Difficulty:** Low (remove) / Medium (adopt properly) **Estimated Time:** 15 min / 2–3 hrs **Priority:** Low

---
### Issue #5 — Weak/no server-side email format validation
**Severity:** Low–Medium
**Category:** Backend / Validation
**Location:** `schemas.py`: `class UserBase(BaseModel): email: str`
**Confidence:** Confirmed
**Description:** `email` is typed as a plain `str`, not Pydantic's `EmailStr`. Any string (`"asdf"`, `""`, whitespace) is accepted by `/auth/signup`. The frontend's `<input type="email" required>` provides only client-side, easily-bypassed validation (raw `curl`/Postman calls skip it entirely).
**Recommended Solution:** Switch to `EmailStr` (requires adding the `email-validator` package to `requirements.txt`), or at minimum add a regex `Field` validator.
**Estimated Difficulty:** Trivial **Estimated Time:** 30 min **Priority:** Medium

---
### Issue #6 — Errors logged via bare `print()` instead of structured logging
**Severity:** Low–Medium
**Category:** Backend / Observability
**Location:** `stock_routes.py`: `print(f"yfinance error: {e}")` — the only error logging anywhere in the entire backend
**Confidence:** Confirmed
**Description:** No `logging` module is configured or used anywhere in the backend. `print()` output depends entirely on how the process manager/host captures stdout, has no severity levels, timestamps, or request correlation, and is the single logging statement in the whole service.
**Recommended Solution:** Configure Python's `logging` module (or `structlog`) at app startup with at least INFO/ERROR levels, and log unhandled exceptions from every router, not just `stock_routes.py`.
**Best Industry Practice:** Structured, leveled logging with request IDs for any service intended to run unattended in production.
**Estimated Difficulty:** Low **Estimated Time:** 2–3 hrs **Priority:** Medium

---
### Issue #7 — `/analyses/history` has no pagination
**Severity:** Low (currently, since scale is small) / grows to Medium with usage
**Category:** Backend / Scalability
**Location:** `history_routes.py`: `get_history` — `db.query(Analysis).filter(...).order_by(...).all()`
**Confidence:** Confirmed
**Description:** Returns the user's *entire* analysis history in one response with no `limit`/`offset` or cursor. A long-time user with hundreds of saved analyses gets one large, ever-growing JSON payload and an unbounded, unpaginated `IN (...)` query for the associated `greeks` rows.
**Recommended Solution:** Add `limit`/`offset` (or keyset) pagination query parameters, default page size (e.g., 20), and mirror that in `History.jsx` with "load more"/page controls.
**Estimated Difficulty:** Low–Medium **Estimated Time:** 3–4 hrs (backend + frontend) **Priority:** Low

---
### Issue #8 — No connection pooling configuration and `check_same_thread: False` is a SQLite-specific workaround that becomes irrelevant (and should be removed) once/if Postgres is adopted
**Severity:** Low
**Category:** Backend / Scalability
**Location:** `database.py`
**Confidence:** Confirmed
**Description:** The current `connect_args={"check_same_thread": False}` is a necessary SQLite-only workaround for FastAPI's threaded request handling; if `DATABASE_URL` is fixed per Issue #1 to point at Postgres, this arg needs to be conditional (as shown in the Issue #1 fix) and standard pool sizing (`pool_size`, `max_overflow`) should be configured for concurrent load.
**Estimated Difficulty:** Low **Estimated Time:** included in Issue #1's fix **Priority:** Low (bundled with #1)
