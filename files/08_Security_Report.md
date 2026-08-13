# 08 — Security Report

## What's already done right (so it isn't re-litigated as a "finding")
- Passwords hashed with bcrypt via `passlib`, never stored/compared in plaintext.
- JWT signing key (`SECRET_KEY`) is required from environment and the app **refuses to boot** without it (`auth.py`) — good fail-closed behavior.
- Ownership check on delete: `history_routes.delete_analysis` verifies `analysis.user_id == current_user.id` before deleting — prevents one user deleting another's records (an IDOR check that's easy to forget and wasn't).
- SQLAlchemy ORM query construction throughout — no raw SQL string concatenation anywhere in the repo, so classic SQL injection via string-built queries isn't present.
- No `eval()`, `exec()`, or `dangerouslySetInnerHTML` anywhere in the codebase.

---
### Issue #1 — `CORS allow_origins=["*"]` combined with `allow_credentials=True`
**Severity:** High
**Category:** Security / CORS
**Location:** `optionflow_backend/main.py`
**Confidence:** Confirmed

**Evidence:**
```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```
**Description:** Per the CORS specification, a wildcard `Access-Control-Allow-Origin: *` is not supposed to be paired with `Access-Control-Allow-Credentials: true` — browsers will reject or ignore this combination for credentialed requests, and most CORS libraries (Starlette's included) will not actually reflect `*` back when `allow_credentials=True` is set; behavior can be inconsistent/confusing rather than a clean allow-all. Separately, even where it does function, `allow_origins=["*"]` means literally any website can make requests to this API from a visitor's browser.
**Root Cause:** Wildcard used during development and never scoped down for a known production frontend origin.
**Impact:** Since auth here is Bearer-token-based (not cookie-based), the practical exploitability is lower than a cookie-session app would face — a malicious third-party site can't silently ride an existing authenticated *cookie* session. However, it still means the API has no origin allow-list at all, which is unnecessarily permissive and inconsistent with the credentialed-CORS spec.
**Recommended Solution:**
```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://optionflow.vercel.app"],  # exact prod frontend origin(s)
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
```
**Best Industry Practice:** CORS origin allow-lists should be explicit and minimal; never combine `*` with credentials.
**Estimated Difficulty:** Trivial **Estimated Time:** 15 min **Priority:** High
**Files to modify:** `main.py`
**Dependencies:** Should be finalized only after the production frontend domain is settled (see `06_Deployment_Issues.md` #5).

---
### Issue #2 — JWT stored in `localStorage`, not an httpOnly cookie
**Severity:** Medium
**Category:** Security / Auth token storage
**Location:** `AuthContext.jsx`, `api/client.js`
**Confidence:** Confirmed
**Description:** The access token is persisted via `localStorage.setItem('optionflow_token', ...)` and read back by the Axios interceptor. Any script that executes in the page's origin — via any future XSS vector, a compromised third-party npm package, or a malicious browser extension — can read `localStorage` directly and exfiltrate the token, which is valid for 24 hours.
**Root Cause:** Simplicity of implementation; httpOnly cookies require additional CSRF-token handling that wasn't set up.
**Recommended Solution:** For a hardened version, switch to an httpOnly, `Secure`, `SameSite=Strict` cookie set by the backend on login, with a CSRF token issued alongside it for state-changing requests. This is a larger change (affects the backend's auth response, the Axios client's `withCredentials` config, and CORS `allow_credentials` semantics) so it's reasonably deferred, but should be tracked.
**Best Industry Practice:** httpOnly cookies for token storage in browser-based SPAs where feasible; if `localStorage` is kept, minimize token lifetime and add refresh-token rotation.
**Estimated Difficulty:** Medium-High **Estimated Time:** 1–2 days **Priority:** Medium

---
### Issue #3 — No rate limiting on `/auth/login` or `/auth/signup`
**Severity:** Medium
**Category:** Security / Brute force
**Location:** `routers/auth_routes.py`
**Confidence:** Confirmed
**Description:** No middleware or per-route throttling exists anywhere in the backend. `/auth/login` can be hit with unlimited password guesses per email/IP; `/auth/signup` can be hit to enumerate or spam-create accounts.
**Recommended Solution:** Add `slowapi` (FastAPI-compatible rate limiter) or an upstream gateway/WAF rule (e.g., a Railway/Cloudflare-level limit) — a reasonable starting point is 5–10 requests/minute per IP on both auth endpoints.
**Best Industry Practice:** Always rate-limit authentication endpoints regardless of app size.
**Estimated Difficulty:** Low-Medium **Estimated Time:** 2–4 hrs **Priority:** Medium

---
### Issue #4 — Weak/no email format validation server-side (duplicate reference)
See `05_Backend_Issues.md` #5 — `email: str` instead of `EmailStr` allows garbage input to reach the `users` table.

---
### Issue #5 — Debug logging of request headers/auth-token presence (duplicate reference)
See `04_Frontend_Issues.md` #1 — while the raw token string isn't printed, request configs (including the `Authorization` header once attached) are logged to the browser console on every request in production builds.

---
### Issue #6 — No password strength policy
**Severity:** Low-Medium
**Category:** Security / Auth
**Location:** `Signup.jsx`, `routers/auth_routes.py`, `schemas.py`
**Confidence:** Confirmed
**Description:** `UserCreate.password` is typed as a bare `str` with no minimum length or complexity check on either the client or server. A user can sign up with a password of `"1"`.
**Recommended Solution:** Add a minimum-length constraint (e.g., `Field(min_length=8)`), and surface a strength indicator in the Signup form. Also confirm-password mismatch is already correctly checked client-side, which is good.
**Estimated Difficulty:** Low **Estimated Time:** 1 hr **Priority:** Low-Medium

---
### Issue #7 — No HTTPS enforcement/HSTS/security headers configured in the application itself
**Severity:** Low (likely handled by hosting provider, but not verifiable from repo)
**Category:** Security / Transport
**Location:** `main.py` (no `SecurityHeadersMiddleware`, no HSTS)
**Confidence:** Likely — Vercel/Railway both terminate TLS and typically redirect HTTP→HTTPS automatically at the platform level, so this may already be handled outside the app. Flagged because the *application itself* takes no explicit position on this (no `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options` headers are set anywhere in `main.py`), so if the app is ever run behind a different reverse proxy that doesn't add these, there's no defense-in-depth fallback.
**Recommended Solution:** Add a lightweight security-headers middleware (e.g., `secure` package) for defense in depth, independent of hosting provider defaults.
**Estimated Difficulty:** Low **Estimated Time:** 1 hr **Priority:** Low

---
### Issue #8 — Dependency vulnerability scanning not set up
**Severity:** Low-Medium
**Category:** Security / Supply chain
**Location:** No `dependabot.yml`, no `pip-audit`/`npm audit` step anywhere in the repo (no CI to run it in, per `06_Deployment_Issues.md` #6)
**Confidence:** Confirmed (absence)
**Recommended Solution:** Enable GitHub Dependabot alerts (free, config-file-based) for both `optionflow_frontend` and `optionflow_backend`; add `pip-audit`/`npm audit --production` to the CI workflow once one exists.
**Estimated Difficulty:** Low **Estimated Time:** 30 min **Priority:** Low-Medium
