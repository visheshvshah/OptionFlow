# 02 — Functional Issues

---
### Issue #1 — Typing a ticker without selecting an autocomplete suggestion silently desyncs price and label
**Severity:** Medium
**Category:** Functional / Frontend
**Location:** `optionflow_frontend/src/components/StockSearch.jsx` (`handleInputChange`, `handleSelect`), `optionflow_frontend/src/pages/Dashboard.jsx` (`ticker` state)
**Confidence:** Confirmed

**Description:** `handleInputChange` calls `onChange(nextValue)` on every keystroke, which updates `Dashboard`'s `ticker` state to whatever raw text the user typed. `stockPrice`/`strikeK`, however, are only updated inside `onStockSelect`, which is only invoked from `handleSelect` (clicking or Enter-ing an autocomplete row). If the user types a ticker that isn't in the local 100-stock list, or types and never picks a suggestion, `ticker` no longer matches `stockPrice`/`strikeK` — the analysis will run against the last-fetched price under a different ticker label.

**Root Cause:** Two independent state updates (`ticker` on every keystroke vs. `stockPrice` only on explicit selection) with no reconciliation or disabling of "Analyse" until a price has actually been fetched for the currently-displayed ticker text.

**Impact:** A user can run and save an "analysis" of RELIANCE priced at whatever HDFCBANK last cost, with no error shown.

**Recommended Solution:** Disable "EXECUTE: ANALYSE" until `fetchedPrice` corresponds to the exact current `ticker` value; clear `fetchedPrice`/`stockPrice` whenever the raw input text changes without a matching selection.
**Best Industry Practice:** Treat "selected entity" and "free-text query" as distinct pieces of state; derive the analyse-button's enabled state from whether a valid selection exists, not from text presence.
**Estimated Difficulty:** Low **Estimated Time:** 1–2 hrs **Priority:** Medium
**Files to modify:** `StockSearch.jsx`, `Dashboard.jsx`
**Testing Required:** Manual — type text without selecting, confirm button disabled; select then edit text, confirm mismatch handled.

---
### Issue #2 — No server-side validation on option parameters allows divide-by-zero / NaN responses
**Severity:** Medium
**Category:** Functional / Backend
**Location:** `optionflow_backend/routers/analyse_routes.py` (`AnalyseRequest`), `optionflow_backend/quant/black_scholes.py` (`calculate_d1`)
**Confidence:** Confirmed

**Description:** `calculate_d1` divides by `sigma * np.sqrt(T)`. `AnalyseRequest` (a plain Pydantic `BaseModel`) accepts any `float` for `sigma`/`expiry_T`, including `0` or negative values. The React sliders constrain input (σ ≥ 0.05, T ≥ 0.08), but the API itself has no `gt=0` constraint, so anyone calling `/analyse` directly (Swagger UI at `/docs`, curl, Postman) with `sigma: 0` gets a `ZeroDivisionError`/`inf`/`nan` propagating into a `200 OK` response containing `NaN` JSON (which most JSON parsers choke on) instead of a clean `422`.

**Root Cause:** Validation logic lives only in the UI (slider min/max), not in the API schema.

**Impact:** Malformed but "successful" responses, or unhandled exceptions returned as opaque `500`s to any non-UI client.

**Recommended Solution:** Add Pydantic field constraints, e.g. `sigma: float = Field(gt=0)`, `expiry_T: float = Field(gt=0)`, `stock_price: float = Field(gt=0)`, `strike_K: float = Field(gt=0)`.
**Best Industry Practice:** Never rely on client-side validation alone for financial calculation inputs; validate at the API boundary.
**Estimated Difficulty:** Low **Estimated Time:** 30 min **Priority:** Medium
**Files to modify:** `analyse_routes.py`, `history_routes.py` (same request shape)
**Testing Required:** Unit test posting `sigma=0`, `expiry_T=0`, negative `strike_K`; expect `422`.

---
### Issue #3 — Monte Carlo pricer is not actually stochastic (fixed random seed)
**Severity:** Low–Medium
**Category:** Functional / Quant correctness
**Location:** `optionflow_backend/quant/monte_carlo.py`
**Confidence:** Confirmed

**Description:** `np.random.seed(42)` is called at the top of every invocation of `monte_carlo_call`, so every request with the same `(S, K, r, σ, T)` produces the exact same "simulated" draws, and — more subtly — repeated calls within the same process **share the global NumPy RNG state after reseeding**, meaning the "simulation" is fully deterministic per input rather than a genuine independent draw.

