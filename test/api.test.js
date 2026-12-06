import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createMemoryStore } from '../src/store/memory.js';
import { createPartnerClient } from '../src/partner.js';
import { startMockPartner } from '../tools/mock-partner.js';

let mock, server, base;
const info = { application: 'Supply Exchange', version: 'test', owner: { name: 'Owner', studentId: '74026' }, partner: {}, storage: 'memory' };

describe('Supply Exchange API', () => {
  before(async () => {
    mock = await startMockPartner();
    const partner = createPartnerClient({ baseUrl: mock.url, name: 'Harun', studentId: '64613', timeoutMs: 400 });
    const app = createApp({ store: createMemoryStore(), partner, info });
    await new Promise((r) => { server = app.listen(0, r); });
    base = `http://127.0.0.1:${server.address().port}`;
  });
  after(() => { server.closeAllConnections?.(); server.close(); mock.server.closeAllConnections?.(); mock.server.close(); });

  const json = (path, opts = {}) => fetch(base + path, { ...opts, headers: { 'Content-Type': 'application/json', ...opts.headers }, body: opts.body && JSON.stringify(opts.body) });
  const good = { name: 'Test Lamp', description: 'A lamp', price: 12.5, currency: 'EUR', stock: 3, category: 'Home' };

  test('CRUD: create, read, update, delete', async () => {
    const created = await json('/api/products', { method: 'POST', body: good });
    assert.equal(created.status, 201);
    const p = await created.json();
    assert.equal(p.name, 'Test Lamp');
    assert.match(created.headers.get('location'), /\/api\/products\/\d+/);

    assert.equal((await (await json(`/api/products/${p.id}`)).json()).price, 12.5);

    const upd = await json(`/api/products/${p.id}`, { method: 'PUT', body: { ...good, price: 15 } });
    assert.equal((await upd.json()).price, 15);

    assert.equal((await json(`/api/products/${p.id}`, { method: 'DELETE' })).status, 204);
    assert.equal((await json(`/api/products/${p.id}`)).status, 404);
  });

  test('list returns an array and supports search', async () => {
    const all = await (await json('/api/products')).json();
    assert.ok(Array.isArray(all) && all.length >= 4);
    const found = await (await json('/api/products?q=keyboard')).json();
    assert.ok(found.length >= 1 && found.every((x) => /keyboard/i.test(x.name + x.description)));
  });

  test('validation errors are JSON with details', async () => {
    const res = await json('/api/products', { method: 'POST', body: { name: '', price: -1, stock: 1.5 } });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error.code, 'VALIDATION_FAILED');
    assert.ok(body.error.details.name && body.error.details.price && body.error.details.stock);
  });

  test('bad id and unknown endpoint give JSON errors', async () => {
    assert.equal((await json('/api/products/abc')).status, 400);
    assert.equal((await json('/api/products/9999')).status, 404);
    assert.equal((await json('/api/nope')).status, 404);
  });

  test('health and info', async () => {
    assert.equal((await (await json('/api/health')).json()).status, 'ok');
    assert.equal((await (await json('/api/info')).json()).owner.studentId, '74026');
  });

  test('external products come from the partner REST API', async () => {
    mock.state.down = false;
    const ext = await (await json('/api/external/products')).json();
    assert.equal(ext.status, 'online');
    assert.equal(ext.products.length, 2);
    assert.equal(ext.products[0].supplier, 'Harun');
  });

  test('partner down: served from cache as "stale", local CRUD still works', async () => {
    mock.state.down = false;
    await json('/api/external/products'); // prime the cache
    mock.state.down = true;
    const ext = await (await json('/api/external/products')).json();
    assert.equal(ext.status, 'stale');
    assert.equal(ext.products.length, 2);
    assert.ok(ext.error);
    assert.equal((await json('/api/products')).status, 200); // our own data is unaffected
    mock.state.down = false;
  });

  test('partner too slow: times out quickly', async () => {
    mock.state.delayMs = 1500;
    const t = Date.now();
    const ext = await (await json('/api/external/products')).json();
    assert.ok(Date.now() - t < 1200);
    assert.notEqual(ext.status, 'online');
    mock.state.delayMs = 0;
  });

  test('no cache and partner unreachable: "offline" with an empty list', async () => {
    const lone = createPartnerClient({ baseUrl: 'http://127.0.0.1:1', name: 'X', timeoutMs: 300 });
    const r = await lone.fetchProducts();
    assert.equal(r.status, 'offline');
    assert.deepEqual(r.products, []);
  });

  test('tolerant reader: accepts { products: [...] } and alternative field names', async () => {
    const alt = await startMockPartner(0, undefined);
    alt.server.close();
    const fake = async () => ({ ok: true, json: async () => ({ products: [{ productId: 7, title: 'Widget', unitPrice: '5.5', quantity: 2 }, { nope: true }] }) });
    const c = createPartnerClient({ baseUrl: 'http://x', name: 'Y', fetchImpl: fake });
    const r = await c.fetchProducts();
    assert.equal(r.products.length, 1);
    assert.deepEqual([r.products[0].name, r.products[0].price, r.products[0].stock], ['Widget', 5.5, 2]);
  });

});
