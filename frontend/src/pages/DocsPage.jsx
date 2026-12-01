import React from 'react';
import CodeSnippet from '../components/CodeSnippet.jsx';
import { FSSAI_ROOT_URL, REGULATION_LABEL } from '../content/site.js';
import { useOrigin } from '../lib/site.jsx';

const ROUTES = [
  {
    method: 'GET',
    path: '/health',
    summary: 'Service health check, dataset counts, endpoint list, and FSSAI attribution. Also mirrored at GET /.',
    params: 'None',
  },
  {
    method: 'GET',
    path: '/v1/additives',
    summary: 'Search and filter unique INS additives.',
    params: 'q (text), ins (code substring), group (exact Annexure-1 group), gmp (true|false), limit (1-100), offset',
  },
  {
    method: 'GET',
    path: '/v1/additives/:ins',
    summary: 'Full INS additive profile with direct and group-inherited category provisions, GMP status, and Notes.',
    params: ':ins (e.g. 211, 322(i), INS 950)',
  },
  {
    method: 'GET',
    path: '/v1/categories',
    summary: 'Filter hierarchical FSSAI Food Category System entries (1.0–16.0).',
    params: 'q (text), parent (code), level (1|2|3|4), gmp_excluded (true|false), limit (1-300), offset',
  },
  {
    method: 'GET',
    path: '/v1/categories/:code',
    summary: 'Single food category metadata, ancestors, children, Section II description, and Annex-to-GMP exclusion status.',
    params: ':code (e.g. 1.1.2, 16.0)',
  },
  {
    method: 'GET',
    path: '/v1/categories/:code/additives',
    summary: 'Direct and ancestor-inherited permitted additives for a food category, plus Annex-to-GMP status and Notes legend.',
    params: ':code, include_inherited (true|false), q (filter), limit (1-300), offset',
  },
  {
    method: 'GET',
    path: '/v1/notes',
    summary: 'Look up statutory Notes to Tables 1–15 or Annexure-1 additive groups.',
    params: 'type (notes|groups), note (exact note ref e.g. 52, XS243), q (text), limit (1-200), offset',
  },
  {
    method: 'GET',
    path: '/v1/functional-classes',
    summary: 'All 27 official Section III functional classes with definitions and technological purposes.',
    params: 'None',
  },
  {
    method: 'GET',
    path: '/v1/meta',
    summary: 'Upstream Appendix A PDF URL, SHA-256 digest, Last-Modified header, and normalized record counts.',
    params: 'None',
  },
];

export default function DocsPage() {
  const origin = useOrigin();

  return (
    <div className="container page-stack">
      <div className="page-intro">
        <h1>API Documentation</h1>
        <p className="hero-lead">
          Free, keyless, CORS-enabled REST JSON endpoints for FSSAI Appendix A. No API key or authentication header is required.
        </p>
      </div>

      <section className="doc-section">
        <h2>Endpoints</h2>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Method</th>
                <th>Path</th>
                <th>Query / Path Parameters</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {ROUTES.map((r) => (
                <tr key={r.path}>
                  <td className="mono-cell">{r.method}</td>
                  <td className="mono-cell">{r.path}</td>
                  <td>{r.params}</td>
                  <td>{r.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="doc-section">
        <h2>Quickstart Examples</h2>
        <div className="snippets-stack">
          <CodeSnippet
            label="cURL — INS 211 Profile"
            code={`curl "${origin}/v1/additives/211"`}
          />
          <CodeSnippet
            label="JavaScript (fetch) — Category 1.1.2 Compliance"
            code={`const res = await fetch('${origin}/v1/categories/1.1.2/additives');\nconst { data, meta } = await res.json();\nconsole.log(data.direct_provisions.length, meta.attribution);`}
          />
          <CodeSnippet
            label="Python (requests) — Search Additives"
            code={`import requests\nr = requests.get("${origin}/v1/additives", params={"q": "benzoate"})\nprint(r.json()["data"])`}
          />
        </div>
      </section>

      <section className="doc-section">
        <h2>Response Envelope, Errors &amp; Rate Limit</h2>
        <ul className="plain-list">
          <li>
            <strong>Success (200):</strong> <code>{`{ "success": true, "data": ..., "meta": { "attribution": "...", "latest_fetched_at": "..." } }`}</code>
          </li>
          <li>
            <strong>Error (400 / 404 / 429):</strong> <code>{`{ "success": false, "error": { "code": "...", "message": "..." } }`}</code>
          </li>
          <li>
            <strong>Rate limit:</strong> 100 requests per 15 minutes per IP address on each server instance (HTTP 429 <code>RATE_LIMITED</code>).
          </li>
          <li>
            <strong>Scope boundaries:</strong> Tables 1–15 do not publish per-INS functional class tags (Section III functional classes live at{' '}
            <code>/v1/functional-classes</code>). Product-level FBO licenses and barcode scans are not included.
          </li>
        </ul>
      </section>

      <section className="doc-section">
        <h2>Attribution &amp; Licensing</h2>
        <p>
          Data reproduced from{' '}
          <a href={FSSAI_ROOT_URL} target="_blank" rel="noopener noreferrer">
            Food Safety and Standards Authority of India (FSSAI)
          </a>{' '}
          under FSSAI’s GIGW Copyright Policy ({REGULATION_LABEL}). Always retain statutory Notes and Annex-to-GMP exclusions alongside numerical limits.
        </p>
      </section>
      <section className="panel">
        <h2>Machine-Readable Specifications</h2>
        <p>
          Download the <a href="/openapi.json">OpenAPI 3.1 specification</a> (<code>/openapi.json</code>) or the{' '}
          <a href="/llms.txt">LLMs index</a> (<code>/llms.txt</code>).
        </p>
      </section>
    </div>
  );
}
