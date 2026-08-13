# 13 — Bug / Fix Checklist

## Critical / P0
- [ ] Fix hardcoded `http://localhost:8000` API base URL in `src/api/client.js`
- [ ] Fix `database.py` to actually read `DATABASE_URL` from environment (currently hardcoded to SQLite)
- [ ] Wire production `DATABASE_URL` to real Postgres/Supabase instance and verify end-to-end

## High
- [ ] Scope `CORS allow_origins` down from `["*"]` to the real production frontend origin
- [ ] Commit deployment manifests (`Procfile`/`railway.toml`, `vercel.json`/`.nvmrc`) — currently none exist
- [ ] Resolve Vercel project-name collision and update README's live-demo URL
- [ ] Add a responsive breakpoint for the Dashboard's two-column grid (no `@media` rules exist anywhere)

## Medium
- [ ] Remove production `console.log` leaks of request/auth-token info (`client.js`, `StockSearch.jsx`)
- [ ] Add `gt=0` Pydantic validation on `sigma`, `expiry_T`, `stock_price`, `strike_K` to prevent divide-by-zero/NaN responses
- [ ] Switch `email: str` to `EmailStr`; add a minimum password length
- [ ] Add rate limiting to `/auth/login` and `/auth/signup`
- [ ] Pin all dependency versions in `requirements.txt`
- [ ] Add a global 401 → auto-logout/redirect interceptor on the frontend
- [ ] Fix the ticker/price desync bug (typing without selecting an autocomplete suggestion)
- [ ] Add structured logging (`logging` module) in place of the sole `print()` call; differentiate "ticker invalid" vs. "provider unavailable" in `/stock/price` errors
- [ ] Add a React Error Boundary around the app
- [ ] Add a fallback stock-price provider alongside `yfinance`
- [ ] Add a short-TTL cache for `/stock/price` lookups
- [ ] Set up CI (lint + build) for both frontend and backend
- [ ] Add ARIA roles to the autocomplete listbox and `aria-valuetext` to the parameter sliders
- [ ] Add Alembic migrations instead of relying solely on `create_all`

## Low / Nice-to-have
- [ ] Remove Monte Carlo's fixed `np.random.seed(42)`; add a 95% confidence interval to the estimate
- [ ] Guard the Comparison tab's percentage-error calculation against a zero `bs_price`
- [ ] Replace the dense Crank-Nicolson matrix solve with a tridiagonal (Thomas algorithm) solve
- [ ] Paginate `/analyses/history`
- [ ] Remove the unused `pydantic-settings` dependency (or adopt it for centralized config)
- [ ] Add lazy-loading/code-splitting for the `Dashboard`/`History` routes (defers Chart.js download)
- [ ] Extract duplicated inline style objects into a shared theme module
- [ ] Add `.env.example` files for both frontend and backend
- [ ] Consolidate the three nested git repositories into one deliberate structure (monorepo or submodules)
- [ ] Remove the stray root-level `package-lock.json`
- [ ] Add put-option pricing (currently call-only across all three models)
- [ ] Add password-reset and email-verification flows
- [ ] Replace the static 100-ticker autocomplete list with a real/queryable symbol database
- [ ] Add unit tests for `quant/` against the README's own stated validation numbers
- [ ] Add a first-run onboarding hint on the Dashboard before any analysis has been executed
- [ ] Persist and display the price source (`LIVE_PRICE`/`MANUAL_PRICE_SET`/`LAST_CLOSE_PRICE`) in saved History entries
- [ ] Add security headers middleware (HSTS, X-Content-Type-Options, X-Frame-Options) for defense-in-depth
- [ ] Enable Dependabot / add `pip-audit`+`npm audit` to CI once CI exists
