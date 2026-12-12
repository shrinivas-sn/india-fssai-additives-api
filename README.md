# India FSSAI Food Categories & Permitted Additives (INS) API

Free, keyless REST API and developer portal exposing India's official **FSSAI Food Category System** (`1.0` to `16.0`), **Permitted Food Additives by INS Number** (`Appendix A, Version 2, 04.11.2024`), **Annexure-1 Additive Groups**, **GMP Table provisions**, **Annex-to-GMP exclusions**, **Section III Functional Classes**, and **statutory Notes**.

## Data Source & Attribution

- **Authority:** [Food Safety and Standards Authority of India (FSSAI)](https://www.fssai.gov.in/), Ministry of Health & Family Welfare, Government of India.
- **Regulation:** *Food Safety and Standards (Food Products Standards and Food Additives) Regulations, 2011* — Appendix A (`Version 2 (04.11.2024)`, 360 pages).
- **License:** FSSAI GIGW Copyright Policy permits free reproduction with accurate rendering, non-misleading context, and prominent source attribution.
- **Accuracy rule:** Numerical limits (`mg/kg`, `g/kg`, `GMP`) must always be read alongside their regulatory Notes and Annex-to-GMP exclusions. Tables 1–15 do not map individual INS entries to functional classes; Section III functional classes are served separately at `/v1/functional-classes`.

## Endpoints (`/v1`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` (and `/`) | Service health, dataset counts, endpoints list, FSSAI attribution |
| `GET` | `/v1/additives` | Search/filter INS additives (`?q=`, `?ins=`, `?group=`, `?gmp=true|false`, `?limit=`, `?offset=`) |
| `GET` | `/v1/additives/:ins` | Full profile for an INS code (e.g. `211`, `322(i)`) including Annexure-1 group provisions and Notes |
| `GET` | `/v1/categories` | Hierarchical food category tree (`?q=`, `?parent=`, `?level=1|2|3|4`, `?gmp_excluded=`) |
| `GET` | `/v1/categories/:code` | Single category metadata, ancestors, children, Section II description, Annex-to-GMP status |
| `GET` | `/v1/categories/:code/additives` | Direct and ancestor-inherited permitted additives for a category + Notes legend |
| `GET` | `/v1/notes` | Statutory Notes (`?note=`, `?q=`) or Annexure-1 groups (`?type=groups`) |
| `GET` | `/v1/functional-classes` | All 27 official Section III functional classes, definitions, and technological purposes |
| `GET` | `/v1/meta` | Source PDF SHA-256 digest, `Last-Modified`, and dataset counts |

## Development & Verification

```bash
npm install
npm test
npm run test:frontend
npm run build
npm --prefix frontend run test:build
npm --prefix frontend run verify:seo
```

To re-ingest `Appendix A(2).pdf` via PyMuPDF coordinate extraction:

```bash
pip install -r ingest/requirements.txt
npm run ingest
```

## Licence

Code: MIT (see LICENSE). Data: FSSAI GIGW Copyright Policy (eastregion.fssai.gov.in/website-policy.php & foscos.fssai.gov.in): free reproduction with accurate rendering and source attribution

Attribution: Food Safety and Standards Authority of India (FSSAI), Ministry of Health & Family Welfare, Government of India (fssai.gov.in) — Food Safety and Standards (Food Products Standards and Food Additives) Regulations, 2011, Appendix A (Version 2, 04.11.2024)

<!-- identity:start -->
## Built by

Built and maintained by [Shrinivas Nemagoudar](https://www.shrinivasn.com/) ([GitHub](https://github.com/shrinivas-sn)). Why this API exists, and how to report a bug, a data error or a feature request: [About page](https://india-fssai-additives-api.vercel.app/about).
More free India data APIs by Shrinivas Nemagoudar: [23 more on the About page](https://india-fssai-additives-api.vercel.app/about#more-apis).
<!-- identity:end -->
