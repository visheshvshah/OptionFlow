# 03 — API / Stock Data Pipeline Issues

This is the highest-priority section of the audit, since "the stock graph doesn't load" is explicitly called out as a symptom. Tracing the full path from UI to external API:

```
StockSearch.jsx (handleSelect)
   → fetchStockPrice(ticker)                [src/api/client.js]
       → axios GET `${baseURL}/stock/price?ticker=...`   baseURL = 'http://localhost:8000'
           → FastAPI stock_routes.get_stock_price(ticker, current_user=Depends(get_current_user))
               → get_reliable_price(ticker)
                   → yfinance.Ticker(ticker).history(period="5d")
                   → price = last row's Close
               → 200 { ticker, price, note } | 404 if empty history
```

---
### Issue #1 — Frontend API base URL is hardcoded to `localhost:8000` — this is the actual reason the stock graph doesn't load once deployed
**Severity:** Critical
**Category:** API Integration
**Location:** `optionflow_frontend/src/api/client.js`, line 4: `baseURL: 'http://localhost:8000'`
**Confidence:** Confirmed

**Description:** The single Axios instance used for every API call in the app (`signup`, `login`, `fetchStockPrice`, `analyseOption`, `saveAnalysis`, `getHistory`, `deleteAnalysis`) is created with a hardcoded `baseURL` pointing at the developer's local machine. There is no `import.meta.env.VITE_API_URL` (or equivalent) anywhere in the frontend, and no `.env` / `.env.production` file exists in the repo (correctly gitignored, but also never created with a real value).

**Root Cause:** The API URL was never externalized into a build-time environment variable before the "deploy to Vercel" step described in the README.

**Evidence:**
```js
const api = axios.create({
  baseURL: 'http://localhost:8000',
  ...
```

