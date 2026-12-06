// Client for the partner application's REST API.
//
// Design goals:
//  * Only REST over HTTP - never the partner's database.
//  * A hard timeout, so a slow partner can never block our own pages.
//  * Three honest states: "online", "stale" (partner down, showing the last good
//    copy we received) and "offline" (partner down, nothing cached yet).
//  * Tolerant reader: accepts a plain array or { products: [...] } and a few common
//    field spellings, so small differences in the partner's JSON do not break us.

const num = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);

export function normalizeProduct(raw, partnerName) {
  if (!raw || typeof raw !== 'object') return null;
  const name = raw.name ?? raw.title ?? raw.productName;
  if (typeof name !== 'string' || !name.trim()) return null;
  return {
    id: raw.id ?? raw.productId ?? null,
    name: name.trim(),
    description: String(raw.description ?? raw.details ?? ''),
    price: num(raw.price ?? raw.unitPrice),
    currency: String(raw.currency ?? 'EUR').toUpperCase(),
    stock: Math.max(0, Math.trunc(num(raw.stock ?? raw.quantity ?? raw.inStock))),
    category: String(raw.category ?? 'General'),
    updatedAt: raw.updatedAt ?? null,
    supplier: partnerName,
  };
}

export function createPartnerClient({ baseUrl, name = 'Partner', studentId = '', timeoutMs = 4000, fetchImpl = fetch } = {}) {
  const url = baseUrl ? baseUrl.replace(/\/$/, '') : '';
  let cache = null; // { products, fetchedAt }
  let lastError = null;

  async function fetchProducts() {
    const started = Date.now();
    if (!url) {
      return {
        status: 'offline', configured: false, partner: { name, studentId, baseUrl: '' },
        products: [], error: 'PARTNER_API_URL is not configured.', latencyMs: 0, fetchedAt: null,
      };
    }
    try {
      const res = await fetchImpl(`${url}/api/products`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`Partner answered HTTP ${res.status}`);
      const data = await res.json();
      const list = Array.isArray(data) ? data : Array.isArray(data?.products) ? data.products : null;
      if (!list) throw new Error('Partner response is not a list of products');
      const products = list.map((p) => normalizeProduct(p, name)).filter(Boolean);
      cache = { products, fetchedAt: new Date().toISOString() };
      lastError = null;
      return {
        status: 'online', configured: true, partner: { name, studentId, baseUrl: url },
        products, error: null, latencyMs: Date.now() - started, fetchedAt: cache.fetchedAt,
      };
    } catch (err) {
      const reason = err.name === 'TimeoutError' ? `No answer within ${timeoutMs / 1000}s` : err.message;
      lastError = reason;
      return {
        status: cache ? 'stale' : 'offline', configured: true, partner: { name, studentId, baseUrl: url },
        products: cache?.products ?? [], error: reason, latencyMs: Date.now() - started,
        fetchedAt: cache?.fetchedAt ?? null,
      };
    }
  }

  return { fetchProducts, get lastError() { return lastError; }, baseUrl: url, name, studentId };
}
