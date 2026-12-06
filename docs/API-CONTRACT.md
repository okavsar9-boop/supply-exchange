# API contract between the two applications

Agreed between **Ominakavsar Abduganieva (74026)** and **Harun Burkut (64613)**.
Both applications expose the same read endpoint, so each one can show the other's products.

## What each application must provide

```
GET {BASE_URL}/api/products
Accept: application/json
```

**200 OK**, body is a JSON **array** of products:

```json
[
  {
    "id": 1,
    "name": "Harun Standing Desk",
    "description": "Electric height-adjustable desk.",
    "price": 389.0,
    "currency": "EUR",
    "stock": 6,
    "category": "Furniture",
    "updatedAt": "2026-12-01T10:00:00Z"
  }
]
```

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | integer | yes | unique inside the owner's catalogue |
| `name` | string (1-100) | yes | |
| `description` | string (0-500) | no | empty string if none |
| `price` | number >= 0 | yes | two decimals |
| `currency` | string, ISO 4217 | no | default `EUR` |
| `stock` | integer >= 0 | no | default `0` |
| `category` | string | no | default `General` |
| `updatedAt` | ISO 8601 date-time | no | |

Optional but recommended: `GET {BASE_URL}/api/products/{id}` (one product, `404` if unknown) and `GET {BASE_URL}/api/health` (`200`).

## Rules

1. **Public and read-only for the other side.** No login is needed; the partner only reads.
2. **JSON only**, UTF-8, `Content-Type: application/json`.
3. **Errors** are JSON: `{ "error": { "status": 404, "code": "NOT_FOUND", "message": "..." } }`.
4. **Calls come from the backend**, never from the browser, so CORS is not required (but harmless).
5. **No direct database access.** Each side owns its own database.
6. **Timeouts:** our backend waits at most 4 seconds, then shows the last good copy marked as stale.
7. **Not part of the contract:** extra fields are allowed and ignored.

## Public URLs

| | Application A (Ominakavsar, 74026) | Application B (Harun, 64613) |
|---|---|---|
| Base URL | `https://<our-app>.onrender.com` | `https://<partner-app>` |
| Contract endpoint | `/api/products` | `/api/products` |

Fill the real addresses in once both apps are deployed, and put them into each README.
