# 11 — Technical Debt Inventory

---
### #1 — Zero automated tests
**Confidence:** Confirmed (no `test_*.py`, `*.test.js`, `*.spec.jsx`, `pytest.ini`, `vitest.config`, or `jest.config` anywhere in either repo)
Neither the quant module (which is exactly the kind of pure-function math code that's cheapest and most valuable to unit test — e.g., verifying `black_scholes_call` against the README's own stated validation numbers) nor the API routes nor any React component has a single automated test. The README's "Validation" table (BS: ₹146.40, FD: ₹144.78, MC: ₹146.36 for a specific input set) is effectively a manually-run regression test that was never converted into an actual `pytest` assertion.
**Recommendation:** Start with `quant/` unit tests (highest value, lowest effort — pure functions, no I/O), then FastAPI route tests via `TestClient`/`httpx`, then a handful of React Testing Library tests for the critical Dashboard flow.
**Effort:** Ongoing; initial quant-module coverage is ~1 day.

---
### #2 — Unpinned Python dependencies (duplicate reference)
See `05_Backend_Issues.md` #3.

---
### #3 — No lint/format tooling configured for either frontend or backend
**Confidence:** Confirmed (no `.eslintrc*`, `.prettierrc*`, `eslint.config.js` in the frontend directory; no `ruff.toml`/`.flake8`/`pyproject.toml` `[tool.black]` section in the backend)
Code style is currently consistent by hand-discipline alone, which won't hold as more contributors touch the codebase.
**Recommendation:** Add ESLint + Prettier (frontend) and Ruff or Black + isort (backend); wire both into the CI workflow recommended in `06_Deployment_Issues.md` #6.
**Effort:** Low (2–3 hrs setup)

---
### #4 — Extensive inline-style duplication (duplicate reference)
See `04_Frontend_Issues.md` #7 — every page redefines the same card/panel/button style objects inline rather than sharing a theme module or CSS classes.

---
### #5 — `pydantic-settings` declared but unused (duplicate reference)
See `05_Backend_Issues.md` #4.

---
### #6 — Stray root-level `package-lock.json`
**Severity:** Low
**Confidence:** Confirmed — a `package-lock.json` exists at the repo root (`Optionflow/package-lock.json`), separate from `optionflow_frontend/package-lock.json`, with no corresponding root `package.json` visible in the listing.
**Impact:** Likely a leftover from an `npm install` accidentally run at the repo root rather than inside `optionflow_frontend/`; harmless but confusing clutter, and worth removing to avoid a future contributor wondering whether the root is itself an npm project.
**Recommendation:** Delete if confirmed unused; add `package-lock.json` at the root to `.gitignore` if this keeps recurring.
**Effort:** Trivial (5 min)

---
### #7 — Three separate git repositories nested in one archive (`Optionflow/.git`, `Optionflow/optionflow_frontend/.git`, `Optionflow/optionflow_backend/.git`)
**Severity:** Low-Medium
**Confidence:** Confirmed
**Description:** Each of the three directories has its own independent `.git` history. This isn't a monorepo with submodules configured (no `.gitmodules` file present) — it looks like three separate repos that happen to be nested on disk, which is fragile: cloning the outer repo alone won't pull the inner two repos' history/content in a portable way for a new contributor, and it's easy to accidentally commit into the wrong repo's history.
**Recommendation:** Pick one structure deliberately — either a true monorepo (single `.git` at the root, frontend/backend as plain subdirectories) or proper git submodules (with a committed `.gitmodules`) — and consolidate.
**Effort:** Medium (needs care to preserve history correctly)

---
### #8 — No `.env.example` / `.env.sample` committed
**Severity:** Low
**Confidence:** Confirmed (only `.env` is gitignored in both directories; no example/template file exists)
**Impact:** A new contributor has to reconstruct the required environment variables from the README prose rather than copying a template — increases setup friction and the chance of missing a required var (compounded by the fact that, per `01_Project_Architecture.md`, several README-documented vars aren't even read by the code yet).
**Recommendation:** Add `optionflow_backend/.env.example` listing `SECRET_KEY=`, `DATABASE_URL=`, etc., once Issue #1 in `05_Backend_Issues.md` makes `DATABASE_URL` actually meaningful.
**Effort:** Trivial
