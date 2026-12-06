// In-memory store: used for local development and tests (no database needed).
// Production uses the Supabase store, which has the same interface.

const SEED = [
  { firstName: 'Aziza', lastName: 'Karimova' },
  { firstName: 'Jan', lastName: 'Kowalski' },
  { firstName: 'Maria', lastName: 'Nowak' },
  { firstName: 'Timur', lastName: 'Rakhimov' },
];

export function createMemoryStore({ seed = true } = {}) {
  const rows = new Map();
  let nextId = 1;

  const store = {
    kind: 'memory',
    async list() {
      return [...rows.values()].sort((a, b) => b.id - a.id);
    },
    async get(id) {
      return rows.get(id) ?? null;
    },
    async create(data) {
      const row = { id: nextId++, ...data };
      rows.set(row.id, row);
      return row;
    },
    async update(id, data) {
      if (!rows.has(id)) return null;
      const row = { ...rows.get(id), ...data, id };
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
