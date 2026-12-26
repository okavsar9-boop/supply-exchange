# Supply Exchange

Two independent applications that show **their own customer records** next to **the partner's customer records**, and the two applications talk to each other **only through REST APIs**.

| | |
|---|---|
| **Student ID** | **74026** (Ominakavsar Abduganieva) |
| **Partner's student ID** | **64613** (Harun Burkut) |
| **My deployed application** | https://supply-exchange.onrender.com |
| **Partner's deployed application** | https://customer-exchange-64613.onrender.com |
| **Partner's GitHub repository** | https://github.com/vistula-team-project-64613/cross-app-rest-integration |

## What it does

- **Web interface** with two clearly separated tables: *Our customers* (green rows, **OUR DB**) and *External customers* from the partner (pink rows, **PARTNER API** badge).
- **CRUD** for our own customers (create, read, update, delete, search) with server-side validation.
- **Own database:** PostgreSQL on Supabase (`database.sql`), accessed only by the server.
- **REST API** that exposes our customers to the partner: `GET /api/customers` is the agreed [contract](docs/API-CONTRACT.md) (`id`, `firstName`, `lastName`).
- **Calls the partner's REST API from the backend** (`GET {partner}/api/customers`). The browser never contacts the partner and nobody touches anybody's database.
- **Resilient by design:** 4-second timeout and three honest states - `online`, `stale` (partner down, showing the last good copy, clearly marked) and `offline`. Our own customers keep working in every case (covered by automated tests).
- **Live connection panel** with the partner's status and response time, refreshed every 30 seconds.
- **API documentation** as OpenAPI/Swagger UI at `/docs/`.

## Architecture

![Architecture](docs/architecture.svg)

```
Browser ──► Node.js / Express (App A) ──► PostgreSQL (Supabase A)
                    │   ▲
   GET /api/customers│   │GET /api/customers
                    ▼   │
            Partner backend (App B) ──► Partner's database
```

The two databases are separate. The only thing the applications share is the JSON contract.

## REST API

Base URL: the deployed address. Errors are always JSON: `{ "error": { "status", "code", "message", "details" } }`.

| Method | Path | Purpose | Success |
|---|---|---|---|
| GET | `/api/customers` | list (`?name=` filter) | 200 |
| GET | `/api/customers/{id}` | one customer | 200 / 404 |
| POST | `/api/customers` | create | 201 + `Location` |
| PUT | `/api/customers/{id}` | update | 200 / 400 / 404 |
| DELETE | `/api/customers/{id}` | delete | 204 / 404 |
| GET | `/api/external/customers` | partner's customers fetched by **our backend**, with status | 200 |
| GET | `/api/health` | health check | 200 / 503 |
| GET | `/api/info` | application + student info | 200 |

Full specification: [`docs/openapi.yaml`](docs/openapi.yaml), rendered at `/docs/`.

### Examples

```bash
curl -s https://YOUR-APP/api/customers
```
```json
[
  { "id": 4, "firstName": "Timur", "lastName": "Rakhimov" },
  { "id": 3, "firstName": "Maria", "lastName": "Nowak" }
]
```

```bash
curl -s -X POST https://YOUR-APP/api/customers -H 'Content-Type: application/json' \
  -d '{"firstName":"Test","lastName":"Person"}'
# 201 Created, Location: /api/customers/5
{ "id": 5, "firstName": "Test", "lastName": "Person" }
```

```bash
curl -s -X POST https://YOUR-APP/api/customers -H 'Content-Type: application/json' -d '{"firstName":"","lastName":"X"}'
# 400 Bad Request
{"error":{"status":400,"code":"VALIDATION_FAILED","message":"The customer is not valid.",
 "details":{"firstName":"first name is required"}}}
```

```bash
curl -s https://YOUR-APP/api/external/customers
```
```json
{
  "status": "online",
  "partner": { "name": "Harun Burkut", "studentId": "64613", "baseUrl": "https://PARTNER-APP" },
  "customers": [ { "id": 1, "firstName": "Harun", "lastName": "Burkut" } ],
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

Both applications deployed and exchanging real data.

**Our application:** our customers and the partner's customers, clearly separated.

![Our application with both data sources](doc/Screenshot%202026-12-26%20at%2015.32.14.png)

**Partner's application:** showing our customers, fetched from our REST API.

![Partner application showing our customers](doc/Screenshot%202026-12-26%20at%2015.33.03.png)

| What | Image |
|---|---|
| Partner data fetched by our backend | [View screenshot](doc/Screenshot%202026-12-26%20at%2015.32.28.png) |
| `GET /api/customers` JSON | [View screenshot](doc/Screenshot%202026-12-26%20at%2015.32.39.png) |
| Swagger / OpenAPI documentation | [View screenshot](doc/Screenshot%202026-12-26%20at%2015.32.49.png) |
| **Partner down:** last copy marked *stale* (captured locally with `npm run mock-partner`) | [doc/03-partner-down-stale.jpg](doc/03-partner-down-stale.jpg) |

## Project structure

```
src/app.js         routes, validation, error handling
src/partner.js     partner REST client (timeout, cache, status, tolerant reader)
src/store/         memory store (dev/tests) and Supabase store (production)
src/validate.js    customer validation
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