**Impact:** Once the frontend is built and deployed to Vercel (or any host other than the developer's own machine), **every single network call the app makes fails** — not just the stock price/graph. Login, signup, analyse, history — all of it. From the browser's perspective this looks like the browser trying to reach `http://localhost:8000` from a visitor's machine, which will either hang, get refused, or (if the visitor happens to be running something on port 8000) hit the wrong service entirely. This single line explains the reported symptom far more completely than a Yahoo Finance/CORS/rate-limit theory would.

**Recommended Solution:**
```js
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
  ...
```
Set `VITE_API_URL=https://optionflow-api.railway.app` (or whatever the actual backend host is) as a Vercel Environment Variable for the Production/Preview environments.
**Best Industry Practice:** Never hardcode environment-specific URLs; inject them at build time via `VITE_*` env vars, and fail loudly in dev if unset.
**Estimated Difficulty:** Trivial **Estimated Time:** 15 min (+ redeploy) **Priority:** P0 — blocks everything else
**Files to modify:** `src/api/client.js`, Vercel project settings
**Dependencies:** None — do this first.
**Testing Required:** Deploy preview, confirm login/signup/price fetch/analyse all succeed against the live backend URL.

---
### Issue #2 — Single data source (`yfinance`) with no fallback provider
**Severity:** High
**Category:** API Integration / Resilience
**Location:** `optionflow_backend/routers/stock_routes.py`
**Confidence:** Confirmed

**Description:** `get_reliable_price` wraps exactly one call to `yfinance.Ticker(ticker).history(period="5d")` in a `try/except Exception` that just `print()`s and returns `(None, None)` on any failure. `yfinance` itself scrapes/uses undocumented Yahoo endpoints; it is well known in the Python community to break periodically without notice, rate-limit aggressively, or return empty frames during Yahoo-side outages. There is no fallback to a second provider (Polygon, Finnhub, AlphaVantage, TwelveData — none are integrated anywhere in this repo despite being common alternatives).

**Root Cause:** MVP scope only implemented one provider; no circuit breaker/fallback chain.

**Impact:** Any Yahoo-side hiccup (common) makes the "live price" feature — a headline feature per the README — fail for all users simultaneously, surfaced to the user only as `[!] Could not fetch price for X. Market may be closed or ticker invalid.`

**Recommended Solution:** Add at least one fallback provider behind the same interface (e.g., try `yfinance`, then Finnhub free tier), and distinguish "ticker genuinely invalid" (4xx, don't retry) from "provider unavailable" (5xx-style, retry/fallback) in the error path — right now both collapse into the same generic 404.
**Best Industry Practice:** Provider abstraction + fallback chain + circuit breaker for any single external dependency a core feature relies on.
**Estimated Difficulty:** Medium **Estimated Time:** 1–2 days **Priority:** High
**Files to modify:** `stock_routes.py` (extract a `PriceProvider` interface)
**Testing Required:** Mock `yfinance` failure, confirm fallback path triggers; mock both failing, confirm clean error.

---
### Issue #3 — `get_reliable_price` swallows the real exception and returns an undifferentiated `None`
**Severity:** Medium
**Category:** API / Error Handling
**Location:** `optionflow_backend/routers/stock_routes.py`
**Confidence:** Confirmed
**Description:** `except Exception as e: print(f"yfinance error: {e}")` — the actual error (network timeout vs. bad ticker vs. Yahoo schema change vs. rate limit) is discarded to stdout instead of structured logging, and the caller can't distinguish failure modes. Every failure becomes the same generic 404 message shown in `03_API_Issues.md` #2 above.
**Recommended Solution:** Use the `logging` module with the exception type/message captured, and consider surfacing a distinct status/message for rate-limit vs. not-found vs. network-error cases.
**Best Industry Practice:** Structured logging with correlation IDs for all external API failures; never rely on `print()` in a service meant to run under a process manager (`print` output is easy to lose depending on host logging config).
**Estimated Difficulty:** Low **Estimated Time:** 1 hr **Priority:** Medium
**Files to modify:** `stock_routes.py`, add `logging` config in `main.py`

---
### Issue #4 — No caching on price lookups
**Severity:** Low–Medium
**Category:** API / Performance / Cost
**Location:** `stock_routes.py`
**Confidence:** Confirmed
**Description:** Every `/stock/price` call hits `yfinance` fresh, even if the same ticker was requested seconds ago by the same or a different user. No TTL cache (in-memory dict, Redis, or `functools.lru_cache` with expiry) exists.
**Impact:** Unnecessary latency and higher risk of Yahoo-side rate limiting under concurrent users.
**Recommended Solution:** Add a short-TTL (e.g., 30–60s) cache keyed by normalized ticker, in-memory for a single instance or Redis if scaling to multiple backend instances.
**Estimated Difficulty:** Low **Estimated Time:** 2–3 hrs **Priority:** Medium

---
### Issue #5 — Ticker normalization is NSE-only and silent
**Severity:** Low
**Category:** API / Correctness
**Location:** `stock_routes.py`: `if "." not in ticker: ticker += ".NS"`
**Confidence:** Confirmed
**Description:** Any ticker without a `.` gets `.NS` appended, silently assuming NSE (India). This matches the product's stated NSE focus, but a US ticker like `AAPL` typed without a suffix becomes `AAPL.NS` (a non-existent NSE symbol) and fails with the generic "ticker invalid" message rather than a message clarifying the exchange assumption.
**Recommended Solution:** Either explicitly scope the UI/copy to "NSE-only" (already mostly true via the hardcoded `NSE_STOCKS` list) or detect/support multiple exchange suffixes and communicate which one was assumed in the response `note`.
**Estimated Difficulty:** Low **Estimated Time:** 1 hr **Priority:** Low

---
### Issue #6 — CORS is wide open (`allow_origins=["*"]`)
Cross-referenced in full under `08_Security_Report.md` #1 — included here because it's the first thing to check when "API calls fail in the browser but work in Swagger/curl," which is a common misdiagnosis path for the localhost-URL bug in Issue #1. For the record: CORS is **not** actually the cause of the reported graph failure — the request in the broken deployment never leaves the visitor's browser in a way that reaches the real backend at all, so it never gets far enough to hit a CORS rule.
