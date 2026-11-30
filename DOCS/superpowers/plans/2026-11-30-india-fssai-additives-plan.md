# India FSSAI Food Categories & Permitted Additives (INS) API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the `india-fssai-additives-api` backend, PyMuPDF coordinate PDF ingestion pipeline, and React 18 + Vite 5 SSG developer portal per `DOCS/superpowers/specs/2026-11-30-india-fssai-additives-design.md`.

**Architecture:** Python (`pymupdf`) coordinate parser extracts all 7 parts of FSSAI's 360-page `Appendix A(2).pdf` into normalized JSON under `data/fssai/`. Node 22 + Express 5 loads those JSON files into `Map` indexes (`backend/src/fssai-service.js`) behind `/v1` routes (`backend/src/app.js`). A React 18 + Vite 5 portal (`frontend/`) prerenders all pages, `404.html`, `og-image.png`, `sitemap.xml`, and `robots.txt`.

**Tech Stack:** Python 3.13 + PyMuPDF (`ingest/`), Node.js >=22 + Express 5 + `cors` + `express-rate-limit` (`backend/`, `api/`), React 18 + Vite 5 + `react-router-dom@^6.28.0` (`frontend/`).

**Spec:** `DOCS/superpowers/specs/2026-11-30-india-fssai-additives-design.md`

## Global Constraints

- Follow `api-projects/CONVENTIONS.md` (`/v1` prefix, `{ success, data, meta }` / `{ success, error }` envelopes, CORS `*`, 100 req/15 min/IP rate limit, 400 on missing/invalid params, 404 with valid list on unknown enum-like params).
- Follow `DOCS/SEO-AND-INDEXING-GUIDE.md` (`react-router-dom@^6.28.0`, SSG prerender + `404.html`, `sitemap.xml`, `robots.txt`, `vercel.json` with `"framework": "vite"` and zero wildcard page catch-all).
- Carry FSSAI GIGW attribution linking only to `https://www.fssai.gov.in/` root, preserve statutory Notes/conditions, and never invent limits or per-INS functional classes.
- Light-mode only Clinical Food-Lab palette (`#F6F8F5` canvas, `#166534` chlorophyll green, `#B45309` caution amber, `Bricolage Grotesque` + `DM Sans` + `JetBrains Mono`), zero eyebrow labels.

---

### Task 1: Root Package, Coordinate PDF Parser & Ingestion Pipeline
**Files:**
- Create: `package.json`
- Create: `ingest/parse_appendix_a.py`
- Create: `ingest/ingest.js`
- Create: `ingest/test/ingest.test.js`
- Create: `.github/workflows/ingest.yml`, `.github/workflows/ci.yml`
- Output: `data/fssai/*.json`

- [ ] Write failing unit tests in `ingest/test/ingest.test.js` covering clean amendment-bracket stripping (`69[322 (i), 322 (ii)]` -> `['322(i)', '322(ii)']`), multi-INS splitting (`311, 313, 312`), category hierarchy parsing (`1.0`..`16.0`), and live ingested `data/fssai/*.json` integrity (categories `1.0`–`16.0`, `27` functional classes, `23` Annexure-1 groups, `330+` notes, `180+` GMP additives, `86` Annex-to-GMP exclusions, and `0` broken note/group cross-references).
- [ ] Implement `ingest/parse_appendix_a.py` (PyMuPDF black-border grid & word-coordinate extraction across all 360 pages) and `ingest/ingest.js` (HTTP download / `--raw-dir`, SHA-256 provenance, JSON emission).
- [ ] Run `npm run ingest -- --raw-dir <scratch>` and `node --test ingest/test/ingest.test.js` -> PASS.
- [ ] Commit ingestion + normalized `data/fssai/*.json`.

### Task 2: Express 5 Service & `/v1` API Backend
**Files:**
- Create: `backend/src/fssai-service.js`
- Create: `backend/src/app.js`
- Create: `backend/src/index.js`
- Create: `api/index.js`
- Create: `backend/test/api.test.js`

