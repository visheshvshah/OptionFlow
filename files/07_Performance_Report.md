# 07 — Performance Report

The app is small enough that nothing here is catastrophic today, but several choices won't scale past a handful of concurrent users.

---
### Issue #1 — Crank-Nicolson solver uses dense `numpy.linalg.solve` on a tridiagonal system, 1,000 times per request
**Severity:** Medium
**Category:** Performance / Algorithmic efficiency
**Location:** `optionflow_backend/quant/finite_difference.py`
**Confidence:** Confirmed
**Description:** The matrices `A` and `B` are tridiagonal by construction (only diagonal ± 1 off-diagonals are populated), but they're built and stored as full dense `(M-1)×(M-1)` NumPy arrays (default `M=100` → 99×99), and `np.linalg.solve(A, rhs)` is called inside a loop that runs `N=1000` times per single `/analyse` request. Dense LU decomposition is `O(n³)` where a tridiagonal (Thomas algorithm) solve is `O(n)` — roughly a 99²× unnecessary computational overhead per timestep, ×1000 timesteps.
**Root Cause:** Implemented directly from the mathematical definition without exploiting the matrix's sparsity structure.
**Impact:** Every `/analyse` call pays for ~1000 dense 99×99 solves instead of 1000 O(n) tridiagonal solves. At this specific size NumPy/LAPACK is fast enough that this is not yet user-visible (likely well under a second), but it doesn't scale gracefully if grid resolution (`M`, `N`) is ever increased for accuracy, and it's needless CPU burn multiplied across concurrent requests.
**Recommended Solution:** Replace the dense solve with the Thomas algorithm (or `scipy.linalg.solve_banded`, which is built for exactly this tridiagonal case) — same numerical result, dramatically less compute.
**Best Industry Practice:** Always match the linear-algebra routine to the matrix's actual structure; dense solvers on sparse/banded systems are a classic and easily-fixed inefficiency.
**Estimated Difficulty:** Medium **Estimated Time:** 3–4 hrs (implement + validate against existing dense-solve output to confirm numerical parity) **Priority:** Medium
**Files to modify:** `quant/finite_difference.py`
**Testing Required:** Confirm new solver's output matches the current dense-solve output within numerical tolerance across a range of (S,K,σ,r,T); benchmark before/after.

---
### Issue #2 — No caching layer anywhere (price lookups, or repeated identical `/analyse` calls)
**Severity:** Medium (duplicate reference to `03_API_Issues.md` #4 for the price side)
**Category:** Performance
**Location:** `stock_routes.py`, `analyse_routes.py`
**Confidence:** Confirmed
Neither the external price lookup nor the (deterministic, given fixed inputs) pricing computation is cached. Two users pricing the same RELIANCE @ K=2500 within the same minute each trigger a fresh Yahoo Finance round-trip and a fresh full compute (including the 1000-iteration FD solve above).
**Recommended Solution:** Short-TTL cache for prices (see API report); optionally memoize `/analyse` responses keyed by the rounded input tuple for a few seconds if this becomes a bottleneck under load.
**Estimated Difficulty:** Low–Medium **Estimated Time:** 2–4 hrs **Priority:** Medium

---
### Issue #3 — Monte Carlo runs a full 10,000-path vectorized simulation synchronously inline with the other two (fast) methods
**Severity:** Low
**Category:** Performance
**Location:** `quant/monte_carlo.py`, called synchronously in `analyse_routes.analyse`
**Confidence:** Confirmed
**Description:** This is vectorized NumPy (not a Python loop), so it's genuinely fast at 10,000 paths — not currently a real bottleneck. Flagged only because it's a common temptation to raise `num_paths` for a "more impressive" convergence demo without noticing the FD solver (Issue #1) is the actual cost driver; if MC paths are scaled up significantly, watch memory (each path draw + broadcast currently one array of 10,000 floats — trivial; would only matter at 10⁷+ paths).
**Estimated Difficulty:** N/A (informational) **Priority:** Low

---
### Issue #4 — All three pricing routes are synchronous `def`, not `async def` — correct here, but worth noting *why*
**Severity:** Informational (not a bug)
**Category:** Performance / Async correctness
**Location:** `analyse_routes.py`, `stock_routes.py` (both use `def`, not `async def`)
**Confidence:** Confirmed
**Description:** Because `yfinance` and the NumPy/SciPy quant code are blocking, synchronous calls, using plain `def` here is actually the **correct** FastAPI pattern — FastAPI automatically runs sync path operations in a thread pool so they don't block the async event loop. This is called out explicitly so it is **not** mistakenly "fixed" into `async def` (which would block the event loop on every request, an actual regression) during future refactors.
**Estimated Difficulty:** N/A **Priority:** N/A (no action needed — documented to prevent a future regression)

---
### Issue #5 — Frontend: no code-splitting/lazy-loading of routes
**Severity:** Low
**Category:** Performance / Bundle size
**Location:** `App.jsx` — all page components are statically imported
**Confidence:** Confirmed
**Description:** `Login`, `Signup`, `Dashboard` (which pulls in all of Chart.js), and `History` are all imported eagerly at the top of `App.jsx`. Chart.js is a non-trivial dependency; a visitor landing on `/` or `/login` downloads the charting library bundle before ever reaching the dashboard.
**Recommended Solution:** `React.lazy()` + `Suspense` for `Dashboard` and `History` at minimum, since those are the only routes needing Chart.js.
**Estimated Difficulty:** Low **Estimated Time:** 1–2 hrs **Priority:** Low

---
### Issue #6 — No memoization guard around `Dashboard`'s chart re-render dependencies beyond `useMemo` already in place
**Severity:** Informational
**Category:** Performance
**Location:** `Dashboard.jsx`
**Confidence:** Confirmed
**Description:** `chartData` and `comparisonRows` are already correctly wrapped in `useMemo` with tight dependency arrays — this is good practice already present in the code, called out so it isn't mistakenly "re-fixed." No further action needed here.
