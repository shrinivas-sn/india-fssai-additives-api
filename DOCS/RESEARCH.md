# Candidate: India FSSAI Food Categories & Permitted Additives (INS) API

Date: 2026-11-28
Researched by: api-idea-scout (discovery mode). Area: food-tech, nutrition, clean-label compliance, and D2C F&B.

## Idea

A free, keyless REST API exposing India's official **FSSAI Food Category System** (categories `1.0` to `16.0`) and **Permitted Food Additives by INS Number** (International Numbering System, e.g. `INS 211`, `INS 319`, `INS 473`) with technological functional classes and maximum permitted levels (`mg/kg`, `g/kg`, `GMP`) from the *Food Safety and Standards (Food Products Standards and Food Additives) Regulations, 2011* (Appendix A).

Problem it solves: Clean-label food-scanner apps, D2C packaged food startups, label-compliance checkers, and nutrition AI apps in India need structured lookups for `INS` additive codes printed on Indian food labels and their legal maximum limits per food category.

## Gates

- `dedupe-gate`: `proceed` (confidence `1.0`, distinct from all 30 logged ideas).

## Data source

Primary authority: Food Safety and Standards Authority of India (FSSAI), Ministry of Health & Family Welfare, Government of India (`https://www.fssai.gov.in/`).

Verified downloadable files (tested live `2026-11-28`, HTTP 200, no auth/CAPTCHA):
- Appendix A PDF (360 pages, `Version 2 (04.11.2024)`): `https://www.fssai.gov.in/upload/uploadfiles/files/Appendix%20A(2).pdf` (`5,377,376` bytes, `Last-Modified: Wed, 26 Aug 2026 08:57:41 GMT`)
  - Section I: Hierarchical Food Category System (`1.0 Dairy products` through `16.0`)
  - Tables 1–16: `Food Category System | Food Category Name | Food Additive | INS No | Recommended Maximum Level | Note`
- Full Regulations Compendium PDF (895 pages): `https://www.fssai.gov.in/upload/uploadfiles/files/Compendium_Food_Additives_Regulations_03_03_2022.pdf` (`4,890,867` bytes, `Last-Modified: Wed, 26 Aug 2026 08:57:57 GMT`)

**Parser note:** `pdftotext -layout` wraps multi-line additive names and notes across lines in the PDF tables. Build stage must use bounding-box coordinate parsing (`PyMuPDF`/`pdfplumber`) and cross-verify INS numbers and max levels (similar to `nppa-ceiling-prices.md`).

## License findings (criterion 1)

Verified on official FSSAI regional portal `https://eastregion.fssai.gov.in/website-policy.php` (matching GIGW policy also cited in `foscos.fssai.gov.in/public/assets/docs/Terms_and_Conditions_FoSCoS.pdf`, scraped `2026-11-28`):

> "**A) Copyright Policy** Material featured on this site may be reproduced free of charge in any format or media without requiring specific permission. This is subject to the material being reproduced accurately and not being used in a derogatory manner or in a misleading context. Where the material is being published or issued to others, the source must be prominently acknowledged."

*(Note: `https://www.fssai.gov.in/cms/website-policy.php` returned 404 on the main host, so this clause rests on `eastregion.fssai.gov.in` + `foscos.fssai.gov.in` official FSSAI subdomains. Note also the hyperlinking clause requires permission before deep-linking; API attribution links to `fssai.gov.in` root or cites the regulation name.)*

Criterion 1: **pass** (with attribution + accuracy rule: carry regulation note/conditions, never invent limits).

## Duplication check (criterion 2)

- Live `public-apis/public-apis` README (`2026-11-28`): zero entries for `FSSAI`, Indian food additives, or `INS` codes.
- Web search (`"FSSAI" ("food category" OR "additives" OR "INS") "API" free`): found only a paid/Apify scraper (`apify.com/anamika67/india-food-label-checker`) and PDF manuals; zero free keyless REST APIs.

Criterion 2: **pass**.

## Update cadence (criterion 3)

- Statutory regulations amended periodically via gazette updates (`Version 2 (04.11.2024)`, file updated `2026-08-26`).
- Monthly GitHub Actions check on `Last-Modified` / `ETag` handles revisions cleanly.

Criterion 3: **pass**.

## Scope sketch (criterion 4)

5 endpoints matching `CONVENTIONS.md` (`/v1` prefix, SQLite):
- `GET /v1/additives` — Search additives by INS number or name (`?q=`, `?ins=211`, `?functional_class=`)
- `GET /v1/additives/:ins` — Full permitted food categories and max limits for an INS additive
- `GET /v1/categories` — Hierarchical FSSAI food category tree (`1.0`–`16.0`)
- `GET /v1/categories/:code/additives` — All permitted additives and max limits for a specific food category
- `GET /v1/meta` — Regulation version, source PDF timestamp, and record counts

Criterion 4: **pass** (scoped strictly to Appendix A Food Category System + Permitted Additives tables, not the full 895-page food standards text).

## Awesome-list fit (criterion 5)

Keyless, HTTPS, CORS-enabled, working root route returning 200, no auth required.

Criterion 5: **pass**.

## Scorecard

| # | Criterion | Result |
|---|---|---|
| 1 | Source and redistribution | **pass** — FSSAI GIGW Copyright Policy permits free reproduction with attribution |
| 2 | Not already well-served | **pass** — Zero free keyless REST APIs; only PDFs and an Apify actor exist |
| 3 | Sane update cadence | **pass** — Periodic regulatory updates (last file timestamp Aug 2026), monthly cron |
| 4 | Buildable v1 scope | **pass** — Scoped to Appendix A categories & INS additive limits (~5 endpoints) |
| 5 | Awesome-list fit | **pass** — Keyless, CORS, HTTPS, root route 200 |

## Verdict: go
