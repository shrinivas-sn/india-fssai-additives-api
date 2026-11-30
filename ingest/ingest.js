import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeDataset } from './lib/normalize.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_URL = 'https://www.fssai.gov.in/upload/uploadfiles/files/Appendix%20A(2).pdf';
const ATTRIBUTION =
  'Food Safety and Standards Authority of India (FSSAI), Ministry of Health & Family Welfare, Government of India (fssai.gov.in) — Food Safety and Standards (Food Products Standards and Food Additives) Regulations, 2011, Appendix A (Version 2, 04.11.2024)';
const DISCLAIMER =
  'Structured JSON extracted from FSSAI Appendix A (Version 2, 04.11.2024). Always verify regulatory notes, group provisions, and Annex-to-GMP exclusions against the official Gazette text before commercial labelling.';

function findPython() {
  if (process.env.PYTHON_BIN && fs.existsSync(process.env.PYTHON_BIN)) return process.env.PYTHON_BIN;
  const candidates = [
    path.join(rootDir, 'ingest', '.venv', 'Scripts', 'python.exe'),
    path.join(rootDir, 'ingest', '.venv', 'bin', 'python'),
    'C:\\Users\\Dell\\.gemini\\antigravity-cli\\brain\\397fadae-8158-4db9-861f-adcb0a1a5c48\\scratch\\.venv\\Scripts\\python.exe',
    'python',
    'python3',
  ];
  for (const c of candidates) {
    if (c.includes(path.sep) ? fs.existsSync(c) : true) {
      try {
        execFileSync(c, ['-c', 'import pymupdf'], { stdio: 'pipe' });
        return c;
      } catch {
        // try next
      }
    }
  }
  throw new Error('No Python interpreter with pymupdf installed found. Set PYTHON_BIN or install ingest/requirements.txt.');
}

function parseArgs(argv) {
  const out = { rawDir: null, outDir: path.join(rootDir, 'data', 'fssai'), checkOnly: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--raw-dir' && argv[i + 1]) out.rawDir = path.resolve(argv[++i]);
    else if (argv[i] === '--out-dir' && argv[i + 1]) out.outDir = path.resolve(argv[++i]);
    else if (argv[i] === '--check-only') out.checkOnly = true;
  }
  return out;
}

async function resolvePdf(rawDir) {
  if (rawDir) {
    for (const name of ['AppendixA2.pdf', 'Appendix A(2).pdf']) {
      const candidate = path.join(rawDir, name);
      if (fs.existsSync(candidate)) {
        const buf = fs.readFileSync(candidate);
        const headersPath = path.join(rawDir, 'headers.txt');
        let lastModified = 'Wed, 26 Aug 2026 08:57:41 GMT';
        let etag = '"6a8eaa85-520d60"';
        if (fs.existsSync(headersPath)) {
          const hdr = fs.readFileSync(headersPath, 'utf8');
          const lm = hdr.match(/^Last-Modified:\s*(.+)$/im);
          const et = hdr.match(/^ETag:\s*(.+)$/im);
          if (lm) lastModified = lm[1].trim();
          if (et) etag = et[1].trim();
        }
        return { pdfPath: candidate, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'), lastModified, etag };
      }
    }
    throw new Error(`No AppendixA2.pdf or Appendix A(2).pdf found in ${rawDir}`);
  }

  const cacheDir = path.join(rootDir, 'ingest', 'raw');
  fs.mkdirSync(cacheDir, { recursive: true });
  const pdfPath = path.join(cacheDir, 'AppendixA2.pdf');
  const res = await fetch(SOURCE_URL, { headers: { 'User-Agent': 'india-fssai-additives-api-ingest/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${SOURCE_URL}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(pdfPath, buf);
  return {
    pdfPath,
    bytes: buf.length,
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    lastModified: res.headers.get('last-modified') || null,
    etag: res.headers.get('etag') || null,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const metaPath = path.join(args.outDir, 'meta.json');

  if (args.checkOnly) {
    const head = await fetch(SOURCE_URL, { method: 'HEAD', headers: { 'User-Agent': 'india-fssai-additives-api-ingest/1.0' } });
    if (!head.ok) throw new Error(`HEAD ${SOURCE_URL} returned ${head.status}`);
    const remoteLm = head.headers.get('last-modified');
    const remoteEtag = head.headers.get('etag');
    const current = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : null;
    const unchanged =
      current &&
      current.source?.last_modified === remoteLm &&
      current.source?.etag === remoteEtag;
    console.log(JSON.stringify({ unchanged, remote_last_modified: remoteLm, remote_etag: remoteEtag }, null, 2));
    return;
  }

  const source = await resolvePdf(args.rawDir);
  const python = findPython();
  const tempRawJson = path.join(rootDir, 'ingest', '.tmp-raw.json');
  const parserScript = path.join(rootDir, 'ingest', 'parse_appendix_a.py');

  try {
    execFileSync(python, [parserScript, source.pdfPath, tempRawJson], { stdio: 'inherit' });
    const raw = JSON.parse(fs.readFileSync(tempRawJson, 'utf8'));
    const normalized = normalizeDataset(raw);

    fs.mkdirSync(args.outDir, { recursive: true });
    const writeJson = (name, value) =>
      fs.writeFileSync(path.join(args.outDir, name), `${JSON.stringify(value, null, 2)}\n`, 'utf8');

    writeJson('categories.json', normalized.categories);
    writeJson('additives.json', normalized.additives);
    writeJson('provisions.json', normalized.provisions);
    writeJson('groups.json', normalized.groups);
    writeJson('notes.json', normalized.notes);
    writeJson('functional_classes.json', normalized.functional_classes);
    writeJson('gmp.json', normalized.gmp);

    const meta = {
      regulation: 'Food Safety and Standards (Food Products Standards and Food Additives) Regulations, 2011 — Appendix A',
      version: 'Version 2 (04.11.2024)',
      fetched_at: new Date().toISOString(),
      attribution: ATTRIBUTION,
      disclaimer: DISCLAIMER,
      source: {
        url: SOURCE_URL,
        pages: raw.pages,
        bytes: source.bytes,
        sha256: source.sha256,
        last_modified: source.lastModified,
        etag: source.etag,
      },
      counts: {
        categories: normalized.categories.length,
        additives: normalized.additives.length,
        provisions: normalized.provisions.length,
        groups: normalized.groups.length,
        notes: normalized.notes.length,
        functional_classes: normalized.functional_classes.length,
        gmp_additives: normalized.gmp.additives.length,
        gmp_exclusions: normalized.gmp.exclusions.length,
      },
    };
    writeJson('meta.json', meta);
    console.log('[ingest] Wrote normalized FSSAI dataset:', JSON.stringify(meta.counts));
  } finally {
    fs.rmSync(tempRawJson, { force: true });
  }
}

main().catch((err) => {
  console.error('[ingest] Failed:', err);
  process.exit(1);
});
