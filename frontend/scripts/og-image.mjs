import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const meta = JSON.parse(fs.readFileSync(path.join(frontendDir, '..', 'data', 'fssai', 'meta.json'), 'utf8'));
const publicDir = path.join(frontendDir, 'public');
const outPng = path.join(publicDir, 'og-image.png');
const tempHtml = path.join(publicDir, '.og-image-render.html');

const chromeCandidates = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

const browser = chromeCandidates.find((p) => fs.existsSync(p));
if (!browser) {
  throw new Error(`No headless Chrome/Edge binary found in: ${chromeCandidates.join(', ')}`);
}

const c = meta.counts;

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body {
        width: 1200px;
        height: 630px;
        overflow: hidden;
        background: #F6F8F5;
        color: #11221B;
        font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
      }
      .frame {
        width: 1200px;
        height: 630px;
        padding: 48px 56px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        background:
          radial-gradient(circle at 88% 14%, rgba(22, 101, 52, 0.12), transparent 42%),
          linear-gradient(180deg, #FAFBF9 0%, #EDF2ED 100%);
        border: 2px solid #CBD8CE;
      }
      .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-bottom: 1px solid #CBD8CE;
        padding-bottom: 18px;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 14px;
        font-size: 22px;
        font-weight: 700;
        color: #11221B;
      }
      .seal {
        width: 44px;
        height: 36px;
        border-radius: 6px;
        background: #166534;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: #F6F8F5;
        font-family: Consolas, monospace;
        font-size: 14px;
        font-weight: 700;
      }
      .badge {
        font-family: Consolas, monospace;
        font-size: 15px;
        font-weight: 600;
        color: #166534;
        border: 1.5px solid #166534;
        padding: 6px 14px;
        border-radius: 999px;
        background: #FFFFFF;
      }
      .main {
        display: grid;
        grid-template-columns: 1.15fr 0.85fr;
        gap: 40px;
        align-items: center;
      }
      h1 {
        font-size: 48px;
        line-height: 1.08;
        color: #11221B;
        margin-bottom: 16px;
        letter-spacing: -0.02em;
      }
      p {
        font-size: 22px;
        line-height: 1.45;
        color: #364B40;
      }
      .assay-card {
        background: #FFFFFF;
        border: 1.5px solid #CBD8CE;
        border-radius: 10px;
        padding: 24px 26px;
        box-shadow: 0 10px 26px rgba(17, 34, 27, 0.07);
      }
      .assay-title {
        font-family: Consolas, monospace;
        font-size: 14px;
        color: #166534;
        margin-bottom: 14px;
        font-weight: 700;
      }
      .assay-row {
        display: flex;
        justify-content: space-between;
        padding: 9px 0;
        border-top: 1px solid #E4ECE5;
        font-size: 17px;
      }
      .assay-row strong {
        font-family: Consolas, monospace;
        color: #11221B;
      }
      .footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-top: 1px solid #CBD8CE;
        padding-top: 16px;
        font-size: 16px;
        color: #475950;
      }
      .mono {
        font-family: Consolas, monospace;
        color: #11221B;
        font-weight: 600;
      }
    </style>
  </head>
  <body>
    <div class="frame">
      <div class="top">
        <div class="brand">
          <span class="seal">INS</span>
          <span>India FSSAI Additives API</span>
        </div>
        <div class="badge">FREE • KEYLESS • REST JSON</div>
      </div>

      <div class="main">
        <div>
          <h1>FSSAI Food Categories &amp; Permitted INS Additives</h1>
          <p>Look up ${c.additives} INS codes, ${c.categories} food categories (1.0–16.0), ${c.groups} Annexure-1 groups, and ${c.provisions.toLocaleString('en-IN')} statutory provisions.</p>
        </div>

        <div class="assay-card">
          <div class="assay-title">GET /v1/additives/211 • Appendix A v2</div>
          <div class="assay-row"><span>Unique INS Additives</span><strong>${c.additives}</strong></div>
          <div class="assay-row"><span>Food Categories (1.0–16.0)</span><strong>${c.categories}</strong></div>
          <div class="assay-row"><span>Table 1–15 Provisions</span><strong>${c.provisions.toLocaleString('en-IN')}</strong></div>
          <div class="assay-row"><span>GMP Table / Exclusions</span><strong>${c.gmp_additives} / ${c.gmp_exclusions}</strong></div>
          <div class="assay-row"><span>Statutory Notes</span><strong>${c.notes}</strong></div>
        </div>
      </div>

      <div class="footer">
        <span>Source: FSSAI Appendix A (Version 2, 04.11.2024) • fssai.gov.in</span>
        <span class="mono">/v1/additives • /v1/categories • /v1/notes</span>
      </div>
    </div>
  </body>
</html>`;

await fs.promises.mkdir(publicDir, { recursive: true });
await fs.promises.writeFile(tempHtml, html);

try {
  execFileSync(
    browser,
    [
      '--headless',
      '--disable-gpu',
      '--hide-scrollbars',
      '--window-size=1200,630',
      `--screenshot=${outPng}`,
      `file:///${tempHtml.replace(/\\/g, '/')}`,
    ],
    { stdio: 'pipe' },
  );
  const stat = await fs.promises.stat(outPng);
  console.log(`[og-image] Generated ${outPng} (${(stat.size / 1024).toFixed(1)} KB)`);
} finally {
  await fs.promises.rm(tempHtml, { force: true });
}
