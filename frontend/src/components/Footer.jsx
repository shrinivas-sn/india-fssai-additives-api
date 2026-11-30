import React from 'react';
import { Link } from 'react-router-dom';
import { FSSAI_ROOT_URL, REGULATION_LABEL, REPO_URL } from '../content/site.js';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-copy">
          <p className="footer-attribution">
            Source:{' '}
            <a href={FSSAI_ROOT_URL} target="_blank" rel="noopener noreferrer">
              Food Safety and Standards Authority of India (FSSAI)
            </a>{' '}
            — {REGULATION_LABEL} (GIGW free reproduction with attribution).
          </p>
          <p className="footer-disclaimer">
            Carry regulatory Notes and Annex-to-GMP exclusions alongside maximum levels; structured JSON does not imply FSSAI endorsement.
          </p>
        </div>
        <div className="footer-links">
          <Link to="/docs">API Docs</Link>
          <Link to="/guides">Guides</Link>
          <Link to="/status">Provenance</Link>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