**Root Cause:** A fixed seed was presumably added for reproducible demo numbers (matching the README's "Validation" table), but it was never removed/parameterized for real usage.

**Impact:** The product's stated value proposition — "three independent methods converge, confirming mathematical consistency" — is weakened, since the MC result isn't actually an independent stochastic check; it's a cached-looking constant for a given input.

**Recommended Solution:** Remove the fixed seed for production use (or accept an optional `seed` parameter defaulting to `None`), and consider adding a 95% confidence interval on the MC estimate to make its stochastic nature visible/useful to the user.
**Best Industry Practice:** Seed only in tests, never in the code path that computes user-facing results.
**Estimated Difficulty:** Low **Estimated Time:** 1 hr (incl. adding CI display) **Priority:** Low
**Files to modify:** `quant/monte_carlo.py`, `analyse_routes.py`, `Dashboard.jsx` (to surface CI)
**Testing Required:** Confirm repeated calls with identical inputs now vary slightly; confirm CI width shrinks as `num_paths` increases.

---
### Issue #4 — "Comparison" tab divides by `analysis.bs_price`, which can be 0
**Severity:** Low
**Category:** Functional / Frontend
**Location:** `optionflow_frontend/src/pages/Dashboard.jsx` (`comparisonRows`, error % calculation)
**Confidence:** Confirmed

**Description:** `error = Math.abs((row.diff / analysis.bs_price) * 100)`. A deep out-of-the-money option (e.g., very low strike-to-spot ratio combined with near-zero time value) can price at `0.00`, producing `Infinity%` or `NaN%` in the comparison table with no guard.

**Recommended Solution:** Guard the division (`analysis.bs_price > 0 ? ... : 'N/A'`).
**Best Industry Practice:** Always guard percentage-of-baseline calculations against a zero baseline.
**Estimated Difficulty:** Trivial **Estimated Time:** 15 min **Priority:** Low
**Files to modify:** `Dashboard.jsx`
**Testing Required:** Force a near-zero `bs_price` scenario and confirm no `Infinity%`/`NaN%` renders.

---
### Issue #5 — Only European **call** pricing is supported; no put option path anywhere
**Severity:** Low (scope gap, not a bug per se — cross-referenced in `10_Missing_Features.md`)
**Category:** Functional
**Location:** All of `quant/`, `analyse_routes.py`
**Confidence:** Confirmed
**Description:** Every pricer (`black_scholes_call`, `crank_nicolson_call`, `monte_carlo_call`) is hardcoded to the call payoff (`max(S-K, 0)`). There is no put-call parity check, no put pricing endpoint, and the UI has no call/put toggle.
**Recommended Solution:** Add a `option_type: Literal["call","put"]` parameter threaded through all three pricers and the request schema; use `max(K-S,0)` payoff / adjusted BS put formula for puts.
**Estimated Difficulty:** Medium **Estimated Time:** 4–6 hrs **Priority:** Low (feature, not defect)

---
### Issue #6 — No 401-driven logout: expired/invalid JWTs surface as generic errors, not a redirect to login
**Severity:** Medium
**Category:** Functional / Frontend Auth
**Location:** `optionflow_frontend/src/api/client.js` (only a request interceptor exists — no response interceptor)
**Confidence:** Confirmed
**Description:** If a token expires mid-session (24h TTL) or is otherwise rejected, every subsequent authenticated call returns `401`. Nothing in `client.js`, `AuthContext.jsx`, or the page components listens for `401` globally; each page just shows its own generic error string ("ERR: UNABLE_TO_LOAD_HISTORY", "Analysis failed."). The user is left authenticated-looking in the UI (Navbar still shows their email, `/dashboard` still renders) while every action silently fails.
**Recommended Solution:** Add an Axios response interceptor that, on `401`, calls `logout()` and redirects to `/login` with a "session expired" message.
**Best Industry Practice:** Centralize auth-failure handling at the HTTP client layer, not per-component.
**Estimated Difficulty:** Low **Estimated Time:** 1–2 hrs **Priority:** Medium
**Files to modify:** `api/client.js`, `AuthContext.jsx`
**Testing Required:** Manually expire/corrupt a token and confirm automatic redirect + message.
