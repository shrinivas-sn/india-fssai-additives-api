import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { ApiError, FssaiService } from './fssai-service.js';

const NAME = 'India FSSAI Food Categories & Permitted Additives (INS) API';
export const ATTRIBUTION_FALLBACK =
  'Food Safety and Standards Authority of India (FSSAI), Ministry of Health & Family Welfare, Government of India (fssai.gov.in) — Food Safety and Standards (Food Products Standards and Food Additives) Regulations, 2011, Appendix A (Version 2, 04.11.2024)';

const ENDPOINTS = [
  'GET /health',
  'GET /v1/additives[?q=&ins=&group=&gmp=true|false&limit=&offset=]',
  'GET /v1/additives/:ins',
  'GET /v1/categories[?q=&parent=&level=1|2|3|4&gmp_excluded=true|false&limit=&offset=]',
  'GET /v1/categories/:code',
  'GET /v1/categories/:code/additives[?include_inherited=true|false&q=&limit=&offset=]',
  'GET /v1/notes[?type=notes|groups&note=&q=&limit=&offset=]',
  'GET /v1/functional-classes',
  'GET /v1/meta',
];

const distDir = fileURLToPath(new URL('../../frontend/dist', import.meta.url));
const PAGES = ['/', '/docs', '/playground', '/status', '/guides'];

export function createApp(options = {}) {
  const app = express();
  const fssai = options.fssaiService ?? new FssaiService({ dataDir: options.dataDir });

  app.set('trust proxy', options.trustProxy ?? 1);
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.use(cors({ origin: '*', methods: ['GET', 'HEAD', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Accept'] }));

  const limiter =
    options.rateLimit !== false
      ? rateLimit({
          windowMs: 15 * 60 * 1000,
          limit: options.rateLimitMax ?? 100,
          standardHeaders: false,
          legacyHeaders: false,
          handler: (req, res) => {
            res.setHeader('Cache-Control', 'no-store');
            return res.status(429).json({
              success: false,
              error: {
                code: 'RATE_LIMITED',
                message: 'Too many requests. The limit is 100 requests per 15 minutes per IP address on each server instance.',
              },
            });
          },
        })
      : (req, res, next) => next();

  const ok = (res, data, meta = {}) => {
    const { fetched_at, attribution, disclaimer } = fssai.meta;
    res.status(200).json({
      success: true,
      data,
      meta: {
        ...meta,
        attribution: attribution ?? ATTRIBUTION_FALLBACK,
        disclaimer,
        latest_fetched_at: fetched_at,
      },
    });
  };

  const info = (req, res) =>
    ok(res, {
      name: NAME,
      description:
        "Free, keyless REST API for India's FSSAI Food Category System (1.0–16.0), permitted food additives by INS number, Annexure-1 groups, GMP Table provisions, and statutory maximum limits.",
      coverage: fssai.coverage(),
      endpoints: ENDPOINTS,
      rate_limit: '100 requests per 15 minutes per IP address, counted on each server instance',
      status: 'operational',
    });

  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir, { index: false }));
    const sendPage = (file) => (req, res, next) =>
      req.accepts(['json', 'html']) === 'html' ? res.sendFile(path.join(distDir, file)) : next();
    for (const page of PAGES) app.get(page, sendPage(page === '/' ? 'index.html' : `${page.slice(1)}/index.html`));
    app.get('/guides/:id', (req, res, next) =>
      req.accepts(['json', 'html']) === 'html' &&
      /^[a-z0-9-]+$/.test(req.params.id) &&
      fs.existsSync(path.join(distDir, 'guides', req.params.id, 'index.html'))
        ? res.sendFile(path.join(distDir, 'guides', req.params.id, 'index.html'))
        : next(),
    );
  }

  app.get('/', limiter, info);
  app.get('/health', limiter, info);

  const v1 = express.Router();
  v1.use(limiter);

  v1.get('/additives', (req, res) => {
    const result = fssai.queryAdditives(req.query);
    ok(res, result.items, {
      count: result.items.length,
      total_matched: result.total_matched,
      ...result.filters,
    });
  });

  v1.get('/additives/:ins', (req, res) => {
    const record = fssai.getAdditive(req.params.ins);
    ok(res, record, { count: record.total_provisions });
  });

  v1.get('/categories', (req, res) => {
    const result = fssai.queryCategories(req.query);
    ok(res, result.items, {
      count: result.items.length,
      total_matched: result.total_matched,
      ...result.filters,
    });
  });

  v1.get('/categories/:code', (req, res) => {
    const record = fssai.getCategory(req.params.code);
    ok(res, record, { count: 1 });
  });

  v1.get('/categories/:code/additives', (req, res) => {
    const payload = fssai.getCategoryAdditives(req.params.code, req.query);
    ok(res, payload, {
      count: payload.direct_provisions.length,
      inherited_count: payload.inherited_count,
    });
  });

  v1.get('/notes', (req, res) => {
    const result = fssai.queryNotesOrGroups(req.query);
    ok(res, result.items, {
      count: result.items.length,
      total_matched: result.total_matched,
      ...result.filters,
    });
  });

  v1.get('/functional-classes', (req, res) => {
    const classes = fssai.listFunctionalClasses();
    ok(res, classes, { count: classes.length });
  });

  v1.get('/meta', (req, res) => {
    ok(res, fssai.provenance(), { count: fssai.meta.counts.provisions });
  });

  app.use('/v1', v1);

  app.use((req, res) => {
    if (
      req.accepts(['json', 'html']) === 'html' &&
      req.path !== '/v1' &&
      !req.path.startsWith('/v1/') &&
      fs.existsSync(path.join(distDir, '404.html'))
    ) {
      return res.status(404).sendFile(path.join(distDir, '404.html'));
    }
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: `Route '${req.method} ${req.path}' not found. See GET /health for the endpoint list.` },
    });
  });

  app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    if (err instanceof ApiError) {
      return res.status(err.status).json({
        success: false,
        error: { code: err.code, message: err.message, ...err.extra },
      });
    }
    if (!options.quiet) console.error(err);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'An unexpected internal server error occurred.' },
    });
  });

  return { app, fssai };
}
