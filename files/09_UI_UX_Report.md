# 09 — UI / UX Report

The terminal/Bloomberg-inspired dark theme is distinctive and consistently applied (monospace fonts, `[ BRACKETED_BUTTONS ]`, `SYS.` prefixes) — this is a real design point-of-view, not generic template output, and is worth preserving through any redesign.

---
### Finding #1 — No responsive breakpoints anywhere (confirmed, cross-referenced from `04_Frontend_Issues.md` #8)
`index.css` has zero `@media` rules, and `Dashboard.jsx`'s core two-column layout (`minmax(300px, 1fr) 2fr`) has no fallback for narrow viewports. On a typical ~375–414px phone screen, this will either overflow horizontally or compress the parameter panel uncomfortably.
**Recommendation:** Add a breakpoint (e.g., `@media (max-width: 768px)`) collapsing the dashboard grid to a single column, and audit `Navbar.jsx`'s fixed-height flex row (which already wraps several items) for overflow at narrow widths.
**Priority:** High (this is likely the single biggest UX gap for a product with real mobile traffic)

---
### Finding #2 — Accessibility gaps
**Confidence:** Confirmed (via code inspection)
- No `aria-label` on the search input's autocomplete listbox (`StockSearch.jsx` renders a plain `<ul>`/`<li>` with no `role="listbox"`/`role="option"`/`aria-activedescendant` wiring, so screen readers won't announce it as a combobox).
- Range sliders (`<input type="range">` in `Dashboard.jsx`) have visible text labels above them but no `aria-valuetext` for the formatted value (a screen reader will announce the raw numeric value, not "₹2500" or "0.25").
- Color choices (green/red/amber status text on black) should be checked against WCAG AA contrast ratios — several of the lighter/muted tones (`var(--muted)`, `var(--border-light)`) are plausibly borderline on a pure black background; this needs a contrast-checker pass against the actual hex values in `index.css` rather than guessing.
- No `alt` text concerns apply (no `<img>` tags exist in the codebase at all — the entire UI is text/CSS-based, which is good for load performance but means charts/data have no non-visual equivalent for screen-reader users beyond the Chart.js canvas's default (non-)accessibility).
**Recommendation:** Add ARIA roles to the autocomplete listbox, `aria-valuetext` to sliders, run an automated contrast audit (e.g., axe DevTools) against the real color tokens, and consider a text-table fallback alongside/instead of the canvas chart for accessibility.
**Priority:** Medium

---
### Finding #3 — Error messaging is technically-styled but not always actionable
**Confidence:** Confirmed
Errors like `ERR: UNABLE_TO_LOAD_HISTORY` or `SYS.ERR: UNABLE_TO_SAVE_ANALYSIS` fit the terminal aesthetic but don't tell the user *what to do next* (retry? check connection? contact support?). The stock-price fetch failure path is the one exception that already does this well — it explains the likely cause ("Market may be closed or ticker invalid") and offers a concrete recovery action (manual price entry). That pattern should be the template for the other error states.
**Recommendation:** Extend the "explain + offer a recovery action" pattern from `StockSearch.jsx` to `History.jsx` and `Dashboard.jsx`'s save/analyse error paths.
**Priority:** Low-Medium

---
### Finding #4 — Loading states are single lines of text, no skeleton/shimmer
**Confidence:** Confirmed
`History.jsx` shows `FETCHING_RECORDS...` and `StockSearch.jsx` shows `[~] FETCHING_LIVE_DATA...` — functionally fine, visually static (no spinner/animation cue that something is actively happening vs. stuck).
**Recommendation:** A simple animated indicator (blinking cursor — already used elsewhere in the UI as `<span className="cursor-blink">` — could be reused here) would fit the existing aesthetic with minimal new design work.
**Priority:** Low

---
### Finding #5 — No onboarding/empty-state guidance beyond History's empty state
**Confidence:** Confirmed
`History.jsx` has a good empty state ("NO_ANALYSES_FOUND — Run an analysis and save it to see history"). `Dashboard.jsx`'s "results/greeks/comparison" tabs before any analysis has been run just say `AWAITING_EXECUTION...` with no hint about *how* to start (search a ticker → set params → click Analyse). A first-time user landing on `/dashboard` has no guided first step.
**Recommendation:** A brief inline "Get started: search a ticker above, then Execute: Analyse" hint on first load (dismissible or conditioned on `!analysis && !ticker`).
**Priority:** Low

---
### Finding #6 — Manual price entry UX is good but could use a stronger visual distinction from a live price
**Confidence:** Confirmed
The app already correctly distinguishes `LIVE_PRICE` vs `MANUAL_PRICE_SET` vs last-close via colored text (`text-green`, amber) — a solid UX decision — but nothing carries that distinction into the Results/Comparison tabs or into saved History entries, so a saved analysis doesn't indicate whether its price was live-fetched or manually entered, which matters for interpreting results later.
**Recommendation:** Persist the `note` field (`LIVE_PRICE` / `MANUAL_PRICE_SET` / `LAST_CLOSE_PRICE`) through `saveAnalysis` and display it in `History.jsx`.
**Priority:** Low
