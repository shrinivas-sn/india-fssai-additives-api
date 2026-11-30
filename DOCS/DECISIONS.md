# Decisions Log

Decisions for `india-fssai-additives-api`. Written before the code that follows them.

## 2026-11-30 — Scaffold & Hub Conventions

- **Project location:** `E:\OSC\api-projects\projects\india-fssai-additives-api\` (slug `india-fssai-additives`), standalone git repo on `main`, matching sibling repos (`india-nic-2025-api`, `india-gi-tags-api`, `india-petroleum-api`) inside the consolidated `E:\OSC\api-projects\` hub.
- **Tech stack:** Node.js >=22 + Express 5 (`"type": "module"`), `cors`, `express-rate-limit`, React 18 + Vite 5 + `react-router-dom@^6.28.0` per `CONVENTIONS.md` and `SEO-AND-INDEXING-GUIDE.md`.
- **Pre-scaffold verification:** Verified coordinate PDF extraction via PyMuPDF (`get_drawings()` black-border grid + `get_text("words")`) on FSSAI's `Appendix A(2).pdf` (`5,377,376` bytes, `360` pages, `Last-Modified: Wed, 26 Aug 2026 08:57:41 GMT`), extracting Tables 1–15 (`3,996` raw grid rows across categories `1.0–15.0`), `Annexure-1` additive groups (`23` groups), Notes (`333` notes), `GMP Table` (`183+` additives), and `ANNEX TO GMP Table` (`86` exclusions).

## 2026-11-30 — Design Decisions (Stage 4a & 4b)

- **Authoritative Source & Attribution (`FSSAI GIGW Copyright Policy`):**
  - Primary ingestion path: `https://www.fssai.gov.in/upload/uploadfiles/files/Appendix%20A(2).pdf` (`Version 2 (04.11.2024)`, `360` pages, `5,377,376` bytes, `Last-Modified: Wed, 26 Aug 2026 08:57:41 GMT`, `ETag: "6a8eaa85-520d60"`).
  - License compliance: FSSAI GIGW copyright policy (`eastregion.fssai.gov.in/website-policy.php` & `foscos.fssai.gov.in/public/assets/docs/Terms_and_Conditions_FoSCoS.pdf`) permits free reproduction with accurate rendering, non-misleading context, and prominent source attribution. Per hyperlinking policy, attribute `"Food Safety and Standards Authority of India (FSSAI), Ministry of Health & Family Welfare, Government of India — Food Safety and Standards (Food Products Standards and Food Additives) Regulations, 2011, Appendix A (Version 2, 04.11.2024)"` linking only to `https://www.fssai.gov.in/` (root) without deep-linking internal subpages in public UI links, and carry all statutory Notes/conditions alongside limits without inventing limits.
- **Accuracy Decision on Functional Classes:**
  - Inspection of `Appendix A(2).pdf` confirmed Section III (pp. 64–70) defines the **27 official Functional Classes** (definitions & technological purposes), whereas Tables 1–15 (pp. 70–327) do **not** include a per-INS functional class column. We will NOT fabricate per-INS functional-class tags; instead, we expose `GET /v1/functional-classes` for Section III's 27 official classes and support `?q=`, `?ins=`, `?group=`, and `?gmp=` on `GET /v1/additives`, documenting this boundary explicitly in `api.json` (`not_provided`) and `/docs`.
- **Coordinate PDF Extraction Architecture (`PyMuPDF`):**
  - `pdftotext -layout` fails on Appendix A's multi-row-merged grid cells (`1.1.2` / `2.1.1` stacked vertically out of alignment). Therefore, `ingest/parse_appendix_a.py` uses **PyMuPDF (`pymupdf`)** black-border vector extraction (`page.get_drawings()`, filtering out white inner cell-padding rects) combined with word bounding boxes (`page.get_text("words")`) and Section I/II/III + Annexure-1 + Notes + GMP Table + Annex-to-GMP parsers.
  - `ingest/ingest.js` orchestrates fetching (or reading `--raw-dir`), SHA-256 / `Last-Modified` provenance capture, running the Python parser, and emitting deterministic normalized JSON under `data/fssai/` (which is committed for zero-DB serverless deployment).
