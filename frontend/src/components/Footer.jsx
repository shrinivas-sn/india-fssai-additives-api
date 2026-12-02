import React from 'react';
import { Link } from 'react-router-dom';
import identity from '../content/identity.json';
import { FSSAI_ROOT_URL, REGULATION_LABEL } from '../content/site.js';

export default function Footer() {
  const { person, project } = identity;
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-grid">
          <div className="footer-meta">
            <p className="footer-builder">
              Built and maintained by <a href={person.url}>{person.name}</a>
            </p>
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

          <nav className="footer-nav" aria-label="Footer navigation">
            <p className="footer-nav-heading">Resources</p>
            <ul className="footer-nav-list">
              <li>
                <Link to="/about">About &amp; contact</Link>
              </li>
              <li>
                <Link to="/docs">API Docs</Link>
              </li>
              <li>
                <Link to="/guides">Guides</Link>
              </li>
              <li>
                <Link to="/status">Provenance</Link>
              </li>
              <li>
                <a href={project.repo} target="_blank" rel="noopener noreferrer">
                  Source on GitHub
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
