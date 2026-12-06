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

// ---- product cards -----------------------------------------------------------
function card(p, { local }) {
  const li = el('article', `card ${local ? 'local' : 'remote'}`);
  li.style.setProperty('--h', hue(p.category));
  const top = el('div', 'card-top');
  top.append(el('span', 'cat', p.category), el('span', `src ${local ? 'local' : 'remote'}`, local ? 'OUR DB' : 'PARTNER API'));
  const stock = el('span', `stock ${p.stock === 0 ? 'out' : p.stock < 10 ? 'low' : ''}`,
    p.stock === 0 ? 'Out of stock' : `${p.stock} in stock`);
  li.append(top, el('h3', '', p.name), el('p', 'desc', p.description || 'No description.'),
    el('div', 'card-foot'));
  const foot = li.lastChild;
  foot.append(el('strong', 'price', money(p.price, p.currency)), stock);
  if (local) {
    const actions = el('div', 'actions');
    for (const [label, act, cls] of [['Edit', 'edit', 'btn-ghost'], ['Delete', 'delete', 'btn-danger']]) {
      const b = el('button', `btn ${cls} small-btn`, label);
      b.type = 'button'; b.dataset.id = p.id; b.dataset.act = act;
      b.setAttribute('aria-label', `${label} ${p.name}`);
      actions.append(b);
    }
    li.append(actions);
  }
  return li;
}

function renderOurs() {
  const q = state.query.toLowerCase();
  const list = state.ours.filter((p) => !q || `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(q));
  $('ours-grid').replaceChildren(...list.map((p) => card(p, { local: true })));
  $('ours-empty').hidden = list.length > 0;
  $('ours-pill').textContent = String(state.ours.length);
  $('our-count').textContent = `${state.ours.length} products`;
}

async function loadOurs() {
  state.ours = await api('GET', '/api/products');
  renderOurs();
}

// ---- external (partner) data --------------------------------------------------
const STATUS_TEXT = { online: 'Partner online', stale: 'Partner unreachable · showing last copy', offline: 'Partner unreachable' };

async function loadExternal() {
  $('ext-status').dataset.state = 'checking'; $('ext-status').textContent = 'checking…';
  $('wire').dataset.state = 'checking'; $('wire-label').textContent = 'Calling partner API…';
  let r;
  try {
    r = await api('GET', '/api/external/products');
  } catch (err) {
    r = { status: 'offline', products: [], error: err.message, partner: {}, latencyMs: 0 };
  }
  const name = r.partner?.name || 'Partner';
  $('partner-name').textContent = name;
  $('partner-id').textContent = r.partner?.studentId || '—';
  $('partner-dot').className = `dot ${r.status === 'online' ? 'ok' : r.status === 'stale' ? 'warn' : 'bad'}`;
  $('partner-meta').textContent = r.status === 'online' ? `${r.products.length} products · ${r.latencyMs} ms` : 'not responding';
  $('wire').dataset.state = r.status;
  $('wire-label').textContent = r.status === 'online' ? `REST · GET /api/products · ${r.latencyMs} ms` : 'REST link broken';
  $('ext-status').dataset.state = r.status;
  $('ext-status').textContent = STATUS_TEXT[r.status] ?? r.status;
  $('ext-tag').textContent = `External · ${name}`;
  $('ext-title').firstChild.textContent = `${name}'s products `;

  const notice = $('ext-notice');
  if (r.status === 'online') notice.hidden = true;
  else {
    notice.hidden = false;
    notice.textContent = r.status === 'stale'
      ? `The partner API did not answer (${r.error}). These are the products received on ${new Date(r.fetchedAt).toLocaleTimeString()}. Everything on our side keeps working.`
      : `The partner API is not reachable right now (${r.error}). Our own products below are unaffected. Try again in a moment.`;
  }
  $('ext-grid').replaceChildren(...r.products.map((p) => card(p, { local: false })));
  $('ext-grid').classList.toggle('stale', r.status === 'stale');
  $('ext-empty').hidden = r.products.length > 0 || r.status !== 'online';
  $('ext-pill').textContent = String(r.products.length);
}

// ---- create / edit / delete -----------------------------------------------------
function openDialog(p) {
  state.editing = p?.id ?? null;
  $('dlg-title').textContent = p ? 'Edit product' : 'New product';
  $('f-name').value = p?.name ?? ''; $('f-desc').value = p?.description ?? '';
  $('f-price').value = p?.price ?? ''; $('f-currency').value = p?.currency ?? 'EUR';
  $('f-stock').value = p?.stock ?? 0; $('f-cat').value = p?.category ?? 'General';
  $('form-error').hidden = true;
  $('dlg').showModal(); $('f-name').focus();
}

function bind() {
  $('new-btn').addEventListener('click', () => openDialog(null));
  $('cancel-btn').addEventListener('click', () => $('dlg').close());
  $('refresh-btn').addEventListener('click', loadExternal);
  $('search').addEventListener('input', (e) => { state.query = e.target.value.trim(); renderOurs(); });

  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = {
      name: $('f-name').value, description: $('f-desc').value, price: $('f-price').value,
      currency: $('f-currency').value, stock: $('f-stock').value, category: $('f-cat').value,
    };
    try {
      await api(state.editing ? 'PUT' : 'POST', state.editing ? `/api/products/${state.editing}` : '/api/products', body);
      $('dlg').close(); await loadOurs();
      toast(state.editing ? 'Product updated' : 'Product created');
    } catch (err) {
      const d = err.details ? Object.values(err.details).join(' · ') : err.message;
      $('form-error').textContent = d; $('form-error').hidden = false;
    }
  });

  $('ours-grid').addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const p = state.ours.find((x) => x.id === Number(b.dataset.id));
    if (b.dataset.act === 'edit') return openDialog(p);
    if (!confirm(`Delete "${p.name}"?`)) return;
    try { await api('DELETE', `/api/products/${p.id}`); await loadOurs(); toast('Product deleted'); }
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
