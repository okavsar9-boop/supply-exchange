// Input validation for the product contract. Returns { value } or { errors }.

const CURRENCY = /^[A-Z]{3}$/;

export function validateProduct(body, { partial = false } = {}) {
  const errors = {};
  const out = {};
  const b = body && typeof body === 'object' ? body : {};

  const has = (k) => b[k] !== undefined;

  if (!partial || has('name')) {
    const name = typeof b.name === 'string' ? b.name.trim() : '';
    if (!name) errors.name = 'name is required';
    else if (name.length > 100) errors.name = 'name must be at most 100 characters';
    else out.name = name;
  }
  if (!partial || has('description')) {
    const d = b.description == null ? '' : b.description;
    if (typeof d !== 'string' || d.length > 500) errors.description = 'description must be text of at most 500 characters';
    else out.description = d.trim();
  }
  if (!partial || has('price')) {
    const p = Number(b.price);
    if (b.price === undefined || b.price === null || b.price === '' || !Number.isFinite(p) || p < 0) {
      errors.price = 'price must be a number >= 0';
    } else out.price = Math.round(p * 100) / 100;
  }
  if (!partial || has('currency')) {
    const c = b.currency === undefined ? 'EUR' : String(b.currency).toUpperCase();
    if (!CURRENCY.test(c)) errors.currency = 'currency must be a 3-letter ISO code, e.g. EUR';
    else out.currency = c;
  }
  if (!partial || has('stock')) {
    const s = b.stock === undefined ? 0 : Number(b.stock);
    if (!Number.isInteger(s) || s < 0) errors.stock = 'stock must be a whole number >= 0';
    else out.stock = s;
  }
  if (!partial || has('category')) {
    const c = b.category == null ? 'General' : b.category;
    if (typeof c !== 'string' || !c.trim() || c.length > 50) errors.category = 'category must be text of at most 50 characters';
    else out.category = c.trim();
  }

  return Object.keys(errors).length ? { errors } : { value: out };
}