- **Storage Choice (Committed Normalized JSON + In-Memory `Map` Indexes):**
  - Chosen over SQLite (`better-sqlite3`) and external DBs: Appendix A updates via periodic gazette amendments (monthly GitHub Actions header watch on `Appendix A(2).pdf` handles updates cleanly); normalized JSON (~2 MB) loads into `Map` indexes in `<20 ms`, requires zero native ABI compilation on Vercel Serverless (`bom1`), and yields readable git diffs.
- **API Endpoints (`/v1`):**
  - `GET /`, `GET /health`: API summary, dataset counts, endpoints list, FSSAI attribution & accuracy notice, rate limit (`100 req / 15 min / IP`), status `operational`.
  - `GET /v1/additives`: Search & filter additives (`?q=`, `?ins=`, `?group=`, `?gmp=true|false`, `?limit=`, `?offset=`). Invalid params return `400 INVALID_PARAM`; unknown `?group=` returns `404` listing valid groups.
  - `GET /v1/additives/:ins`: Full profile for an INS number (e.g. `211`, `322(i)`, `160a(ii)`): canonical names, Annexure-1 group memberships, GMP Table provision status, and all permitted food categories with `max_level`, `via_group`, and expanded `notes`.
  - `GET /v1/categories`: Hierarchical FSSAI Food Category System (`1.0`–`16.0`, `?q=`, `?parent=`, `?level=1|2|3|4`, `?gmp_excluded=true|false`, `?limit=`, `?offset=`).
  - `GET /v1/categories/:code`: Single category metadata, hierarchy ancestors, children, Section II description, and Annex-to-GMP exclusion status.
  - `GET /v1/categories/:code/additives`: Direct permitted additives & limits (`Tables 1–15`), ancestor-inherited provisions (`?include_inherited=true|false`), `no_additives_permitted` flag, Annex-to-GMP status, and expanded statutory Notes.
  - `GET /v1/notes`: Statutory Notes (`?note=`, `?q=`, `?limit=`, `?offset=`) and `Annexure-1` additive groups (`?type=groups|notes`).
  - `GET /v1/functional-classes`: All 27 official Section III functional classes, definitions, and technological purposes.
  - `GET /v1/meta`: Provenance (source PDF URL, SHA-256 digest, `Last-Modified`, `ETag`, record counts, FSSAI attribution).
- **Visual Identity (Clinical Food-Lab & Ingredient Label Assay):**
  - Differentiated from Apify's purple actor UI, FSSAI monochrome PDFs, Codex GSFA blue-grey tables, and sibling APIs (`india-nic-2025-api` Prussian blueprint/teal, `mandi-api` harvest, `calendar-api` dark): mineral-alabaster canvas (`#F6F8F5`), crisp white cards (`#FFFFFF`), recessed assay header (`#ECF1EC`), deep botanical charcoal ink (`#11221B`), muted sage-slate (`#475950`), regulatory chlorophyll green accent (`#166534`), caution amber (`#B45309`) for Notes/GMP exclusions/`No additives permitted`, hairline border (`#CBD8CE`). Typography: `Bricolage Grotesque` (headings), `DM Sans` (body), `JetBrains Mono` (INS numbers, category codes, `mg/kg` limits, JSON). Light-mode only, zero eyebrow labels.
- **Implementation Workflow Choice (Stage 4b/4c):** Executing the bite-sized TDD plan directly in-session (`executing-plans` + `test-driven-development`), committing each verified unit cleanly on `main`.

## 2026-11-30 — Quality Gates & Verification Audit (Stage 4d & 4e)

- **Quality Gates (real-data-gate, no-ai-slop, no-ai-slop-writing, security/code-reviewer, prod-bug-auditor) — attempt 1: STARTED**
