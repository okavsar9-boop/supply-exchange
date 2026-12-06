# Supply Exchange

A small marketplace that shows **its own products** next to **a partner's products**, where the two applications talk to each other **only through REST APIs**.

| | |
|---|---|
| **Student ID** | **74026** (Ominakavsar Abduganieva) |
| **Partner's student ID** | **64613** (Harun Burkut) |
| **My deployed application** | _https://TODO-fill-in-after-deploy.onrender.com_ |
| **Partner's deployed application** | _https://TODO-partner-app_ |
| **Partner's GitHub repository** | _https://github.com/vistula-team-project-64613/TODO-partner-repo_ |

> Fill in the three links above when both applications are deployed (see [Deployment](#deployment)).

## What it does

- **Web interface** with two clearly labelled sections: *Our products* (green **OUR DB** badges) and *External supplier products* (pink **PARTNER API** badges, dashed cards).
- **CRUD** for our own products (create, read, update, delete, search) with server-side validation.
- **Own database:** PostgreSQL on Supabase (`database.sql`), accessed only by the server.
- **REST API** that exposes our products to the partner: `GET /api/products` is the agreed [contract](docs/API-CONTRACT.md).
- **Calls the partner's REST API from the backend** (`GET {partner}/api/products`). The browser never contacts the partner and nobody touches anybody's database.
- **Resilient by design:** 4-second timeout and three honest states - `online`, `stale` (partner down, showing the last good copy, clearly marked) and `offline`. Our own products keep working in every case (covered by automated tests).
- **Live connection panel** with the partner's status and response time, refreshed every 30 seconds.
- **API documentation** as OpenAPI/Swagger UI at `/docs/`.

## Architecture

![Architecture](docs/architecture.svg)

```
Browser ──► Node.js / Express (App A) ──► PostgreSQL (Supabase A)
                    │   ▲
   GET /api/products│   │GET /api/products
                    ▼   │
            Partner backend (App B) ──► Partner's database
```

The two databases are separate. The only thing the applications share is the JSON contract.

## REST API

Base URL: the deployed address. Errors are always JSON: `{ "error": { "status", "code", "message", "details" } }`.

| Method | Path | Purpose | Success |
|---|---|---|---|
| GET | `/api/products` | list (`?q=` search, `?category=`) | 200 |
| GET | `/api/products/{id}` | one product | 200 / 404 |
| POST | `/api/products` | create | 201 + `Location` |
| PUT | `/api/products/{id}` | update | 200 / 400 / 404 |
| DELETE | `/api/products/{id}` | delete | 204 / 404 |
| GET | `/api/external/products` | partner's products fetched by **our backend**, with status | 200 |
| GET | `/api/health` | health check | 200 / 503 |
| GET | `/api/info` | application + student info | 200 |

Full specification: [`docs/openapi.yaml`](docs/openapi.yaml), rendered at `/docs/`.

### Examples

```bash
curl -s https://YOUR-APP/api/products
```
```json
[
  {
    "id": 4, "name": "Orbit Mechanical Keyboard",
    "description": "Hot-swappable 75% keyboard with aluminium case.",
    "price": 129, "currency": "EUR", "stock": 24, "category": "Peripherals",
    "updatedAt": "2026-12-06T18:30:12.000Z", "supplier": "Ominakavsar Abduganieva"
  }
]
```

```bash
curl -s -X POST https://YOUR-APP/api/products -H 'Content-Type: application/json' \
  -d '{"name":"Test Lamp","price":12.5,"currency":"EUR","stock":3,"category":"Home"}'
# 201 Created  ->  {"id":5,"name":"Test Lamp","price":12.5, ... }
```

```bash
curl -s -X POST https://YOUR-APP/api/products -H 'Content-Type: application/json' -d '{"name":"","price":-1}'
# 400 Bad Request
{"error":{"status":400,"code":"VALIDATION_FAILED","message":"The product is not valid.",
 "details":{"name":"name is required","price":"price must be a number >= 0"}}}
```

```bash
curl -s https://YOUR-APP/api/external/products
```
```json
{
  "status": "online",
  "partner": { "name": "Harun Burkut", "studentId": "64613", "baseUrl": "https://PARTNER-APP" },
  "products": [ { "id": 1, "name": "Harun Standing Desk", "price": 389, "currency": "EUR", "stock": 6, "category": "Furniture", "supplier": "Harun Burkut" } ],
  "latencyMs": 17, "fetchedAt": "2026-12-06T18:32:34.120Z", "error": null
}
```
When the partner is down the same call answers `"status": "stale"` (with the last copy) or `"offline"` and an `"error"` text - never a server error.

## Run locally

Requires Node.js 18 or newer.

```bash
git clone https://github.com/okavsar9-boop/supply-exchange.git
cd supply-exchange
npm install
npm test                 # 10 automated tests
npm run mock-partner &   # optional: a stand-in partner on :4000 that follows the contract
PARTNER_API_URL=http://127.0.0.1:4000 PARTNER_NAME="Harun Burkut" PARTNER_STUDENT_ID=64613 npm start
# open http://localhost:3000
```

Without `SUPABASE_URL` and `SUPABASE_KEY` the app uses an in-memory store with sample data. For a real database see below.

### Configuration (environment variables)

| Variable | Meaning |
|---|---|
| `PARTNER_API_URL` | partner's public base URL, no trailing path |
| `PARTNER_NAME`, `PARTNER_STUDENT_ID` | shown in the UI |
| `SUPABASE_URL`, `SUPABASE_KEY` | project URL and publishable key; run `database.sql` once in the Supabase SQL editor |
| `PARTNER_TIMEOUT_MS` | default `4000` |
| `PORT` | default `3000` |

## Deployment

1. **Database:** create a Supabase project, run [`database.sql`](database.sql), copy *Project URL* and the *publishable* key.
2. **Application:** on [Render](https://render.com) choose *New → Blueprint*, select this repository (`render.yaml` is included) and enter `PARTNER_API_URL`, `SUPABASE_URL`, `SUPABASE_KEY` when asked. Secrets are never committed.
3. **Stay awake:** free hosting sleeps when idle. `.github/workflows/keepalive.yml` pings both applications every 10 minutes; set the repository variables `OUR_APP_URL` and `PARTNER_APP_URL`.
4. Put the live links into the table at the top of this README.

## Screenshots

Local data and partner data side by side (the partner in these captures is the contract-compliant stand-in from `npm run mock-partner`; replace with captures of the real deployments):

![Both data sources](doc/01-local-and-external-data.jpg)

| What | Image |
|---|---|
| Partner endpoint fetched by our backend | [doc/02-external-products-endpoint.jpg](doc/02-external-products-endpoint.jpg) |
| **Partner down:** last copy marked *stale*, local data still works | [doc/03-partner-down-stale.jpg](doc/03-partner-down-stale.jpg) |
| `GET /api/products` JSON | [doc/04-api-products-json.jpg](doc/04-api-products-json.jpg) |
| Swagger / OpenAPI documentation | [doc/05-swagger-docs.jpg](doc/05-swagger-docs.jpg) |

## Project structure

```
src/app.js         routes, validation, error handling
src/partner.js     partner REST client (timeout, cache, status, tolerant reader)
src/store/         memory store (dev/tests) and Supabase store (production)
src/validate.js    product validation
public/            web interface (plain JavaScript, no framework)
docs/              OpenAPI spec, API contract, architecture diagram
test/              automated tests (CRUD, validation, partner online/slow/down)
tools/             mock partner that follows the contract
```

## Security notes

- All user text is rendered with `textContent` (no HTML injection); all input is validated on the server.
- Secrets live in environment variables, never in the repository.
- The partner URL comes from configuration only, so the server never fetches an address a visitor supplied.
- The browser never calls the partner; only our backend does, with a hard timeout.
