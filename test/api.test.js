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
  const good = { firstName: 'Test', lastName: 'Person' };

  test('CRUD: create, read, update, delete', async () => {
    const created = await json('/api/customers', { method: 'POST', body: good });
    assert.equal(created.status, 201);
    const c = await created.json();
    assert.deepEqual([c.firstName, c.lastName], ['Test', 'Person']);
    assert.match(created.headers.get('location'), /\/api\/customers\/\d+/);

    assert.equal((await (await json(`/api/customers/${c.id}`)).json()).lastName, 'Person');

    const upd = await json(`/api/customers/${c.id}`, { method: 'PUT', body: { firstName: 'Tess', lastName: 'Person' } });
    assert.equal((await upd.json()).firstName, 'Tess');

    assert.equal((await json(`/api/customers/${c.id}`, { method: 'DELETE' })).status, 204);
    assert.equal((await json(`/api/customers/${c.id}`)).status, 404);
  });

  test('contract: list is a plain array of { id, firstName, lastName } with name filter', async () => {
    const all = await (await json('/api/customers')).json();
    assert.ok(Array.isArray(all) && all.length >= 4);
    assert.deepEqual(Object.keys(all[0]).sort(), ['firstName', 'id', 'lastName']);
    const found = await (await json('/api/customers?name=kowal')).json();
    assert.ok(found.length >= 1 && found.every((x) => /kowal/i.test(x.firstName + x.lastName)));
  });

  test('validation errors are JSON with details', async () => {
    const res = await json('/api/customers', { method: 'POST', body: { firstName: '', lastName: '  ' } });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error.code, 'VALIDATION_FAILED');
    assert.ok(body.error.details.firstName && body.error.details.lastName);
  });

  test('bad id, unknown id, unknown endpoint and bad JSON give JSON errors', async () => {
    assert.equal((await json('/api/customers/abc')).status, 400);
    assert.equal((await json('/api/customers/9999')).status, 404);
    assert.equal((await json('/api/nope')).status, 404);
    const bad = await fetch(base + '/api/customers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
    assert.equal(bad.status, 400);
    assert.equal((await bad.json()).error.code, 'INVALID_JSON');
  });

  test('health and info', async () => {
    assert.equal((await (await json('/api/health')).json()).status, 'ok');
    assert.equal((await (await json('/api/info')).json()).owner.studentId, '74026');
  });

  test('external customers come from the partner REST API', async () => {
    mock.state.down = false;
    const ext = await (await json('/api/external/customers')).json();
    assert.equal(ext.status, 'online');
    assert.equal(ext.customers.length, 3);
    assert.deepEqual(ext.customers[0], { id: 1, firstName: 'Harun', lastName: 'Burkut' });
  });

  test('partner down: served from cache as "stale", local CRUD still works', async () => {
    mock.state.down = false;
    await json('/api/external/customers'); // prime the cache
    mock.state.down = true;
    const ext = await (await json('/api/external/customers')).json();
    assert.equal(ext.status, 'stale');
    assert.equal(ext.customers.length, 3);
    assert.ok(ext.error);
    assert.equal((await json('/api/customers')).status, 200); // our own data is unaffected
    mock.state.down = false;
  });

  test('partner too slow: times out quickly', async () => {
    mock.state.delayMs = 1500;
    const t = Date.now();
    const ext = await (await json('/api/external/customers')).json();
    assert.ok(Date.now() - t < 1200);
    assert.notEqual(ext.status, 'online');
    mock.state.delayMs = 0;
  });

  test('no cache and partner unreachable: "offline" with an empty list', async () => {
    const lone = createPartnerClient({ baseUrl: 'http://127.0.0.1:1', name: 'X', timeoutMs: 300 });
    const r = await lone.fetchCustomers();
    assert.equal(r.status, 'offline');
    assert.deepEqual(r.customers, []);
  });

  test('tolerant reader: { customers: [...] }, snake_case and single "name" field', async () => {
    const fake = async () => ({ ok: true, json: async () => ({ customers: [{ id: 7, first_name: 'Ada', last_name: 'Lovelace' }, { id: 8, name: 'Grace Brewster Hopper' }, { nope: true }] }) });
    const r = await createPartnerClient({ baseUrl: 'http://x', name: 'Y', fetchImpl: fake }).fetchCustomers();
    assert.deepEqual(r.customers, [{ id: 7, firstName: 'Ada', lastName: 'Lovelace' }, { id: 8, firstName: 'Grace', lastName: 'Brewster Hopper' }]);
  });
});
