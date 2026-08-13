# 06 — Deployment Issues

**Scope note:** This repository contains **no deployment configuration files of any kind** — no `vercel.json`, no `Dockerfile`, no `docker-compose.yml`, no `Procfile`, no `railway.json`/`railway.toml`/`nixpacks.toml`, and no `.github/workflows/`. Everything below is therefore based on what the *application code itself* requires/assumes, cross-referenced against the README's stated Vercel + Railway + Supabase architecture. Anything about the actual Vercel/Railway project dashboards (env vars set there, custom domains, the claimed project-name collision) **cannot be verified from the repository** and is called out as such.

---
### Issue #1 — Frontend will not function on any deployment target as committed
**Severity:** Critical
**Category:** Deployment
**Location:** `src/api/client.js`
**Confidence:** Confirmed
This is the full detail of `03_API_Issues.md` #1: the hardcoded `http://localhost:8000` base URL means the Vercel-built static site cannot reach any backend once deployed. **This must be fixed before any deployment audit finding below matters.**
**Recommended Solution:** Externalize to `import.meta.env.VITE_API_URL`; set that variable in Vercel's Project Settings → Environment Variables for Production and Preview.
**Priority:** P0

---
### Issue #2 — No deployment manifests committed to version control
**Severity:** High
**Category:** Deployment / Infrastructure-as-Code
**Location:** Repository root (absence)
**Confidence:** Confirmed
**Description:** Neither the frontend nor backend directory contains any file describing how it should be built or run in production (build command, output directory, start command, Node/Python version, health checks). This means "how OptionFlow deploys" exists only inside the Vercel/Railway web dashboards — undocumented, unreviewable in PRs, and not reproducible by a new contributor from a clean checkout.
**Root Cause:** Dashboards were configured manually rather than via commit-tracked config.
**Impact:** No way to verify build/output settings, no way to reproduce the deployment on a different host, no audit trail for configuration changes, and — concretely for this audit — no way to confirm what Node version, Python version, start command, or output directory Vercel/Railway are actually using.
**Recommended Solution:**
- Frontend: commit a minimal `vercel.json` (or rely on Vercel's zero-config Vite detection, but pin the Node version via a `.nvmrc`/`engines` field in `package.json`).
- Backend: commit a `Procfile` (`web: uvicorn main:app --host 0.0.0.0 --port $PORT`) or `railway.toml` specifying the start command explicitly, plus a Python version pin (`runtime.txt` or `.python-version`).
- Add a basic GitHub Actions workflow that at minimum runs `pip install -r requirements.txt` + import-checks the backend, and `npm ci && npm run build` for the frontend, on every PR.
**Best Industry Practice:** All deployment configuration should be version-controlled (Infrastructure as Code), not dashboard-only.
**Estimated Difficulty:** Medium **Estimated Time:** 3–4 hrs **Priority:** High

---
### Issue #3 — Backend has no committed production start command; default `uvicorn --reload` pattern from the README is dev-only
**Severity:** Medium
**Category:** Deployment
**Location:** README's "Local Setup" section (`uvicorn main:app --reload --port 8000`) — no separate production command exists anywhere in the repo
**Confidence:** Confirmed (repo contains only the dev command; a production command is neither present nor derivable from any config file)
**Description:** `--reload` triggers file-watching and is explicitly documented by Uvicorn/FastAPI as unsuitable for production (extra overhead, not designed for stability under load, typically single-process). There's no evidence in the repo of a production-appropriate command (e.g., multiple workers via `--workers` or a Gunicorn+UvicornWorker setup).
**Recommended Solution:** Define an explicit production start command, e.g. `uvicorn main:app --host 0.0.0.0 --port $PORT --workers 2` (worker count tuned to the Railway plan's CPU allocation), committed in a `Procfile`/`railway.toml` per Issue #2.
**Estimated Difficulty:** Low **Estimated Time:** 1 hr **Priority:** Medium

---
### Issue #4 — SQLite on a PaaS with (likely) ephemeral filesystem
**Severity:** Critical (duplicate reference — full detail in `05_Backend_Issues.md` #1)
**Location:** `database.py`
Deploying the current hardcoded-SQLite backend to Railway without an explicitly mounted persistent volume means user/analysis data can be lost on every redeploy or restart. Confirming or ruling this out requires checking the Railway project's volume configuration, which is outside the repository's visibility — flagged here as a **Likely** risk pending that dashboard check, though the code-level cause (Issue #1 in Backend Issues) is **Confirmed**.

---
### Issue #5 — Vercel project name reportedly claimed by another user (per audit brief)
**Severity:** N/A to verify from repo — **cannot be confirmed or denied from the codebase.**
**Category:** Deployment / Hosting account management
**Confidence:** Unverifiable from repository contents
**Description:** The audit brief states the previous Vercel project name has been claimed by another account. Nothing in this repository (no `vercel.json`, no `.vercel/project.json` — which is gitignored by convention anyway) records a project name or ID, so this is purely a hosting-dashboard concern, not a code issue.
**What *is* determinable from the repo:** The README's stated live URL is `optionflow.vercel.app`. If that subdomain is now unavailable, the project must be renamed (either automatically assigned or explicitly chosen) in the Vercel dashboard, which will change the production URL.
**Recommended Solution (dashboard, not code):**
1. Choose and reserve a new Vercel project name/subdomain.
2. Update the README's "Live Demo" link and any hardcoded references to the old domain — a repo-wide search finds the URL only in `README.md`, so there is no hardcoded reference to fix in application code itself.
3. If a custom domain is later added, configure DNS + Vercel domain settings and (optionally) a redirect from the old subdomain once it's available again.
4. Re-set the backend's CORS `allow_origins` (see Security report) to the *new* exact frontend origin instead of `"*"` once the final domain is known — this is the right moment to close out that finding too.
**Estimated Difficulty:** Low (dashboard work) **Estimated Time:** 30 min–1 hr **Priority:** Medium (blocks a working public URL, but doesn't block the code fixes above)

---
### Issue #6 — No CI pipeline at all
**Severity:** Medium
**Category:** Deployment / Quality gate
**Location:** Repository (absence of `.github/workflows/`)
**Confidence:** Confirmed
**Description:** Nothing runs automatically on push/PR — no lint, no test (there are no tests to run, see `11_Tech_Debt.md` #1), no build verification. A broken commit can reach `main` and be deployed without any automated gate.
**Recommended Solution:** Minimal GitHub Actions workflow: install deps, run `vite build` for the frontend and a Python import-smoke-test (plus real tests once they exist) for the backend, on every PR.
**Estimated Difficulty:** Low **Estimated Time:** 2–3 hrs **Priority:** Medium
