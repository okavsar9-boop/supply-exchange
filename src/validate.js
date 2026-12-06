// Input validation for the customer contract. Returns { value } or { errors }.

export function validateCustomer(body) {
  const errors = {};
  const out = {};
  const b = body && typeof body === 'object' ? body : {};

  for (const [key, label] of [['firstName', 'first name'], ['lastName', 'last name']]) {
    const v = typeof b[key] === 'string' ? b[key].trim() : '';
    if (!v) errors[key] = `${label} is required`;
    else if (v.length > 80) errors[key] = `${label} must be at most 80 characters`;
    else out[key] = v;
  }
  return Object.keys(errors).length ? { errors } : { value: out };
}
