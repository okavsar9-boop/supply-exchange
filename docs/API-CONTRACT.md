# API contract between the two applications

Agreed between **Ominakavsar Abduganieva (74026)** and **Harun Burkut (64613)**.
Both applications expose the same read endpoint, so each one can fetch and display the other's customer records.

## What each application provides

```
GET {BASE_URL}/api/customers
Accept: application/json
```

**200 OK**, body is a JSON **array** of customers:

```json
[
  { "id": 1, "firstName": "Harun", "lastName": "Burkut" },
  { "id": 2, "firstName": "John",  "lastName": "Example" }
]
```

| Field | Type | Required |
|---|---|---|
| `id` | integer | yes (unique inside the owner's data) |
| `firstName` | string | yes |
| `lastName` | string | yes |

Extra fields are allowed and ignored by the reader.

## Rules

1. **Public, read-only for the other side.** No login; the partner only calls `GET`.
2. **JSON only**, UTF-8.
3. **Errors** are JSON with a suitable status (`400`, `404`, `5xx`).
4. **Calls come from each backend**, never from the browser, so CORS is not required.
5. **No direct database access.** Each side owns its own database.
6. **Timeout:** our backend waits at most 4 seconds, then shows the last good copy marked as *stale*; if there is none it shows an empty table with a clear message. Local CRUD is never affected.

## Public URLs

| | Application A (Ominakavsar, 74026) | Application B (Harun, 64613) |
|---|---|---|
| Base URL | `https://supply-exchange.onrender.com` | `https://customer-exchange-64613.onrender.com` |
| Contract endpoint | `/api/customers` | `/api/customers` |
| GitHub | https://github.com/okavsar9-boop/supply-exchange | https://github.com/vistula-team-project-64613/cross-app-rest-integration |
