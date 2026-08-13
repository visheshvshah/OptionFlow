# 12 — Implementation Roadmap

Ordered by dependency — each week assumes the prior week's blockers are cleared. Estimates assume one engineer, part-time.

## Week 1 — Unblock deployment (P0, everything else is moot until this lands)
1. Externalize frontend API base URL to `VITE_API_URL`; set it in Vercel env config. (`03_API_Issues.md` #1 / `06_Deployment_Issues.md` #1)
2. Fix `database.py` to read `DATABASE_URL` from env, with SQLite fallback for local dev only. (`05_Backend_Issues.md` #1)
3. Point production `DATABASE_URL` at the actual Supabase Postgres instance; add `psycopg2-binary` to `requirements.txt`; run signup/login/save/history/delete end-to-end against it.
4. Fix `CORS allow_origins` to the real production frontend origin (do this once the final domain is settled per item 6). (`08_Security_Report.md` #1)
5. Resolve the Vercel project-naming issue and update the README's live-demo link. (`06_Deployment_Issues.md` #5)
6. Commit deployment manifests: `Procfile`/`railway.toml` for backend, `.nvmrc`/`vercel.json` for frontend. (`06_Deployment_Issues.md` #2, #3)

## Week 2 — Close the security/data-integrity gaps
7. Remove debug `console.log`s leaking request/auth info. (`04_Frontend_Issues.md` #1)
8. Add Pydantic field constraints (`gt=0`) on all option-parameter inputs to stop divide-by-zero/NaN responses. (`02_Functional_Issues.md` #2)
9. Switch `email: str` → `EmailStr`; add minimum password length. (`05_Backend_Issues.md` #5 / `08_Security_Report.md` #6)
10. Add rate limiting to `/auth/login` and `/auth/signup`. (`08_Security_Report.md` #3)
11. Pin all backend dependency versions; remove the unused `pydantic-settings` dep or adopt it properly for centralized config. (`05_Backend_Issues.md` #3, #4)
12. Add a global 401 → logout/redirect interceptor on the frontend. (`02_Functional_Issues.md` #6)

## Week 3 — Fix functional correctness bugs
13. Fix the ticker/price desync bug (disable Analyse until selection matches displayed ticker text). (`02_Functional_Issues.md` #1)
14. Remove the Monte Carlo fixed seed; add and display a 95% confidence interval. (`02_Functional_Issues.md` #3 / `10_Missing_Features.md`)
15. Guard the Comparison tab's percentage-error calculation against a zero `bs_price`. (`02_Functional_Issues.md` #4)
16. Add structured logging (replace the lone `print()`) across all routers; distinguish "ticker invalid" from "provider unavailable" in `/stock/price` errors. (`05_Backend_Issues.md` #6 / `03_API_Issues.md` #3)
17. Add a React Error Boundary around the app. (`04_Frontend_Issues.md` #6)

## Week 4 — Performance & resilience
18. Replace the dense-matrix Crank-Nicolson solve with a tridiagonal (Thomas algorithm / `solve_banded`) solve. (`07_Performance_Report.md` #1)
19. Add a short-TTL cache for `/stock/price` lookups. (`03_API_Issues.md` #4 / `07_Performance_Report.md` #2)
20. Add a second price-provider fallback behind the same interface as `yfinance`. (`03_API_Issues.md` #2)
21. Add pagination to `/analyses/history` and the History page UI. (`05_Backend_Issues.md` #7)

## Week 5 — Quality gates & UX polish
22. Set up CI (lint + build + whatever tests exist by this point) for both frontend and backend. (`06_Deployment_Issues.md` #6 / `11_Tech_Debt.md` #3)
23. Write unit tests for the entire `quant/` module against the README's own validation numbers, then FastAPI route tests. (`11_Tech_Debt.md` #1)
24. Add a responsive breakpoint collapsing the Dashboard grid on mobile; run an accessibility (contrast + ARIA) pass on `StockSearch` and the sliders. (`09_UI_UX_Report.md` #1, #2)
25. Consolidate the three nested git repositories into one deliberate structure (monorepo or submodules) and add `.env.example` files. (`11_Tech_Debt.md` #7, #8)

---

## Top 25 Highest-Impact Fixes, in dependency order

1. Fix hardcoded `localhost:8000` API URL in `client.js` → env-driven `VITE_API_URL`
2. Fix `database.py` to read `DATABASE_URL` from environment
3. Wire production `DATABASE_URL` to actual Postgres/Supabase instance
4. Resolve Vercel project name / domain, update README link
5. Scope `CORS allow_origins` to the real production frontend origin
6. Commit deployment manifests (`Procfile`, `vercel.json`/`.nvmrc`)
7. Remove production `console.log` leaks in `client.js`/`StockSearch.jsx`
8. Add `gt=0` validation on option-parameter request schemas
9. Switch to `EmailStr`, add password minimum length
10. Add rate limiting on auth endpoints
11. Pin backend dependency versions in `requirements.txt`
12. Add global 401 interceptor with auto-logout/redirect on frontend
13. Fix ticker/price desync bug in `StockSearch`/`Dashboard`
14. Remove Monte Carlo's fixed seed; add confidence interval
15. Guard zero-division in Comparison tab error-percentage calc
16. Replace `print()` with structured logging; differentiate error types in `/stock/price`
17. Add a React Error Boundary
18. Replace dense Crank-Nicolson solve with tridiagonal solve
19. Add TTL cache for `/stock/price`
20. Add a fallback price provider alongside `yfinance`
21. Paginate `/analyses/history`
22. Stand up CI (lint + build, then tests)
23. Write `quant/` unit tests against README's validation numbers
24. Add responsive breakpoint + accessibility pass
25. Consolidate nested git repos; add `.env.example`
