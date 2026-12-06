// Supabase (PostgreSQL) store, accessed through its REST API (PostgREST).
// The data lives in the application's own database; nothing here touches the partner.

const COLUMNS = 'id,name,description,price,currency,stock,category,updated_at';

const toApi = (r) => ({
  id: r.id,
  name: r.name,
  description: r.description,
  price: Number(r.price),
  currency: r.currency,
  stock: r.stock,
  category: r.category,
  updatedAt: r.updated_at,
});

const toRow = (d) => {
  const row = { ...d };
  delete row.updatedAt;
  return row;
};

export function createSupabaseStore({ url, key }) {
  const base = `${url.replace(/\/$/, '')}/rest/v1/products`;
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  // Legacy anon/service keys are JWTs and also go in Authorization; "sb_..." keys do not.
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;

  async function call(method, query = '', body) {
    const res = await fetch(`${base}${query}`, {
      method,
      headers: { ...headers, ...(method !== 'GET' ? { Prefer: 'return=representation' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      throw new Error(`Database error ${res.status}: ${detail.message ?? res.statusText}`);
    }
    return res.status === 204 ? null : res.json();
  }

  return {
    kind: 'supabase',
    async list() {
      return (await call('GET', `?select=${COLUMNS}&order=id.desc`)).map(toApi);
    },
    async get(id) {
      const rows = await call('GET', `?select=${COLUMNS}&id=eq.${Number(id)}`);
      return rows[0] ? toApi(rows[0]) : null;
    },
    async create(data) {
      const [row] = await call('POST', `?select=${COLUMNS}`, toRow(data));
      return toApi(row);
    },
    async update(id, data) {
      const rows = await call('PATCH', `?id=eq.${Number(id)}&select=${COLUMNS}`, {
        ...toRow(data),
        updated_at: new Date().toISOString(),
      });
      return rows[0] ? toApi(rows[0]) : null;
    },
    async remove(id) {
      const rows = await call('DELETE', `?id=eq.${Number(id)}&select=id`);
      return rows.length > 0;
    },
    async ping() {
      await call('GET', '?select=id&limit=1');
      return true;
    },
  };
}
