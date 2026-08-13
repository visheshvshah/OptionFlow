# 01 — Project Architecture

## Repository layout

```
Optionflow/
├── README.md                     # Documents an intended Vercel + Railway + Supabase deployment
├── package-lock.json              # Stray root-level lockfile (see Tech Debt #6)
├── optionflow_frontend/           # Separate git repo (own .git/), React + Vite
│   ├── index.html
│   ├── vite.config.js
│   ├── package.json
│   └── src/
│       ├── main.jsx                # Entry point, wraps App in AuthProvider
│       ├── App.jsx                  # Router + ProtectedRoute
│       ├── api/client.js            # Axios instance — see Critical Finding #1
│       ├── context/AuthContext.jsx  # Auth state via localStorage
│       ├── components/
│       │   ├── Navbar.jsx
│       │   └── StockSearch.jsx      # Client-side ticker autocomplete
│       ├── data/stocks.js           # Hardcoded static list of ~100 NSE tickers
│       └── pages/
│           ├── Landing.jsx, Login.jsx, Signup.jsx
│           ├── Dashboard.jsx         # Core product surface
│           └── History.jsx
└── optionflow_backend/            # Separate git repo (own .git/), FastAPI
    ├── main.py                      # App factory, CORS, router registration
    ├── auth.py                      # JWT + password hashing + get_current_user dependency
    ├── database.py                  # SQLAlchemy engine (hardcoded SQLite)
    ├── models.py                    # User, Analysis, Greeks ORM models
    ├── schemas.py                   # Pydantic I/O schemas
    ├── requirements.txt              # Unpinned dependency list
    ├── routers/
    │   ├── auth_routes.py            # /auth/signup, /auth/login
    │   ├── stock_routes.py           # /stock/price (yfinance)
    │   ├── analyse_routes.py         # /analyse (runs all 3 pricing models)
    │   └── history_routes.py         # /analyses/save, /analyses/history, /analyses/{id}
    └── quant/
        ├── black_scholes.py          # Closed-form price + Greeks
        ├── finite_difference.py      # Crank-Nicolson PDE solver
        └── monte_carlo.py            # GBM Monte Carlo pricer
```

Notably **absent** from the tree: any `.env` (correctly gitignored), any `vercel.json`, `Dockerfile`, `docker-compose.yml`, `Procfile`, `railway.json`/`railway.toml`, or `.github/workflows/*`. See `06_Deployment_Issues.md`.

## Frontend architecture

