# Design Spec: India FSSAI Food Categories & Permitted Additives (INS) API

Date: 2026-11-30
Status: Approved (autonomous pipeline per `api-idea-scout` §4)
Research basis: `DOCS/RESEARCH.md`

## 1. Problem & Goal

Provide a free, keyless, CORS-enabled REST API and interactive developer portal for India's official **FSSAI Food Category System** (`1.0` to `16.0`) and **Permitted Food Additives by INS Number** from the *Food Safety and Standards (Food Products Standards and Food Additives) Regulations, 2011 — Appendix A (Version 2, 04.11.2024)*. Clean-label food-scanner apps, Indian D2C packaged-food brands, label-compliance tools, and nutrition software need structured lookups for `INS` codes printed on ingredient labels and their legal maximum limits (`mg/kg`, `GMP`, and statutory Notes) per food category, whereas FSSAI publishes only a 360-page PDF (`Appendix A(2).pdf`) and the only existing automated alternative is a paid Apify actor.

## 2. Data Model & Coordinate PDF Ingestion Architecture

- **Authoritative FSSAI source (`https://www.fssai.gov.in/upload/uploadfiles/files/Appendix%20A(2).pdf`):**
  - 360-page PDF (`5,377,376` bytes, `Last-Modified: Wed, 26 Aug 2026 08:57:41 GMT`, `ETag: "6a8eaa85-520d60"`).
  - Contains 7 structured parts:
    1. `I. FOOD CATEGORY SYSTEM` (pp. 1–18): Hierarchical categories `1.0` through `16.0` (levels 1–4).
    2. `II. FOOD CATEGORY DESCRIPTIONS` (pp. 19–63): Official scope & product descriptions per category.
    3. `III. FUNCTIONAL CLASSES, DEFINITIONS AND TECHNOLOGICAL PURPOSES` (pp. 64–70): 27 official functional classes.
    4. `IV. USE OF FOOD ADDITIVES IN FOOD PRODUCTS` — Tables 1–15 (pp. 70–327) + Explanation I & II (pp. 328–329): Category-by-additive permission rows (`Food Category System | Food Category Name | Food Additive | INS No. | Recommended Maximum Level | Note`), including `No additives permitted` rows and Table 13's special-standards cross-reference.
    5. `Annexure-1` (pp. 329–331): 23 ALL-CAPS Additive Groups (e.g. `PHOSPHATES`, `SULFITES`, `CAROTENOIDS`, `RIBOFLAVINS`) mapped to their member INS numbers and additive names.
    6. `Notes to the Food Additives mentioned in the Table 1 to 15` (pp. 332–348): ~333 numbered & `XS` Codex standard exclusion notes.
    7. `GMP Table Provisions For all Food Categories` (pp. 348–353) + `ANNEX TO GMP Table` (pp. 354–359): ~183 GMP-permitted additives across all food categories except the 86 categories listed in the Annex to GMP exclusion table.
- **Coordinate PDF extraction (`ingest/parse_appendix_a.py` + `ingest/ingest.js`):**
  - Uses PyMuPDF (`pymupdf`) black-border vector extraction (`page.get_drawings()`, filtering white padding boxes) + word-level bounding boxes (`page.get_text("words")`) + column-anchored row and category-block span resolution across page boundaries.
  - Cleans FSSAI gazette amendment markers (e.g. `52[...]`, `69[...]`, `75[Omitted]`) while preserving raw regulation text where appropriate (`omitted` rows flagged/excluded cleanly from active permissions with provenance).
  - Normalizes INS numbers (handling multi-INS cells like `311, 313, 312`, sub-lettered INS like `160a(ii)`, `322(i), (ii)`, `150c`) and resolves `Annexure-1` group memberships onto individual INS additives so querying an INS number surfaces both direct category provisions and group-inherited provisions (`via_group`).
  - Emits normalized JSON under `data/fssai/`: `categories.json`, `additives.json`, `provisions.json`, `groups.json`, `notes.json`, `functional_classes.json`, `gmp.json`, `meta.json`.
- **Storage justification:** Committed JSON loads into `Map` indexes in `<20 ms`, requires zero external DB or native compilation on Vercel Serverless (`bom1`), and gives clean diffs for monthly GitHub Actions checks.

## 3. HTTP API Contract (`/v1`)

All responses follow `CONVENTIONS.md`:
- Success: `{ "success": true, "data": ..., "meta": { ..., "attribution": "...", "disclaimer": "...", "latest_fetched_at": "..." } }`
- Error: `{ "success": false, "error": { "code": "...", "message": "..." } }`
- Rate limit: `express-rate-limit`, `100` req / `15` min / IP (`RATE_LIMITED` 429), `app.set('trust proxy', 1)`, `cors({ origin: '*' })`.
- Routes:
  - `GET /`, `GET /health`
  - `GET /v1/additives` (`?q=`, `?ins=`, `?group=`, `?gmp=true|false`, `?limit=`, `?offset=`)
  - `GET /v1/additives/:ins`
  - `GET /v1/categories` (`?q=`, `?parent=`, `?level=1|2|3|4`, `?gmp_excluded=true|false`, `?limit=`, `?offset=`)
  - `GET /v1/categories/:code`
  - `GET /v1/categories/:code/additives` (`?include_inherited=true|false`, `?q=`, `?limit=`, `?offset=`)
  - `GET /v1/notes` (`?note=`, `?q=`, `?limit=`, `?offset=`)
  - `GET /v1/functional-classes`
  - `GET /v1/meta`

## 4. Portal, Visual Identity & SEO Architecture

- **Visual Identity (Clinical Food-Lab & Ingredient Label Assay):**
  - `#F6F8F5` mineral-alabaster canvas, `#FFFFFF` cards, `#ECF1EC` recessed header, `#11221B` deep ink, `#475950` muted sage-slate, `#166534` regulatory chlorophyll green accent, `#B45309` caution amber, `#CBD8CE` hairline borders.
  - Fonts: `Bricolage Grotesque` (headings), `DM Sans` (body), `JetBrains Mono` (codes, limits, JSON). Light-mode only, zero eyebrow labels.
- **Pages (`react-router-dom@^6.28.0`):**
  - `/` (`HomePage`): Left-aligned header + interactive dual-mode **INS Additive & Food Category Compliance Lookup**, top-level food category grid (`1.0–16.0`), and FSSAI GIGW attribution.
  - `/playground` (`PlaygroundPage`): Live query builder across `/v1` endpoints using `CustomSelect`, `JsonViewer`, `CodeSnippet`.
  - `/docs` (`DocsPage`): Endpoint reference matching `api.json`, error codes, rate limit, FSSAI attribution & accuracy disclaimer.
  - `/guides` & `/guides/:id` (`GuidesPage`): 3 fact-checked guides computed from verified dataset counts (INS numbering & Annexure-1 groups; GMP Table vs Annex-to-GMP exclusions; Food Category System hierarchy & carry-over principle).
  - `/status` (`StatusPage`): Live `/health` + `/v1/meta` probe via `StatusBadge`, source PDF SHA-256 digest, and counts.
  - `404.html` (`NotFoundPage`): Real 404 (`noindex`, no canonical).
- **SEO & Hosting (`vercel.json`):** `framework: "vite"`, `regions: ["bom1"]`, explicit page rewrites (zero wildcard page catch-all), `prerender.mjs` generating `dist/**/index.html`, `dist/404.html`, `og-image.png`, `sitemap.xml`, `robots.txt`, and `verify-seo.mjs` passing with 0 errors and 0 warnings.
