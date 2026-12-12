import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import insData from '../generated/ins-number-list.json';

export default function InsNumberListPage() {
  const [queryText, setQueryText] = useState('');
  const [selectedAdditive, setSelectedAdditive] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef(null);

  const filteredAdditives = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return insData.additives;
    return insData.additives.filter((a) =>
      `${a.ins} ${a.name} ${(a.groups || []).join(' ')}`.toLowerCase().includes(q),
    );
  }, [queryText]);

  async function loadPermittedCategories(ins) {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/v1/additives/${encodeURIComponent(ins)}`, { signal: ctrl.signal });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setSelectedAdditive(null);
        setError(json?.error?.message || `HTTP ${res.status}`);
        return;
      }
      setSelectedAdditive(json.data);
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message || 'Failed to load additive details.');
    } finally {
      if (abortRef.current === ctrl) setLoading(false);
    }
  }

  return (
    <div className="container page-stack">
      <section className="hero-panel">
        <div className="hero-copy">
          <h1>INS number list of FSSAI permitted food additives</h1>
          <p className="hero-lead">
            What is an INS number? The International Numbering System (INS) assigns standardized codes (such as 211 for
            Benzoates or 330 for Citric acid) used by FSSAI Appendix A to identify food additives. This table lists all{' '}
            {insData.meta.counts.additives} permitted additives across food categories 1.0–16.0 only ({insData.meta.attribution}).
          </p>

          <div style={{ marginTop: 12, maxWidth: 420 }}>
            <label htmlFor="ins-filter" style={{ display: 'block', marginBottom: 4 }}>
              Search by INS number, additive name, or group
            </label>
            <input
              id="ins-filter"
              type="search"
              className="text-input"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="e.g. 211, benzoate, curcumin, xantham"
            />
          </div>
        </div>
      </section>

      {loading && <p className="muted-text">Loading permitted food categories…</p>}
      {error && (
        <p role="alert" style={{ color: '#b91c1c' }}>
          {error}
        </p>
      )}
      {selectedAdditive && (
        <section className="panel">
          <h2>
            INS {selectedAdditive.ins} — {selectedAdditive.name}
          </h2>
          <p className="muted-text">
            {selectedAdditive.total_provisions ?? (selectedAdditive.provisions || []).length} category provisions · GMP
            Table: {selectedAdditive.gmp_table ? 'Yes' : 'No'}
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Food Category</th>
                  <th>Category Name</th>
                  <th>Max Limit</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {(selectedAdditive.provisions || []).slice(0, 50).map((p, idx) => (
                  <tr key={`${p.category_code}-${idx}`}>
                    <td>{p.category_code}</td>
                    <td>{p.category_name}</td>
                    <td>{p.max_limit ?? p.limit_text ?? 'GMP'}</td>
                    <td>{(p.notes || []).join(', ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="panel">
        <p className="muted-text">
          Showing {filteredAdditives.length} of {insData.additives.length} permitted INS additives (food categories
          1.0–16.0).
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>INS Number</th>
                <th>Additive Name</th>
                <th>Annexure Groups</th>
                <th>GMP Table</th>
                <th>Provisions</th>
              </tr>
            </thead>
            <tbody>
              {filteredAdditives.map((a) => (
                <tr key={a.ins}>
                  <td>{a.ins}</td>
                  <td>{a.name}</td>
                  <td>{(a.groups || []).join(', ') || '—'}</td>
                  <td>{a.gmp_table ? 'Yes' : 'No'}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => loadPermittedCategories(a.ins)}
                    >
                      {a.provision_count} categories (INS {a.ins})
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>Use this as an API</h2>
        <p>Look up permitted categories and mg/kg limits for any INS number over keyless JSON.</p>
        <pre>
          <code>curl &quot;https://india-fssai-additives-api.vercel.app/v1/additives/211&quot;</code>
        </pre>
        <p>
          <Link to="/docs">Read /v1/additives documentation</Link>
        </p>
      </section>
    </div>
  );
}
