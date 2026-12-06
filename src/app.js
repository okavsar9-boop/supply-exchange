import express from 'express';
import { fileURLToPath } from 'node:url';
import { validateProduct } from './validate.js';

const publicDir = fileURLToPath(new URL('../public', import.meta.url));
const docsDir = fileURLToPath(new URL('../docs', import.meta.url));

const apiError = (res, status, code, message, details) =>
  res.status(status).json({ error: { status, code, message, ...(details ? { details } : {}) } });

export function createApp({ store, partner, info }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '50kb' }));

  // Open CORS: the API is public and read by the partner's application.
  app.use('/api', (req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept',
    });
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const parseId = (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      apiError(res, 400, 'INVALID_ID', 'The product id must be a positive integer.');
      return null;
    }
    return id;
  };

  // ---- Service information -------------------------------------------------
  app.get('/api/info', (req, res) => res.json(info));

  app.get('/api/health', wrap(async (req, res) => {
    let database = 'up';
    try { await store.ping(); } catch { database = 'down'; }
    res.status(database === 'up' ? 200 : 503).json({
      status: database === 'up' ? 'ok' : 'degraded',
      database,
      uptimeSeconds: Math.round(process.uptime()),
      time: new Date().toISOString(),
    });
  }));

  // ---- Our products: the contract the partner consumes -----------------------
  app.get('/api/products', wrap(async (req, res) => {
    let rows = await store.list();
    const { q, category } = req.query;
    if (typeof category === 'string' && category) rows = rows.filter((r) => r.category.toLowerCase() === category.toLowerCase());
    if (typeof q === 'string' && q.trim()) {
      const needle = q.trim().toLowerCase();
      rows = rows.filter((r) => `${r.name} ${r.description}`.toLowerCase().includes(needle));
    }
    res.json(rows.map((r) => ({ ...r, supplier: info.owner.name })));
  }));

  app.get('/api/products/:id', wrap(async (req, res) => {
    const id = parseId(req, res); if (id === null) return;
    const row = await store.get(id);
    if (!row) return apiError(res, 404, 'NOT_FOUND', `Product ${id} does not exist.`);
    res.json({ ...row, supplier: info.owner.name });
  }));

  app.post('/api/products', wrap(async (req, res) => {
    const { value, errors } = validateProduct(req.body);
    if (errors) return apiError(res, 400, 'VALIDATION_FAILED', 'The product is not valid.', errors);
    const row = await store.create(value);
    res.status(201).location(`/api/products/${row.id}`).json({ ...row, supplier: info.owner.name });
  }));

  app.put('/api/products/:id', wrap(async (req, res) => {
    const id = parseId(req, res); if (id === null) return;
    const { value, errors } = validateProduct(req.body);
    if (errors) return apiError(res, 400, 'VALIDATION_FAILED', 'The product is not valid.', errors);
    const row = await store.update(id, value);
    if (!row) return apiError(res, 404, 'NOT_FOUND', `Product ${id} does not exist.`);
    res.json({ ...row, supplier: info.owner.name });
  }));

  app.delete('/api/products/:id', wrap(async (req, res) => {
    const id = parseId(req, res); if (id === null) return;
    if (!(await store.remove(id))) return apiError(res, 404, 'NOT_FOUND', `Product ${id} does not exist.`);
    res.sendStatus(204);
  }));

  // ---- External data: our BACKEND calls the partner's REST API ----------------
  // The browser never talks to the partner directly, so the partner being down
  // can only ever affect this one endpoint, never our own products.
  app.get('/api/external/products', wrap(async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await partner.fetchProducts());
  }));

  // ---- Documentation + static front end --------------------------------------
  app.use('/docs', express.static(docsDir));
  app.use(express.static(publicDir));

  app.use('/api', (req, res) => apiError(res, 404, 'NOT_FOUND', `No such endpoint: ${req.method} ${req.originalUrl}`));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return apiError(res, 400, 'INVALID_JSON', 'The request body is not valid JSON.');
    console.error(err);
    apiError(res, 500, 'INTERNAL_ERROR', 'Something went wrong on our side.');
  });

  return app;
}
