// Client for the partner application's REST API.
//
// Design goals:
//  * Only REST over HTTP - never the partner's database.
//  * A hard timeout, so a slow partner can never block our own pages.
//  * Three honest states: "online", "stale" (partner down, showing the last good
//    copy we received) and "offline" (partner down, nothing cached yet).
//  * Tolerant reader: accepts a plain array or { customers: [...] } and a few common
//    field spellings, so small differences in the partner's JSON do not break us.

export function normalizeCustomer(raw) {
  if (!raw || typeof raw !== 'object') return null;
  let first = raw.firstName ?? raw.first_name;
  let last = raw.lastName ?? raw.last_name;
  if (first === undefined && last === undefined && typeof raw.name === 'string') {
    const parts = raw.name.trim().split(/\s+/);
    first = parts.shift();
    last = parts.join(' ');
  }
  first = typeof first === 'string' ? first.trim() : '';
  last = typeof last === 'string' ? last.trim() : '';
  if (!first && !last) return null;
  return { id: raw.id ?? null, firstName: first, lastName: last };
}

export function createPartnerClient({ baseUrl, name = 'Partner', studentId = '', timeoutMs = 4000, fetchImpl = fetch } = {}) {
  const url = baseUrl ? baseUrl.replace(/\/$/, '') : '';
  let cache = null; // { customers, fetchedAt }
  let lastError = null;
  const partner = { name, studentId, baseUrl: url };

  async function fetchCustomers() {
    const started = Date.now();
    if (!url) {
      return { status: 'offline', configured: false, partner, customers: [], error: 'PARTNER_API_URL is not configured.', latencyMs: 0, fetchedAt: null };
    }
    try {
      const res = await fetchImpl(`${url}/api/customers`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`Partner answered HTTP ${res.status}`);
      const data = await res.json();
      const list = Array.isArray(data) ? data : Array.isArray(data?.customers) ? data.customers : null;
      if (!list) throw new Error('Partner response is not a list of customers');
      const customers = list.map(normalizeCustomer).filter(Boolean);
      cache = { customers, fetchedAt: new Date().toISOString() };
      lastError = null;
      return { status: 'online', configured: true, partner, customers, error: null, latencyMs: Date.now() - started, fetchedAt: cache.fetchedAt };
    } catch (err) {
      const reason = err.name === 'TimeoutError' ? `No answer within ${timeoutMs / 1000}s` : err.message;
      lastError = reason;
      return {
        status: cache ? 'stale' : 'offline', configured: true, partner,
        customers: cache?.customers ?? [], error: reason, latencyMs: Date.now() - started, fetchedAt: cache?.fetchedAt ?? null,
      };
    }
  }

  return { fetchCustomers, get lastError() { return lastError; }, baseUrl: url, name, studentId };
}
