# Decisions Log

Decisions for `india-fssai-additives-api`. Written before the code that follows them.

## 2026-11-30 — Scaffold & Hub Conventions

- **Project location:** `E:\OSC\api-projects\projects\india-fssai-additives-api\` (slug `india-fssai-additives`), standalone git repo on `main`, matching sibling repos (`india-nic-2025-api`, `india-gi-tags-api`, `india-petroleum-api`) inside the consolidated `E:\OSC\api-projects\` hub.
- **Tech stack:** Node.js >=22 + Express 5 (`"type": "module"`), `cors`, `express-rate-limit`, React 18 + Vite 5 + `react-router-dom@^6.28.0` per `CONVENTIONS.md` and `SEO-AND-INDEXING-GUIDE.md`.
- **Pre-scaffold verification:** Verified coordinate PDF extraction via PyMuPDF (`get_drawings()` black-border grid + `get_text("words")`) on FSSAI's `Appendix A(2).pdf` (`5,377,376` bytes, `360` pages, `Last-Modified: Wed, 26 Aug 2026 08:57:41 GMT`), extracting Tables 1–15 (`3,996` raw grid rows across categories `1.0–15.0`), `Annexure-1` additive groups (`23` groups), Notes (`333` notes), `GMP Table` (`183+` additives), and `ANNEX TO GMP Table` (`86` exclusions).
