// A tiny stand-in for the partner's application. It serves the agreed contract so the
// integration can be demonstrated and tested without the real partner:  npm run mock-partner
import http from 'node:http';
import { fileURLToPath } from 'node:url';

export const PARTNER_PRODUCTS = [
  { id: 1, name: 'Harun Standing Desk', description: 'Electric height-adjustable desk.', price: 389, currency: 'EUR', stock: 6, category: 'Furniture', updatedAt: '2026-12-01T10:00:00Z' },
  { id: 2, name: 'Atlas Laptop Stand', description: 'Foldable aluminium stand.', price: 39.9, currency: 'EUR', stock: 55, category: 'Accessories', updatedAt: '2026-12-02T09:30:00Z' },
];

export function startMockPartner(port = 0, products = PARTNER_PRODUCTS) {
  const state = { down: false, delayMs: 0 };
  const server = http.createServer((req, res) => {
    const reply = () => {
      if (state.down) { res.writeHead(503, { 'Content-Type': 'application/json' }); return res.end('{"error":"down"}'); }
      if (req.url.startsWith('/api/products')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(products));
      }
      res.writeHead(404); res.end();
    };
    state.delayMs ? setTimeout(reply, state.delayMs) : reply();
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, state, port: server.address().port, url: `http://127.0.0.1:${server.address().port}` })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await startMockPartner(Number(process.env.PORT ?? 4000));
  console.log(`Mock partner running at ${url}/api/products`);
}
