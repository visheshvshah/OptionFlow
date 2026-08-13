# 04 — Frontend Issues

---
### Issue #1 — Debug `console.log` statements leak request internals and auth-token presence to production console
**Severity:** Medium
**Category:** Frontend / Security hygiene
**Location:** `src/api/client.js` (interceptor), `src/components/StockSearch.jsx` (`handleSelect`)
**Confidence:** Confirmed

**Evidence:**
```js
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('optionflow_token');
  console.log('API request config before auth:', config);
  ...
  console.log('API request config after auth:', config);
  return config;
});
```
and in `StockSearch.jsx`:
```js
console.log('Fetching price for:', selectedStock.ticker);
const token = localStorage.getItem('optionflow_token');
console.log('Auth token present:', Boolean(token));
...
console.log('Price response:', response.data);
```

**Impact:** Every deployed build ships these logs. While the raw JWT string isn't printed, the full Axios `config` object (headers, including the `Authorization` header once set) is dumped to the console on **every request**, which is unnecessary exposure in a shared/screen-shared/support-session context, and is simply leftover debug scaffolding that shouldn't reach production.

**Recommended Solution:** Remove these `console.log` calls, or gate them behind `if (import.meta.env.DEV)`.
**Best Industry Practice:** Never log full request configs or auth headers, even in development; strip debug logging before shipping via lint rule (`no-console`) enforced in CI.
**Estimated Difficulty:** Trivial **Estimated Time:** 15 min **Priority:** Medium
**Files to modify:** `api/client.js`, `StockSearch.jsx`

---
### Issue #2 — No global 401 handling (duplicate of `02_Functional_Issues.md` #6, included here for completeness)
See `02_Functional_Issues.md` #6.

---
### Issue #3 — JWT stored in `localStorage`
**Severity:** Medium (cross-referenced fully in `08_Security_Report.md` #2)
**Location:** `AuthContext.jsx`, `api/client.js`
**Confidence:** Confirmed
`localStorage` is readable by any JavaScript running on the page, making the token exfiltratable via any XSS. See Security report for full treatment and recommended alternative.

---
### Issue #4 — Autocomplete list is a hardcoded ~100-ticker array; large mismatch with backend's actual ticker support
**Severity:** Low–Medium
**Category:** Frontend / Search
**Location:** `src/data/stocks.js`, `src/components/StockSearch.jsx`
**Confidence:** Confirmed
**Description:** `StockSearch` only offers suggestions from a static, hand-curated `NSE_STOCKS` array (~100 entries). The backend, via `yfinance`, can actually resolve prices for any valid ticker/exchange combination. This means: (a) the autocomplete undersells backend capability — there's no way to select-and-fetch a valid ticker outside the ~100-item list through the intended flow, and (b) the list will silently go stale (delistings, renames, new listings) since it's hand-maintained rather than sourced from an index.
**Root Cause:** No ticker-database service/API; a static array was used as a placeholder.
**Recommended Solution:** For the current scale, this is a reasonable stopgap, but note it explicitly in the roadmap: replace with a real symbol-search endpoint (NSE's own symbol list or a provider's `/search` endpoint) with server-side prefix/fuzzy matching, so the autocomplete stays in sync with what the pricing endpoint can actually serve.
**Estimated Difficulty:** Medium **Estimated Time:** 1 day **Priority:** Low-Medium

*(Note: contrary to a generic checklist's assumption, this component already implements substring matching over both ticker and name, arrow-key navigation, and `useMemo`-based filtering — it is not missing autocomplete or "requiring users to type the complete ticker." Debounce is unnecessary here since filtering is a synchronous in-memory array operation with no network call per keystroke.)*

---
### Issue #5 — Manual price entry accepts any positive number, including implausible values, without a sanity bound
**Severity:** Low
**Category:** Frontend / Validation
**Location:** `StockSearch.jsx` (`handleManualPriceConfirm`)
**Confidence:** Confirmed
**Description:** `if (isNaN(price) || price <= 0)` is the only guard. A user could enter `0.001` or `99999999` as a manual fallback price with no warning, which then flows straight into option pricing math and can produce nonsensical Greeks with no explanation.
**Recommended Solution:** Add a soft sanity range check (e.g., warn if outside 0.01–1,000,000) — not a hard block, since manual entry exists precisely for edge cases, but a confirmation nudge.
**Estimated Difficulty:** Trivial **Estimated Time:** 30 min **Priority:** Low

---
### Issue #6 — No error boundary; a single component throw blanks the whole app
**Severity:** Low–Medium
**Category:** Frontend / Resilience
**Location:** `App.jsx`, `main.jsx`
**Confidence:** Confirmed
**Description:** There is no React Error Boundary anywhere in the tree. An unexpected runtime error in, e.g., the chart-rendering code (`chartData` assumes `analysis.bs_price` is always a number) would unmount the whole React tree to a blank white screen with only a console stack trace, rather than a contained fallback UI.
**Recommended Solution:** Wrap `<App />` (or at least `<Dashboard />`) in an Error Boundary component with a friendly retry UI.
**Estimated Difficulty:** Low **Estimated Time:** 1–2 hrs **Priority:** Medium

---
### Issue #7 — Extensive inline-style duplication instead of shared style constants/CSS classes
**Severity:** Low (maintainability, cross-referenced in `11_Tech_Debt.md` #4)
**Location:** Every page component
**Confidence:** Confirmed
Nearly identical `style={{ padding: 20 }}` / color-token objects are repeated dozens of times across `Dashboard.jsx`, `History.jsx`, `Login.jsx`, `Signup.jsx`, `Landing.jsx`. This isn't a functional bug, but it means a single design tweak (e.g., changing the card padding) requires find-and-replace across five files instead of one CSS class or shared style object.
**Recommended Solution:** Extract shared inline-style objects into a `theme.js`/`styles.js` module, or migrate to CSS Modules / a utility framework.
**Estimated Difficulty:** Medium **Estimated Time:** 1 day **Priority:** Low

---
### Issue #8 — Grid layout may break on narrow viewports
**Severity:** Low (cross-referenced fully in `09_UI_UX_Report.md`)
**Location:** `Dashboard.jsx`: `gridTemplateColumns: 'minmax(300px, 1fr) 2fr'`
**Confidence:** Confirmed — `index.css` (212 lines) contains **zero** `@media` rules.
A fixed `minmax(300px, ...)` column on a two-column grid with no responsive breakpoint will cause horizontal overflow or awkward squeezing on viewports under ~600–650px (most phones in portrait), since nothing collapses this to a single column below a breakpoint.
