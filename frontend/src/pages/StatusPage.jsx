import React, { useEffect, useState } from 'react';
import StatusBadge from '../components/StatusBadge.jsx';
import snapshot from '../generated/snapshot.json' with { type: 'json' };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatDisplayDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value || '');
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export default function StatusPage() {
  const [healthState, setHealthState] = useState('operational');
  const [meta, setMeta] = useState(snapshot.meta);
  const [probeError, setProbeError] = useState('');

  useEffect(() => {
    const ctrl = new AbortController();
    setHealthState('checking');
    Promise.all([
      fetch('/health', { signal: ctrl.signal }).then(async (r) => {
        if (!r.ok) throw new Error(`GET /health returned ${r.status}`);
        return r.json();
      }),
      fetch('/v1/meta', { signal: ctrl.signal }).then(async (r) => {
        if (!r.ok) throw new Error(`GET /v1/meta returned ${r.status}`);
        return r.json();
      }),
    ])
      .then(([hJson, mJson]) => {
        setHealthState(hJson?.data?.status === 'operational' ? 'operational' : 'degraded');
        if (mJson?.data) setMeta(mJson.data);
        setProbeError('');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setHealthState('degraded');
          setProbeError(err.message || 'Health probe failed.');
        }
      });
    return () => ctrl.abort();
  }, []);

  const c = meta.counts;
  const src = meta.source;

  return (
    <div className="container page-stack">
      <div className="status-top">
        <div>
          <h1>Service Status &amp; Provenance</h1>
          <p className="hero-lead">Live API health check and FSSAI Appendix A source PDF verification metadata.</p>
          <p style={{ fontSize: '0.88rem', opacity: 0.78, margin: '4px 0 0' }}>{`Last updated: ${formatDisplayDate(meta.fetched_at)}`}</p>
        </div>
        <StatusBadge status={healthState} />
      </div>

      {probeError ? (
        <div className="alert-banner alert-warn" role="alert">
          {probeError}
        </div>
      ) : null}

      <div className="provenance-grid">
        <div className="detail-card">
          <h2>Source Document Provenance</h2>
          <dl className="kv-list">
            <div>
              <dt>Regulation</dt>
              <dd>{meta.regulation}</dd>
            </div>
            <div>
              <dt>Version</dt>
              <dd>{meta.version}</dd>
            </div>
            <div>
              <dt>PDF Pages / Size</dt>
              <dd>
                {src.pages} pages • {src.bytes.toLocaleString('en-IN')} bytes
              </dd>
            </div>
            <div>
              <dt>Last-Modified</dt>
              <dd className="mono-cell">{src.last_modified}</dd>
            </div>
            <div>
              <dt>SHA-256 Digest</dt>
              <dd className="mono-cell break-all">{src.sha256}</dd>
            </div>
          </dl>
        </div>

        <div className="detail-card">
          <h2>Normalized Dataset Counts</h2>
          <dl className="kv-list">
            <div>
              <dt>Unique INS Additives</dt>
              <dd className="mono-cell">{c.additives}</dd>
            </div>
            <div>
              <dt>Food Categories (1.0–16.0)</dt>
              <dd className="mono-cell">{c.categories}</dd>
            </div>
            <div>
              <dt>Table 1–15 Provisions</dt>
              <dd className="mono-cell">{c.provisions.toLocaleString('en-IN')}</dd>
            </div>
            <div>
              <dt>Annexure-1 Groups</dt>
              <dd className="mono-cell">{c.groups}</dd>
            </div>
            <div>
              <dt>Statutory Notes</dt>
              <dd className="mono-cell">{c.notes}</dd>
            </div>
            <div>
              <dt>Section III Functional Classes</dt>
              <dd className="mono-cell">{c.functional_classes}</dd>
            </div>
            <div>
              <dt>GMP Table / Exclusions</dt>
              <dd className="mono-cell">
                {c.gmp_additives} / {c.gmp_exclusions}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