- [ ] Write failing API integration tests in `backend/test/api.test.js` covering `/`, `/health` (200, CORS `*`), `/v1/additives` (`?q=`, `?ins=`, `?group=`, `?gmp=`, 400 invalid params, 404 unknown group), `/v1/additives/:ins` (`211`, `322(i)`, `950`, `338` via `PHOSPHATES`, 404), `/v1/categories` (`?level=`, `?parent=`, `?gmp_excluded=`), `/v1/categories/:code`, `/v1/categories/:code/additives` (`1.1.1`, `1.1.2`, `13.0`, `2.1.1`), `/v1/notes`, `/v1/functional-classes`, `/v1/meta`, and JSON 404 on `/v1/unknown`.
- [ ] Implement `FssaiService` (`backend/src/fssai-service.js`), `createApp` (`backend/src/app.js`), `backend/src/index.js`, and `api/index.js`.
- [ ] Run `npm test` -> PASS.
- [ ] Commit backend + API handler.

### Task 3: Manifest, `vercel.json`, and Frontend Portal with SSG/SEO
**Files:**
- Create: `api.json`, `vercel.json`
- Create: `frontend/package.json`, `frontend/index.html`, `frontend/vite.config.js`
- Create: `frontend/scripts/build-snapshot.mjs`, `frontend/scripts/og-image.mjs`, `frontend/scripts/prerender.mjs`, `frontend/scripts/site-url.mjs`, `frontend/scripts/verify-seo.mjs`
- Create: `frontend/scripts/snapshot.test.mjs`, `frontend/scripts/ssr.test.mjs`, `frontend/scripts/after-build/dist.test.mjs`, `frontend/src/content/guides.test.mjs`
- Create: `frontend/src/content/site.js`, `frontend/src/content/pageMeta.js`, `frontend/src/content/guidesData.js`
- Create: `frontend/src/lib/site.jsx`, `frontend/src/components/{Navbar,Footer,JsonViewer,CodeSnippet,StatusBadge,CustomSelect,ErrorBoundary}.jsx`
- Create: `frontend/src/pages/{HomePage,PlaygroundPage,DocsPage,GuidesPage,StatusPage,NotFoundPage}.jsx`
- Create: `frontend/src/App.jsx`, `frontend/src/main.jsx`, `frontend/src/index.css`
- Update: `README.md`

- [ ] Install frontend dependencies (`react@^18.3.1`, `react-dom@^18.3.1`, `react-router-dom@^6.28.0`, `vite@^5.4.11`, `@vitejs/plugin-react@^4.3.4`), write `snapshot.test.mjs`, `ssr.test.mjs`, `guides.test.mjs`, `dist.test.mjs`, and `verify-seo.mjs`.
- [ ] Implement Clinical Food-Lab design system, components, all 6 routes, `build-snapshot.mjs`, `og-image.mjs`, `prerender.mjs`, `api.json`, `vercel.json`, and `README.md`.
- [ ] Run `npm run verify` (`npm test && npm run test:frontend && npm run build && npm --prefix frontend run test:build && npm --prefix frontend run verify:seo`) -> PASS (`0 errors, 0 warnings`).
- [ ] Commit frontend, manifest, `vercel.json`, and `README.md`.

### Task 4: Quality Gates, Real-Data Gate & Runtime Verification (§4d & §4e)
- [ ] Run `real-data-gate.js`, `manifest.js validate`, `portal-routing-config`, `no-ai-slop` audit, `no-ai-slop-writing` audit, `code-reviewer`/`security` audit, and `prod-bug-auditor`. Fix any findings and re-verify (max 2 attempts per gate, logged in `DOCS/DECISIONS.md`).
- [ ] Start live local Express server serving `frontend/dist` + `/v1/*`; run HTTP `curl` protocol probes (`200`, `CORS=*`, no auth, JSON 404 on `/v1/*`, HTML 404 on unknown portal paths) and Playwright headless Chromium verification across desktop (`1280x800`) and mobile (`390x844`) for all routes and golden interactive paths.
- [ ] Update `E:\OSC\api-projects\IDEA-LOG.md` Status -> `prod-audit-passed` (stop before live deploy/external PR per §5).
