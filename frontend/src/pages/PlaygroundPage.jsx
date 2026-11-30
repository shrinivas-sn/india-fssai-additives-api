import React, { useEffect, useRef, useState } from 'react';
import CustomSelect from '../components/CustomSelect.jsx';
import CodeSnippet from '../components/CodeSnippet.jsx';
import JsonViewer from '../components/JsonViewer.jsx';
import { useOrigin } from '../lib/site.jsx';

const ENDPOINT_PRESETS = [
  { value: '/v1/additives/211', label: 'GET /v1/additives/:ins (INS 211 Sodium benzoate)' },
  { value: '/v1/additives?q=benzoate&limit=10', label: 'GET /v1/additives?q=benzoate' },
  { value: '/v1/additives?group=PHOSPHATES&limit=10', label: 'GET /v1/additives?group=PHOSPHATES' },
  { value: '/v1/categories?level=1', label: 'GET /v1/categories?level=1 (1.0–16.0)' },
  { value: '/v1/categories/1.1.2/additives', label: 'GET /v1/categories/1.1.2/additives' },
  { value: '/v1/notes?note=52', label: 'GET /v1/notes?note=52' },
  { value: '/v1/notes?type=groups', label: 'GET /v1/notes?type=groups (Annexure-1)' },
  { value: '/v1/functional-classes', label: 'GET /v1/functional-classes (Section III)' },
  { value: '/v1/meta', label: 'GET /v1/meta (Provenance)' },
];

function sanitizeRelativePath(raw) {
  return `/${String(raw || '').trim().replace(/^\/+/, '')}`;
}

export default function PlaygroundPage() {
  const origin = useOrigin();
  const [selectedPreset, setSelectedPreset] = useState(ENDPOINT_PRESETS[0].value);
  const [pathInput, setPathInput] = useState(ENDPOINT_PRESETS[0].value);
  const [loading, setLoading] = useState(false);
  const [statusLine, setStatusLine] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [payload, setPayload] = useState(null);
  const reqCtrlRef = useRef(null);

  const runRequest = async (targetPath) => {
    const cleanPath = sanitizeRelativePath(targetPath);
    if (reqCtrlRef.current) reqCtrlRef.current.abort();
    const ctrl = new AbortController();
    reqCtrlRef.current = ctrl;

    setLoading(true);
    setErrorMsg('');
    const t0 = performance.now();
    try {
      const res = await fetch(cleanPath, { signal: ctrl.signal });
      const elapsed = Math.round(performance.now() - t0);
      const text = await res.text();
      setStatusLine(`HTTP ${res.status} • ${elapsed} ms`);
      try {
        setPayload(JSON.parse(text));
      } catch {
        setPayload({
          non_json_response: true,
          status: res.status,
          content_type: res.headers.get('content-type'),
          body_preview: text.slice(0, 500),
        });
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setErrorMsg(err.message || 'Request failed.');
      }
    } finally {
      if (!ctrl.signal.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    runRequest(pathInput);
    return () => {
      if (reqCtrlRef.current) reqCtrlRef.current.abort();
    };
  }, []);

  const handlePresetChange = (val) => {
    setSelectedPreset(val);
    setPathInput(val);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = sanitizeRelativePath(pathInput);
    setPathInput(clean);
    runRequest(clean);
  };

  const fullUrl = `${origin}${sanitizeRelativePath(pathInput)}`;

  return (
    <div className="container page-stack">
      <div className="page-intro">
        <h1>Interactive API Playground</h1>
        <p className="hero-lead">
          Execute live GET requests against the local or deployed FSSAI Additives API and inspect the exact JSON envelope.
        </p>
      </div>

      <form className="playground-form" onSubmit={handleSubmit}>
        <CustomSelect
          id="pg-preset"
          label="Endpoint Preset"
          value={selectedPreset}
          onChange={handlePresetChange}
          options={ENDPOINT_PRESETS}
          allowEmpty={false}
          ariaLabel="Endpoint preset"
        />
        <div className="input-wrap grow">
          <label className="field-label" htmlFor="pg-path">
            Request Path
          </label>
          <input
            id="pg-path"
            type="text"
            className="text-input mono-input"
            value={pathInput}
            onChange={(e) => setPathInput(e.target.value)}
          />
        </div>
        <div className="pg-btn-wrap">
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Running…' : 'Send Request'}
          </button>
        </div>
      </form>

      {statusLine ? <p className="mono-status">{statusLine}</p> : null}
      {errorMsg ? (
        <div className="alert-banner alert-warn" role="alert">
          {errorMsg}
        </div>
      ) : null}

      <div className="playground-outputs">
        <CodeSnippet code={`curl "${fullUrl}"`} language="curl" label="cURL" />
        <JsonViewer data={payload ?? { info: 'Run a request to view the JSON response.' }} title="Response Payload" />
      </div>
    </div>
  );
}
