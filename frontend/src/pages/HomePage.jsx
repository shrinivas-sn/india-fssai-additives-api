import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import snapshot from '../generated/snapshot.json' with { type: 'json' };
import CustomSelect from '../components/CustomSelect.jsx';

const counts = snapshot.meta.counts;

const GROUP_OPTIONS = [
  'BENZOATES',
  'PHOSPHATES',
  'SORBATES',
  'SULFITES',
  'ASCORBYL ESTERS',
  'CAROTENOIDS',
  'CHLOROPHYLLS AND CHLOROPHYLLINS, COPPER COMPLEXES',
  'HYDROXYBENZOATES, PARA-',
  'NITRITES',
  'POLYSORBATES',
  'QUILLAIA EXTRACTS',
  'RIBOFLAVINS',
  'SACCHARINS',
  'SODIUM ALUMINIUM PHOSPHATES',
  'STEAROYL LACTYLATES',
  'THIODIPROPIONATES',
  'TOCOPHEROLS',
];

export default function HomePage() {
  const [mode, setMode] = useState('ins'); // 'ins' | 'category'
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [gmpOnly, setGmpOnly] = useState('');

  const [additives, setAdditives] = useState(() => snapshot.featured_additives);
  const [selectedIns, setSelectedIns] = useState('211');
  const [insDetail, setInsDetail] = useState(() => snapshot.featured_additives.find((a) => a.ins === '211') || snapshot.featured_additives[0]);
  const [insLoading, setInsLoading] = useState(false);
  const [insError, setInsError] = useState('');

  const [catSearch, setCatSearch] = useState('');
  const [debouncedCatSearch, setDebouncedCatSearch] = useState('');
  const [categoriesList, setCategoriesList] = useState(() => snapshot.top_categories);
  const [selectedCat, setSelectedCat] = useState('1.1.2');
  const [catDetail, setCatDetail] = useState(() => snapshot.sample_category_lookup);
  const [catLoading, setCatLoading] = useState(false);
  const [catError, setCatError] = useState('');

  useEffect(() => {
    const id = setTimeout(() => setDebouncedQ(q.trim()), 220);
    return () => clearTimeout(id);
  }, [q]);

  useEffect(() => {
    const id = setTimeout(() => setDebouncedCatSearch(catSearch.trim()), 220);
    return () => clearTimeout(id);
  }, [catSearch]);

  useEffect(() => {
    if (mode !== 'ins') return;
    if (!debouncedQ && !groupFilter && !gmpOnly) {
      setAdditives(snapshot.featured_additives);
      setInsError('');
      return;
    }
    const ctrl = new AbortController();
    const params = new URLSearchParams({ limit: '40' });
    if (debouncedQ) params.set('q', debouncedQ);
    if (groupFilter) params.set('group', groupFilter);
    if (gmpOnly) params.set('gmp', gmpOnly);

    setInsError('');
    fetch(`/v1/additives?${params.toString()}`, { signal: ctrl.signal })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json?.error?.message || `HTTP ${res.status}`);
        setAdditives(json.data);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setInsError(err.message || 'Failed to query /v1/additives.');
      });
    return () => ctrl.abort();
  }, [mode, debouncedQ, groupFilter, gmpOnly]);

  useEffect(() => {
    if (mode !== 'ins' || !selectedIns) return;
    const cached = snapshot.featured_additives.find((a) => a.ins === selectedIns);
    if (cached && cached.provisions.length === cached.total_provisions) {
      setInsDetail(cached);
      setInsLoading(false);
      setInsError('');
      return;
    }
    const ctrl = new AbortController();
    setInsLoading(true);
    setInsError('');
    fetch(`/v1/additives/${encodeURIComponent(selectedIns)}`, { signal: ctrl.signal })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json?.error?.message || `HTTP ${res.status}`);
        setInsDetail(json.data);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setInsError(err.message || 'Failed to load INS profile.');
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setInsLoading(false);
      });
    return () => ctrl.abort();
  }, [mode, selectedIns]);

  useEffect(() => {
    if (mode !== 'category') return;
    if (!debouncedCatSearch) {
      setCategoriesList(snapshot.top_categories);
      setCatError('');
      return;
    }
    const ctrl = new AbortController();
    const params = new URLSearchParams({ q: debouncedCatSearch, limit: '40' });
    setCatError('');
    fetch(`/v1/categories?${params.toString()}`, { signal: ctrl.signal })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json?.error?.message || `HTTP ${res.status}`);
        setCategoriesList(json.data);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setCatError(err.message || 'Failed to search /v1/categories.');
      });
    return () => ctrl.abort();
  }, [mode, debouncedCatSearch]);

  useEffect(() => {
    if (mode !== 'category' || !selectedCat) return;
    const ctrl = new AbortController();
    setCatLoading(true);
    setCatError('');
    fetch(`/v1/categories/${encodeURIComponent(selectedCat)}/additives`, { signal: ctrl.signal })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json?.error?.message || `HTTP ${res.status}`);
        setCatDetail(json.data);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setCatError(err.message || 'Failed to load category additives.');
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setCatLoading(false);
      });
    return () => ctrl.abort();
  }, [mode, selectedCat]);

  const resetInsFilters = () => {
    setQ('');
    setDebouncedQ('');
    setGroupFilter('');
    setGmpOnly('');
    setSelectedIns('211');
  };

  const resetCatFilters = () => {
    setCatSearch('');
    setDebouncedCatSearch('');
    setSelectedCat('1.1.2');
  };

  return (
    <div className="container page-stack">
      <section className="hero-panel">
        <div className="hero-copy">
          <h1>FSSAI Permitted Food Additives and INS Number API</h1>
          <p className="hero-lead">
            Keyless JSON lookup for India’s official FSSAI Food Category System (1.0–16.0), INS additive maximum limits,
            Annexure-1 groups, and GMP exclusions from Appendix A (Version 2, 04.11.2024).
          </p>
          <div className="hero-actions">
            <Link to="/ins-number-list" className="btn btn-primary">
              INS number list of FSSAI permitted food additives
            </Link>
            <Link to="/playground" className="btn btn-secondary">
              Open API Playground
            </Link>
            <Link to="/docs" className="btn btn-secondary">
              Read Endpoint Docs
            </Link>
          </div>
        </div>
        <div className="assay-metrics" aria-label="Dataset coverage">
          <div className="metric-cell">
            <span className="metric-num">{counts.additives}</span>
            <span className="metric-label">INS Additives</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{counts.categories}</span>
            <span className="metric-label">Food Categories</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{counts.provisions.toLocaleString('en-IN')}</span>
            <span className="metric-label">Table Provisions</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{counts.gmp_additives} / {counts.gmp_exclusions}</span>
            <span className="metric-label">GMP / Exclusions</span>
          </div>
        </div>
      </section>

      <section className="assay-workbench" aria-label="Interactive compliance lookup">
        <div className="workbench-head">
          <div>
            <h2>Ingredient Label &amp; Category Assay</h2>
            <p className="muted-text">
              Switch between INS additive permissions and food-category maximum levels.
            </p>
          </div>
          <div
            className="mode-tabs"
            role="tablist"
            aria-label="Lookup mode"
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault();
                setMode((prev) => (prev === 'ins' ? 'category' : 'ins'));
              }
            }}
          >
            <button
              id="tab-ins"
              type="button"
              role="tab"
              aria-selected={mode === 'ins'}
              aria-controls="panel-assay"
              className={`mode-tab${mode === 'ins' ? ' active' : ''}`}
              onClick={() => setMode('ins')}
            >
              INS Additive Lookup
            </button>
            <button
              id="tab-category"
              type="button"
              role="tab"
              aria-selected={mode === 'category'}
              aria-controls="panel-assay"
              className={`mode-tab${mode === 'category' ? ' active' : ''}`}
              onClick={() => setMode('category')}
            >
              Food Category Limits
            </button>
          </div>
        </div>

        <div id="panel-assay" role="tabpanel" aria-labelledby={mode === 'ins' ? 'tab-ins' : 'tab-category'}>
        {mode === 'ins' ? (
          <div className="assay-grid">
            <div className="assay-left">
              <div className="filter-bar">
                <div className="input-wrap">
                  <label className="field-label" htmlFor="ins-search">
                    Search INS or Name
                  </label>
                  <input
                    id="ins-search"
                    type="search"
                    className="text-input"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="e.g. 211, TBHQ, aspartame, 322(i)"
                  />
                </div>
                <CustomSelect
                  id="group-select"
                  label="Annexure-1 Group"
                  value={groupFilter}
                  onChange={setGroupFilter}
                  options={GROUP_OPTIONS}
                  placeholder="All 17 groups"
                />
                <CustomSelect
                  id="gmp-select"
                  label="GMP Table"
                  value={gmpOnly}
                  onChange={setGmpOnly}
                  options={[
                    { value: 'true', label: 'GMP Table only' },
                    { value: 'false', label: 'Non-GMP only' },
                  ]}
                  placeholder="Any"
                />
              </div>

              {insError ? (
                <div className="alert-banner alert-warn" role="alert">
                  {insError}
                </div>
              ) : null}

              {additives.length === 0 ? (
                <div className="empty-box">
                  <p>No INS additives matched those filters.</p>
                  <button type="button" className="btn btn-secondary" onClick={resetInsFilters}>
                    Reset filters
                  </button>
                </div>
              ) : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>INS</th>
                        <th>Additive Name</th>
                        <th>Rules</th>
                      </tr>
                    </thead>
                    <tbody>
                      {additives.map((a) => (
                        <tr
                          key={a.ins}
                          tabIndex={0}
                          className={selectedIns === a.ins ? 'selected-row' : ''}
                          onClick={() => setSelectedIns(a.ins)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedIns(a.ins);
                            }
                          }}
                        >
                          <td className="mono-cell">INS {a.ins}</td>
                          <td>
                            <span className="row-title">{a.name}</span>
                            {a.gmp_table ? <span className="pill pill-green">GMP Table</span> : null}
                          </td>
                          <td className="mono-cell">{a.provision_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="assay-right">
              {insLoading ? <p className="muted-text">Loading INS {selectedIns} provisions…</p> : null}
              {insDetail ? (
                <div className="detail-card">
                  <div className="detail-head">
                    <div>
                      <span className="code-badge">INS {insDetail.ins}</span>
                      <h3>{insDetail.name}</h3>
                    </div>
                    {insDetail.gmp_table ? <span className="pill pill-green">GMP Table Permitted</span> : null}
                  </div>

                  {insDetail.groups?.length ? (
                    <p className="detail-sub">
                      Annexure-1 Group: <strong>{insDetail.groups.join(', ')}</strong>
                    </p>
                  ) : null}

                  {insDetail.gmp_provision ? (
                    <p className="notice-line notice-green">{insDetail.gmp_provision}</p>
                  ) : null}

                  <div className="sub-table-wrap">
                    <table className="data-table compact">
                      <thead>
                        <tr>
                          <th>Category</th>
                          <th>Max Level</th>
                          <th>Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(insDetail.provisions || []).slice(0, 14).map((p, idx) => (
                          <tr key={`${p.category_code}-${idx}`}>
                            <td>
                              <span className="mono-cell">{p.category_code}</span> {p.category_name}
                              {p.via_group ? <span className="pill pill-amber">via {p.via_group}</span> : null}
                            </td>
                            <td className="mono-cell">{p.max_level || '—'}</td>
                            <td className="mono-cell">{p.notes?.join(', ') || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {(insDetail.total_provisions || 0) > 14 ? (
                    <p className="muted-text">
                      Showing 14 of {insDetail.total_provisions} category rules. Query{' '}
                      <code>/v1/additives/{insDetail.ins}</code> for the full list.
                    </p>
                  ) : null}

                  {insDetail.notes_legend && Object.keys(insDetail.notes_legend).length > 0 ? (
                    <div className="notes-box">
                      <h4>Referenced Statutory Notes</h4>
                      <ul>
                        {Object.entries(insDetail.notes_legend)
                          .slice(0, 5)
                          .map(([no, txt]) => (
                            <li key={no}>
                              <strong>Note {no}:</strong> {txt}
                            </li>
                          ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="assay-grid">
            <div className="assay-left">
              <div className="filter-bar single">
                <div className="input-wrap">
                  <label className="field-label" htmlFor="cat-search">
                    Search Food Category Code or Name
                  </label>
                  <input
                    id="cat-search"
                    type="search"
                    className="text-input"
                    value={catSearch}
                    onChange={(e) => setCatSearch(e.target.value)}
                    placeholder="e.g. 1.1.2, cheese, fruit juice, bakery"
                  />
                </div>
              </div>

              {catError ? (
                <div className="alert-banner alert-warn" role="alert">
                  {catError}
                </div>
              ) : null}

              {categoriesList.length === 0 ? (
                <div className="empty-box">
                  <p>No food categories matched "{catSearch}".</p>
                  <button type="button" className="btn btn-secondary" onClick={resetCatFilters}>
                    Reset category search
                  </button>
                </div>
              ) : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Category Name</th>
                        <th>GMP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categoriesList.map((c) => (
                        <tr
                          key={c.code}
                          tabIndex={0}
                          className={selectedCat === c.code ? 'selected-row' : ''}
                          onClick={() => setSelectedCat(c.code)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedCat(c.code);
                            }
                          }}
                        >
                          <td className="mono-cell">{c.code}</td>
                          <td>{c.name}</td>
                          <td>
                            {c.gmp_excluded ? (
                              <span className="pill pill-amber">Excluded</span>
                            ) : (
                              <span className="pill pill-green">Allowed</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="assay-right">
              {catLoading ? <p className="muted-text">Loading category {selectedCat}…</p> : null}
              {catDetail ? (
                <div className="detail-card">
                  <div className="detail-head">
                    <div>
                      <span className="code-badge">Category {catDetail.category.code}</span>
                      <h3>{catDetail.category.name}</h3>
                    </div>
                    {catDetail.excluded_by_annex_to_gmp ? (
                      <span className="pill pill-amber">Annex-to-GMP Excluded</span>
                    ) : catDetail.gmp_table_applies ? (
                      <span className="pill pill-green">GMP Table Applies</span>
                    ) : null}
                  </div>

                  {catDetail.no_additives_permitted ? (
                    <p className="notice-line notice-amber">
                      Table {catDetail.category.table_number}: No additives permitted in this category.
                    </p>
                  ) : null}
                  {catDetail.special_standard_reference ? (
                    <p className="notice-line notice-amber">{catDetail.special_standard_notice}</p>
                  ) : null}

                  <div className="sub-table-wrap">
                    <table className="data-table compact">
                      <thead>
                        <tr>
                          <th>Additive</th>
                          <th>INS</th>
                          <th>Max Level</th>
                          <th>Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(catDetail.direct_provisions || []).slice(0, 14).map((p) => (
                          <tr key={p.id}>
                            <td>
                              {p.additive_name}
                              {p.is_group ? <span className="pill pill-green">Group</span> : null}
                            </td>
                            <td className="mono-cell">{p.ins || (p.is_group ? `${p.ins_list.length} INS` : '—')}</td>
                            <td className="mono-cell">{p.max_level || '—'}</td>
                            <td className="mono-cell">{p.notes?.join(', ') || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="muted-text">
                    Direct rules: {catDetail.direct_count} • Ancestor-inherited rules: {catDetail.inherited_count}
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        )}
        </div>
      </section>

      <section className="categories-overview" aria-label="FSSAI top-level food categories">
        <div className="section-head">
          <h2>FSSAI Food Category System (1.0–16.0)</h2>
          <p className="muted-text">Select a top-level category to inspect its permitted additives and Annex-to-GMP status.</p>
        </div>
        <div className="category-grid">
          {snapshot.top_categories.map((cat) => (
            <button
              key={cat.code}
              type="button"
              className="category-tile"
              onClick={() => {
                setMode('category');
                setSelectedCat(cat.code);
              }}
            >
              <span className="mono-cell tile-code">{cat.code}</span>
              <span className="tile-name">{cat.name}</span>
              <span className="tile-meta">{cat.child_count} subcategories</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
