import { createApp } from './app.js';
import { createMemoryStore } from './store/memory.js';
import { createSupabaseStore } from './store/supabase.js';
import { createPartnerClient } from './partner.js';

const env = process.env;

const store = env.SUPABASE_URL && env.SUPABASE_KEY
  ? createSupabaseStore({ url: env.SUPABASE_URL, key: env.SUPABASE_KEY })
  : createMemoryStore();

const partner = createPartnerClient({
  baseUrl: env.PARTNER_API_URL ?? '',
  name: env.PARTNER_NAME ?? 'Partner',
  studentId: env.PARTNER_STUDENT_ID ?? '',
  timeoutMs: Number(env.PARTNER_TIMEOUT_MS ?? 4000),
});

const info = {
  application: 'Supply Exchange',
  version: '1.0.0',
  owner: { name: env.OWNER_NAME ?? 'Ominakavsar Abduganieva', studentId: env.OWNER_STUDENT_ID ?? '74026' },
  partner: { name: partner.name, studentId: partner.studentId, apiUrl: partner.baseUrl },
  storage: store.kind,
};

const port = Number(env.PORT ?? 3000);
createApp({ store, partner, info }).listen(port, () => {
  console.log(`Supply Exchange listening on :${port} (storage: ${store.kind}, partner: ${partner.baseUrl || 'not configured'})`);
  if (store.kind === 'memory') console.log('Using the in-memory store. Set SUPABASE_URL and SUPABASE_KEY for a persistent database.');
});
