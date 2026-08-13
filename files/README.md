# OptionFlow — Production Readiness Audit

**Repository:** Optionflow.zip (monorepo: `optionflow_frontend/` + `optionflow_backend/`)
**Auditor scope:** Full source inspection (frontend React/Vite app, FastAPI backend, quant module, git history, dependency manifests). No deployment dashboards (Vercel/Railway/Supabase) were accessible — findings about hosting are based solely on what is or isn't committed to the repo.
**Author of record (per README):** Het Selarka, IIITH

---

## What this project actually is

OptionFlow is a small, well-scoped full-stack app: users sign up, search an NSE ticker, pull a live/last-close price via `yfinance`, tune Black-Scholes parameters (K, σ, r, T), and get a call-option price computed three ways (closed-form Black-Scholes, Crank-Nicolson finite-difference PDE, Monte Carlo), plus a Greeks dashboard and saved analysis history.

This is **not** the large surface area implied by a generic "audit everything" checklist — there is no options chain, no candlestick charting, no WebSocket feed, no technical indicators, no Docker/CI/CD, and no Vercel/Railway config files in the repo. Rather than inventing findings for subsystems that don't exist, this audit is scoped to what is actually present, and explicitly calls out where the README's claims (Postgres/Supabase in production, Vercel/Railway deployment) are **not** backed by any code or config in the repository.

## Executive Summary

The codebase is clean, small, and reasonably well organized for a student/portfolio project — clear separation of routers, a real quant module, proper password hashing, and ownership checks on delete. It is **not production-ready** as committed, for one dominant reason and several supporting ones:

**The #1 finding, and almost certainly the reason "the stock graph doesn't load" once deployed:** the frontend's API client hardcodes `baseURL: 'http://localhost:8000'` (`src/api/client.js`). Every request — login, signup, price fetch, analyse, history — is wired to the developer's own machine. In any deployed environment (Vercel), 100% of API calls fail. This isn't a Yahoo Finance problem, a CORS problem, or a yfinance-deprecation problem; it's that the deployed frontend is not talking to the deployed backend at all.

Close behind: `database.py` hardcodes `sqlite:///./optionflow.db` and never reads the `DATABASE_URL` environment variable the README instructs you to set. So even though the README describes Postgres/Supabase in production, the code cannot use it — and SQLite on Railway's ephemeral filesystem means saved analyses and user accounts can silently disappear on redeploy.

Beyond those two blockers, the issues are typical of a pre-production app: no env-based API URL, secrets/JWT handling that's functional but not hardened, no automated tests, unpinned dependencies, a Monte Carlo pricer that isn't actually random (fixed seed), a Crank-Nicolson solver that does 1,000 dense matrix solves where a tridiagonal (Thomas algorithm) solve would do, and no deployment manifests at all (no `vercel.json`, `Dockerfile`, `Procfile`, or GitHub Actions workflow anywhere in the tree).

## Scores

| Dimension | Score /100 | Rationale |
|---|---|---|
| **Production Readiness** | **32** | Hardcoded localhost API URL and hardcoded SQLite DB make the app non-functional as deployed; no deployment manifests committed. |
| **Security** | **48** | Solid fundamentals (bcrypt, JWT, ownership checks, required `SECRET_KEY`), undermined by `CORS allow_origins=["*"]`, JWT in `localStorage`, no auth rate-limiting, weak email validation, and console-logged auth tokens. |
| **Performance** | **58** | Small app so nothing is catastrophically slow, but the FD solver is algorithmically wasteful, MC isn't stochastic, and there's no caching/memoization anywhere in the price-fetch path. |
| **Maintainability** | **60** | Clean file layout and naming; hurt by zero tests, unpinned `requirements.txt`, no lint/format config, heavy inline-style duplication in JSX, and a couple of dead dependencies. |
| **Scalability** | **35** | SQLite + no connection pooling + no caching + no background jobs + naive full-table history query all cap this at "works for one demo user." |

## Top 5 Findings (see numbered issues in the linked reports for full detail)

1. **[CRITICAL] Frontend hardcodes `http://localhost:8000` as the API base URL** — breaks 100% of functionality once deployed. (`03_API_Issues.md` #1, `06_Deployment_Issues.md` #1)
2. **[CRITICAL] Backend ignores `DATABASE_URL` and hardcodes SQLite** — production database config in the README is fiction as far as the code is concerned. (`05_Backend_Issues.md` #1)
3. **[HIGH] No deployment manifests in the repo** — no `vercel.json`, `Dockerfile`, `Procfile`, or CI workflow, so "how this deploys" lives entirely outside version control. (`06_Deployment_Issues.md` #2)
4. **[HIGH] `CORS allow_origins=["*"]` combined with `allow_credentials=True`** — overly permissive and a non-compliant combination per the CORS spec. (`08_Security_Report.md` #1)
5. **[MEDIUM] Monte Carlo pricer uses a fixed `np.random.seed(42)`** — every run returns the identical "simulation," undermining the point of showing three independently converging methods. (`02_Functional_Issues.md` #3)

## How to read this report

| File | Contents |
|---|---|
| `01_Project_Architecture.md` | Real architecture, folder-by-folder, request/data flow |
| `02_Functional_Issues.md` | Functional bugs found via code trace |
| `03_API_Issues.md` | Stock data pipeline, yfinance, API wiring |
| `04_Frontend_Issues.md` | React/UI bugs |
| `05_Backend_Issues.md` | FastAPI/DB/service-layer bugs |
| `06_Deployment_Issues.md` | Vercel/Railway/build pipeline audit |
| `07_Performance_Report.md` | Performance findings |
| `08_Security_Report.md` | Security findings |
| `09_UI_UX_Report.md` | UX/accessibility findings |
| `10_Missing_Features.md` | Roadmap-relevant gaps |
| `11_Tech_Debt.md` | Debt inventory |
| `12_Implementation_Roadmap.md` | Week-by-week plan |
| `13_Bug_Checklist.md` | Flat checklist of every issue |

Every issue below is tagged **Confirmed** (directly evidenced by code shown) or **Likely** (inferred, can't be fully verified without runtime/dashboard access).
