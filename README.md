# sound-rentals

Online rental platform for sound and audio equipment (PA, subs, mixers, amps, mics,
DJ and stage gear). Two static frontends, one serverless API, one Neon Postgres
database, plus a QR layer on every physical unit.

**Status: design + database complete; application code in progress.**
Delivered so far: repo layout, SQL migrations (schema, constraints, seed), API
contract. Frontend pages and API handlers are the next phase.

## Layout

```text
web/     React + Vite user storefront / account        (GitHub Pages)
admin/   React + Vite staff back office + scan console (GitHub Pages)
api/     Serverless API (Cloudflare Workers / Vercel)  (secrets live here)
db/      SQL migrations + seed
shared/  Zod schemas, types, constants
docs/    API contract and operational notes
```

Planned tree and responsibilities are in the original design; only `db/` and
`docs/` exist as files today, so empty `web/`, `admin/`, `api/`, `shared/`
folders are not committed (git doesn't track empty dirs).

## Database

Requires Postgres 15+ with `pgcrypto`, `btree_gist`, `citext` (the migrations
enable them).

```bash
# Neon: create a project, copy the POOLED connection string into .env
export DATABASE_URL='postgresql://...-pooler.../sound_rentals?sslmode=require'

psql "$DATABASE_URL" -f db/migrations/0001_init.sql
psql "$DATABASE_URL" -f db/migrations/0002_qr_audit.sql
psql "$DATABASE_URL" -f db/migrations/0003_booking_constraints.sql
psql "$DATABASE_URL" -f db/migrations/0004_views.sql
psql "$DATABASE_URL" -f db/seed/0001_seed.sql
```

Seed contents: 8 categories, 8 brands, 20 products, 48 units (2–3 per product)
with signed QR tokens, 1 admin + 2 staff users, 1 customer, 3 sample orders
(upcoming / out on rent / closed), payments, deposits, a maintenance block,
review and notification.

Local seed QR secret is the literal `dev-secret`. Set `QR_SEED_SECRET=dev-secret`
in the dev API config so these tokens verify; real units get tokens from the
admin QR endpoints.

## Environment

Copy `.env.example` to `.env` and fill it. Never commit `.env`.

| Variable | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | API only | Neon **pooled** connection string |
| `QR_HMAC_SECRET` | API only | HMAC key for unit QR tokens; rotation invalidates printed labels |
| `QR_SEED_SECRET` | API, dev only | `dev-secret` to verify seeded tokens |
| `AUTH_PROVIDER`, `CLERK_*` | API + frontends | Hosted auth (`VITE_*` keys are public) |
| `RAZORPAY_KEY_ID/SECRET`, `RAZORPAY_WEBHOOK_SECRET` | API only | Payments, test mode |
| `CORS_ORIGIN` | API only | Exact GitHub Pages origin, never `*` |
| `VITE_API_BASE_URL` | frontends (build time) | API base URL |

## Security invariants

- Postgres `EXCLUDE USING gist (unit_id WITH =, rental_period WITH &&)` makes
  overlapping bookings for one unit impossible, plus a partial unique index so a
  unit cannot be physically out on two orders.
- Prices are computed server-side only, stored as integer paise (INR).
- QR payloads are `nonce.HMAC-SHA256(unit_id.nonce, secret)` — opaque, signed,
  revocable, never a raw id or serial. Verification is server-side only.
- Roles come from `user_roles` on every request; a scanned label alone grants
  nothing without an authenticated staff session.
- Camera scanning needs HTTPS; GitHub Pages provides it. The scanner must fall
  back to manual code entry when there is no camera, permission is denied, or
  the browser is unsupported.

## Docs

- [`docs/api-routes.md`](docs/api-routes.md) — endpoints, roles, request/response.
