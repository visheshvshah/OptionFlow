# 10 — Missing Features / Roadmap Gaps

Ranked by likely user value relative to implementation effort.

| Feature | Why it matters | Rough effort |
|---|---|---|
| **Put option pricing** | The entire app currently only prices calls (`quant/*.py` all hardcode the call payoff). Puts are half of standard options analysis and would require no new architecture — just an `option_type` parameter threaded through. | Medium (4–6 hrs) |
| **Confidence interval on the Monte Carlo estimate** | Currently a fixed-seed point estimate (see `02_Functional_Issues.md` #3); showing a 95% CI would make the "three methods" comparison mathematically honest and more educational. | Low (1–2 hrs) |
| **Multiple expiries / a volatility surface view** | Currently one strike/one expiry at a time; even a simple "price across a few expiries" table would materially deepen the analysis feature. | Medium |
| **Implied volatility solver** (invert BS given a market option price) | Natural complement to the existing forward-pricing tools; reuses the existing `black_scholes.py` module with a root-finder (`scipy.optimize.brentq`). | Low-Medium (3–5 hrs) |
| **Watchlist** | Users currently must re-search a ticker every session; a simple saved-tickers list (new table + 2 endpoints) is a natural extension of the existing `analyses` pattern. | Low-Medium |
| **Password reset flow** | There is currently no way to recover a forgotten password — signup/login only. This is a real gap for any real user base, not just a nice-to-have. | Medium (needs email sending — SMTP/SendGrid integration) |
| **Email verification on signup** | Currently any string can be entered as `email` (see `05_Backend_Issues.md` #5) and no verification step confirms ownership. | Medium |
| **Real ticker search/autocomplete backed by a live symbol database** | Replaces the static 100-ticker array (`04_Frontend_Issues.md` #4) with something that scales to the full NSE universe and stays current. | Medium-High |
| **Rate-limit-aware price caching + fallback provider** | Directly addresses `03_API_Issues.md` #2 and #4; also a prerequisite for reliably supporting more concurrent users. | Medium |
| **Portfolio/multi-position tracking** | Beyond single-option analysis, aggregate Greeks across a hypothetical position — natural "level 2" feature once single-option pricing is solid. | High |
| **Dark/light theme toggle** | The current dark terminal theme is a strong, deliberate aesthetic choice — worth keeping as default, but an optional light mode broadens accessibility/preference coverage. | Low-Medium |
| **Automated tests (unit + integration)** | Not a user-facing "feature" but blocks safely shipping any of the above — see `11_Tech_Debt.md` #1. | Medium-High (ongoing) |
| **Admin/observability dashboard** | Once real users exist, some visibility into signups, error rates, and API latency (even a simple structured-log + hosted-log-viewer setup) becomes necessary. | Medium |

**Explicitly out of scope for this repo (not because they're bad ideas, but because the current product isn't built toward them, and inventing detailed specs for subsystems the app doesn't have would misrepresent the codebase):** options chains, live order-flow/sentiment analysis, paper trading, push notifications, earnings calendars, and general technical-indicator overlays (RSI/MACD/etc.) on a price chart. These are reasonable *future* directions but are a different product surface than "input parameters → compute three prices," and should be scoped as their own initiatives once the core pricing product is stable and deployed correctly.