- **Framework:** React 18 via Vite 5, no TypeScript, no state-management library (Context API only).
- **Routing:** `react-router-dom` v6, a single `ProtectedRoute` wrapper gates `/dashboard` and `/history` behind `isAuthenticated` from `AuthContext`.
- **State management:** Local component state (`useState`) everywhere; one global context (`AuthContext`) holding `token`/`email`, backed by `localStorage`.
- **API layer:** A single Axios instance (`src/api/client.js`) with a request interceptor that attaches `Authorization: Bearer <token>` from `localStorage`. **No response interceptor** exists to catch `401`s globally (see `04_Frontend_Issues.md` #2).
- **Component hierarchy:** `main.jsx` → `AuthProvider` → `App` → `Navbar` (always mounted) + `Routes` → page components. `Dashboard.jsx` composes `StockSearch` and renders a tabbed results/greeks/comparison view with a `react-chartjs-2` line chart.
- **Styling:** No CSS framework; a single `index.css` plus extensive inline `style={{...}}` objects duplicated across every page (see `11_Tech_Debt.md` #4).

## Backend architecture

- **Framework:** FastAPI, single `FastAPI()` instance in `main.py`, four routers included by import.
- **Auth flow:** `POST /auth/signup` hashes password with bcrypt (via passlib) and stores a `User` row. `POST /auth/login` verifies password and issues a JWT (`HS256`, 24h expiry, `sub` = email) using a mandatory `SECRET_KEY` env var (the app refuses to start without it — this is a good practice, not a flaw). `get_current_user` is a FastAPI dependency used on every protected route; it decodes the JWT and loads the `User` row fresh from the DB on every request (no in-memory session cache — acceptable at this scale).
- **Persistence:** SQLAlchemy ORM, three tables (`users`, `analyses`, `greeks`), created via `Base.metadata.create_all` on the `startup` event (no migration tool — no Alembic present).
- **Stock data:** `stock_routes.py` wraps `yfinance.Ticker(ticker).history(period="5d")` and takes the last close. This is the **only** data source; there is no fallback provider (Polygon/Finnhub/AlphaVantage/TwelveData are not integrated anywhere in the repo, contrary to what a generic audit template would assume to check).
- **Quant module:** Pure NumPy/SciPy, no external pricing API — this part is self-contained and framework-agnostic, which is good design.

## Data flow (typical "run an analysis" request)

```
Dashboard.jsx
  → StockSearch.jsx: onSelect → fetchStockPrice(ticker)
      → GET /stock/price?ticker=X (Bearer token attached by interceptor)
      → stock_routes.get_stock_price → yfinance.Ticker(x).history(period="5d")
      → returns { ticker, price, note }
  → user tunes K, σ, r, T via sliders (all local state)
  → "EXECUTE: ANALYSE" → analyseOption(payload)
      → POST /analyse (Bearer token)
      → analyse_routes.analyse → quant/black_scholes + finite_difference + monte_carlo
      → returns { bs_price, fd_price, mc_price, greeks }
  → chart + tabs render from response
  → optional "SYS.SAVE_ANALYSIS" → POST /analyses/save → Analysis + Greeks rows persisted
```

Every hop in this chain is intra-origin only in the **committed** configuration, because the Axios `baseURL` is hardcoded to `http://localhost:8000` (see below) rather than derived from an environment variable such as `VITE_API_URL`.

## Environment variable usage

| Variable | Declared where | Actually read by code? |
|---|---|---|
| `SECRET_KEY` | README, `auth.py` | ✅ Yes — `auth.py` calls `os.getenv("SECRET_KEY")` and hard-fails if unset. |
| `DATABASE_URL` | README only | ❌ **No.** `database.py` hardcodes `sqlite:///./optionflow.db`. The env var is documented but never referenced by any Python file in the repo. |
| `ALGORITHM` | README only | ❌ No — `auth.py` hardcodes `ALGORITHM = "HS256"` as a Python constant. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | README only | ❌ No — `auth.py` hardcodes `ACCESS_TOKEN_EXPIRE_HOURS = 24` instead. |
| Frontend API base URL | Not documented at all | ❌ No — hardcoded in `src/api/client.js`, no `import.meta.env.VITE_*` usage anywhere in the frontend. |

This mismatch between README-documented configuration and actual code behavior is a recurring theme throughout this audit — treat the README's "Environment Variables" section as aspirational, not descriptive of current behavior, apart from `SECRET_KEY`.

## Third-party integrations

| Integration | Purpose | Status |
|---|---|---|
| `yfinance` | Live/last-close stock price | Implemented, single source, no fallback, no retry/backoff |
| `python-jose` + `passlib[bcrypt]` | Auth | Implemented and functional |
| Chart.js / `react-chartjs-2` | Option value chart | Implemented, single line chart only |
| Supabase (Postgres) | README claims this is prod DB | **Not wired into code at all** |
| Vercel / Railway | README claims these host the app | No config files for either exist in the repo |

## Intended vs. actual architecture

The README describes a three-tier production deployment (Vercel → Railway → Supabase) with environment-driven configuration. The **actual code** implements a fully hardcoded, localhost-only, SQLite-backed single-tier setup. This isn't necessarily wrong for a project at this stage — but it means the README is describing a target state, not the current one, and anyone deploying from this repo as-is will get a non-functional site (frontend) and a database that resets on redeploy (backend), regardless of hosting provider correctness.
