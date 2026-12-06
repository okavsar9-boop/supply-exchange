// A tiny stand-in for the partner's application. It serves the agreed contract so the
// integration can be demonstrated and tested without the real partner:  npm run mock-partner
import http from 'node:http';
import { fileURLToPath } from 'node:url';

export const PARTNER_CUSTOMERS = [
  { id: 1, firstName: 'Harun', lastName: 'Burkut' },
  { id: 2, firstName: 'John', lastName: 'Example' },
  { id: 3, firstName: 'Anna', lastName: 'Zielinska' },
];

export function startMockPartner(port = 0, customers = PARTNER_CUSTOMERS) {
  const state = { down: false, delayMs: 0 };
  const server = http.createServer((req, res) => {
    const reply = () => {
      if (state.down) { res.writeHead(503, { 'Content-Type': 'application/json' }); return res.end('{"error":"down"}'); }
      if (req.url.startsWith('/api/customers')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(customers));
      }
      res.writeHead(404); res.end();
    };
    state.delayMs ? setTimeout(reply, state.delayMs) : reply();
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, state, port: server.address().port, url: `http://127.0.0.1:${server.address().port}` })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await startMockPartner(Number(process.env.PORT ?? 4000));
  console.log(`Mock partner running at ${url}/api/customers`);
}
