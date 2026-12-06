import React from 'react';
import { Link } from 'react-router-dom';
import identity from '../content/identity.json';
import { FSSAI_ROOT_URL } from '../content/site.js';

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
              — Food Products Standards and Food Additives Regulations, 2011, Appendix A (GIGW free reproduction with
              attribution). Structured JSON does not imply FSSAI endorsement.
            </p>
          </div>

          <nav className="footer-nav" aria-label="Footer navigation">
            <Link to="/about">About &amp; contact</Link>
            <a href={project.repo} target="_blank" rel="noopener noreferrer">
              Source on GitHub
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
