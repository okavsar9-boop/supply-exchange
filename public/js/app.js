const $ = (id) => document.getElementById(id);
const state = { ours: [], editing: null, query: '' };

// ---- helpers -----------------------------------------------------------------
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text; // textContent => no HTML injection
  return n;
}
let toastTimer;
function toast(msg, bad = false) {
  const t = $('toast');
  t.textContent = msg; t.classList.toggle('error', bad); t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 3800);
}
const money = (p, c) => { try { return new Intl.NumberFormat('en-IE', { style: 'currency', currency: c }).format(p); } catch { return `${p} ${c}`; } };
const hue = (s) => [...String(s)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 360, 7);

async function api(method, path, body) {
  const res = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  $('last-request').textContent = `${method} ${path}  →  ${res.status}`;
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error?.message ?? `Request failed (${res.status})`), { details: data.error?.details });
  return data;
}

// ---- tables ---------------------------------------------------------------------
function ourRow(c) {
  const tr = el('tr');
  tr.append(el('td', 'id', String(c.id)), el('td', '', c.firstName), el('td', '', c.lastName));
  const td = el('td', 'right');
  for (const [label, act, cls] of [['Edit', 'edit', 'btn-ghost'], ['Delete', 'delete', 'btn-danger']]) {
    const b = el('button', `btn ${cls} small-btn`, label);
    b.type = 'button'; b.dataset.id = c.id; b.dataset.act = act;
    b.setAttribute('aria-label', `${label} ${c.firstName} ${c.lastName}`);
    td.append(b);
  }
  tr.append(td);
  return tr;
}

function externalRow(c, partnerName) {
  const tr = el('tr');
  const src = el('td');
  src.append(el('span', 'src remote', `PARTNER API · ${partnerName}`));
  tr.append(el('td', 'id', c.id == null ? '–' : String(c.id)), el('td', '', c.firstName), el('td', '', c.lastName), src);
  return tr;
}

function renderOurs() {
  const q = state.query.toLowerCase();
  const list = state.ours.filter((c) => !q || `${c.firstName} ${c.lastName}`.toLowerCase().includes(q));
  $('ours-body').replaceChildren(...list.map(ourRow));
  $('ours-empty').hidden = list.length > 0;
  $('ours-pill').textContent = String(state.ours.length);
  $('our-count').textContent = `${state.ours.length} customers`;
}

async function loadOurs() {
  state.ours = await api('GET', '/api/customers');
  renderOurs();
}

// ---- external (partner) data --------------------------------------------------
const STATUS_TEXT = { online: 'Partner online', stale: 'Partner unreachable · showing last copy', offline: 'Partner unreachable' };

async function loadExternal() {
  $('ext-status').dataset.state = 'checking'; $('ext-status').textContent = 'checking…';
  $('wire').dataset.state = 'checking'; $('wire-label').textContent = 'Calling partner API…';
  let r;
  try {
    r = await api('GET', '/api/external/customers');
  } catch (err) {
    r = { status: 'offline', customers: [], error: err.message, partner: {}, latencyMs: 0 };
  }
  const name = r.partner?.name || 'Partner';
  $('partner-name').textContent = name;
  $('partner-id').textContent = r.partner?.studentId || '—';
  $('partner-dot').className = `dot ${r.status === 'online' ? 'ok' : r.status === 'stale' ? 'warn' : 'bad'}`;
  $('partner-meta').textContent = r.status === 'online' ? `${r.customers.length} customers · ${r.latencyMs} ms` : 'not responding';
  $('wire').dataset.state = r.status;
  $('wire-label').textContent = r.status === 'online' ? `REST · GET /api/customers · ${r.latencyMs} ms` : 'REST link broken';
  $('ext-status').dataset.state = r.status;
  $('ext-status').textContent = STATUS_TEXT[r.status] ?? r.status;
  $('ext-tag').textContent = `External · ${name}`;
  $('ext-title').firstChild.textContent = `${name}'s customers `;

  const notice = $('ext-notice');
  if (r.status === 'online') notice.hidden = true;
  else {
    notice.hidden = false;
    notice.textContent = r.status === 'stale'
      ? `The partner API did not answer (${r.error}). These are the customers received on ${new Date(r.fetchedAt).toLocaleTimeString()}. Everything on our side keeps working.`
      : `The partner API is not reachable right now (${r.error}). Our own customers above are unaffected. Try again in a moment.`;
  }
  $('ext-body').replaceChildren(...r.customers.map((c) => externalRow(c, name)));
  $('ext-wrap').classList.toggle('stale', r.status === 'stale');
  $('ext-wrap').hidden = r.customers.length === 0;
  $('ext-empty').hidden = r.customers.length > 0 || r.status !== 'online';
  $('ext-pill').textContent = String(r.customers.length);
}

// ---- create / edit / delete -----------------------------------------------------
function openDialog(c) {
  state.editing = c?.id ?? null;
  $('dlg-title').textContent = c ? 'Edit customer' : 'New customer';
  $('f-first').value = c?.firstName ?? ''; $('f-last').value = c?.lastName ?? '';
  $('form-error').hidden = true;
  $('dlg').showModal(); $('f-first').focus();
}

function bind() {
  $('new-btn').addEventListener('click', () => openDialog(null));
  $('cancel-btn').addEventListener('click', () => $('dlg').close());
  $('refresh-btn').addEventListener('click', loadExternal);
  $('search').addEventListener('input', (e) => { state.query = e.target.value.trim(); renderOurs(); });

  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const editing = state.editing;
    try {
      await api(editing ? 'PUT' : 'POST', editing ? `/api/customers/${editing}` : '/api/customers',
        { firstName: $('f-first').value, lastName: $('f-last').value });
      $('dlg').close(); await loadOurs();
      toast(editing ? 'Customer updated' : 'Customer created');
    } catch (err) {
      $('form-error').textContent = err.details ? Object.values(err.details).join(' · ') : err.message;
      $('form-error').hidden = false;
    }
  });

  $('ours-body').addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const c = state.ours.find((x) => x.id === Number(b.dataset.id));
    if (b.dataset.act === 'edit') return openDialog(c);
    if (!confirm(`Delete ${c.firstName} ${c.lastName}?`)) return;
    try { await api('DELETE', `/api/customers/${c.id}`); await loadOurs(); toast('Customer deleted'); }
    catch (err) { toast(err.message, true); }
  });
}

async function init() {
  bind();
  try { const info = await api('GET', '/api/info'); $('owner-id').textContent = info.owner.studentId; $('partner-id').textContent = info.partner.studentId || '—'; $('partner-name').textContent = info.partner.name; } catch { /* non-critical */ }
  await Promise.allSettled([loadOurs().catch((e) => toast(e.message, true)), loadExternal()]);
  setInterval(loadExternal, 30000); // keep the external section fresh
}
init();
