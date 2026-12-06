// In-memory store: used for local development and tests (no database needed).
// Production uses the Supabase store, which has the same interface.

const SEED = [
  { name: 'Orbit Mechanical Keyboard', description: 'Hot-swappable 75% keyboard with aluminium case.', price: 129.0, currency: 'EUR', stock: 24, category: 'Peripherals' },
  { name: 'Nebula 27" Monitor', description: '4K IPS display, 144 Hz, USB-C power delivery.', price: 449.9, currency: 'EUR', stock: 9, category: 'Displays' },
  { name: 'Comet Wireless Mouse', description: 'Ergonomic mouse, 70-day battery.', price: 59.5, currency: 'EUR', stock: 41, category: 'Peripherals' },
  { name: 'Pulsar USB-C Hub', description: '8-in-1 hub: HDMI, SD, Ethernet, 100 W pass-through.', price: 74.0, currency: 'EUR', stock: 0, category: 'Accessories' },
];

export function createMemoryStore({ seed = true } = {}) {
  const rows = new Map();
  let nextId = 1;
  const now = () => new Date().toISOString();

  const store = {
    kind: 'memory',
    async list() {
      return [...rows.values()].sort((a, b) => b.id - a.id);
    },
    async get(id) {
      return rows.get(id) ?? null;
    },
    async create(data) {
      const row = { id: nextId++, ...data, updatedAt: now() };
      rows.set(row.id, row);
      return row;
    },
    async update(id, data) {
      const cur = rows.get(id);
      if (!cur) return null;
      const row = { ...cur, ...data, id, updatedAt: now() };
      rows.set(id, row);
      return row;
    },
    async remove(id) {
      return rows.delete(id);
    },
    async ping() {
      return true;
    },
  };

  if (seed) for (const s of SEED) store.create(s);
  return store;
}
