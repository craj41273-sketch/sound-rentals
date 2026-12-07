# sound-rentals

Online rental platform for sound and audio equipment (PA, subs, mixers, amps, mics,
DJ and stage gear). Static React storefront on GitHub Pages, serverless API on
Neon Functions, Neon Postgres for data, QR labels on every physical unit.

## Live

| Piece | URL |
|---|---|
| Storefront | https://craj41273-sketch.github.io/sound-rentals/ |
| API | https://br-spring-water-bi43crwp-api.compute.c-5.ap-southeast-1.aws.neon.tech/v1/health |
| Database | Neon project `sound-rentals`, branch `main`, `aws-ap-southeast-1` |

What works today: catalogue with search, category/brand/power/price filters, date
availability checked per unit, product pages, cart with live server-side pricing
(weekend surge, multi-day discount, coupons, delivery fee, refundable deposit).
Pricing is computed only in the API — the browser never sends a price.

Not wired yet: hosted auth (Clerk / Neon Auth), checkout and Razorpay, customer
account, admin panel and scan console. The cart's checkout button is intentionally
disabled in this preview; nothing is charged.

## Layout

```text
web/     React + Vite + Tailwind storefront (GitHub Pages)
api/     Hono API deployed as a Neon Function
db/      SQL migrations, seed, apply script
docs/    API contract
neon.ts  Neon Functions declaration
```

## Database

Migrations enable `pgcrypto`, `btree_gist`, `citext`.

```bash
neon link --project-id <project-id> -y   # writes .neon + .env.local
npm install
npm run db:apply                          # migrations only
npm run db:seed                           # migrations + seed (fresh DB)
node --env-file=.env.local db/apply.mjs --seed-only   # seed an existing schema
```

Seed: 8 categories, 8 brands, 20 products, 48 units with HMAC QR tokens, 1 admin
+ 2 staff users, 1 customer, 3 orders (upcoming / out / closed), payments,
deposits, a maintenance block, review and notification.

Dev QR tokens are signed with the literal `dev-secret`; production tokens are
issued by the QR endpoints, never by the seed.

## API

Hono app in `api/src/index.ts`, deployed with `neon deploy --env .env.local`.
`DATABASE_URL` is injected by Neon; nothing is hardcoded or committed.

Public routes: `/v1/health`, `/v1/categories`, `/v1/brands`, `/v1/catalog`,
`/v1/products/:slug`, `/v1/products/:slug/availability`, `POST /v1/quote`.
CORS is allowlisted to the Pages origin and localhost.

Full contract, including the auth, checkout, admin and scan routes still to be
built: [`docs/api-routes.md`](docs/api-routes.md).

## Frontend deploy

`.github/workflows/deploy-web.yml` builds `web/` and publishes it with GitHub
Pages Actions. Pages must be set to **Source: GitHub Actions** (already the case
for this repo). Hash routing (`/#/catalog`) keeps deep links working on Pages
without server rewrites.

Local:

```bash
cd web
npm install
npm run dev        # http://localhost:5173/sound-rentals/
```

`VITE_API_BASE_URL` overrides the API base; it is a public build-time value.

## Environment

Copy `.env.example` to `.env.local` (gitignored). Neon-managed values come from
`neon env pull`.

| Variable | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | API | Neon pooled connection string (injected by Neon) |
| `QR_HMAC_SECRET` | API | Signs unit QR tokens; rotating invalidates printed labels |
| `AUTH_*` | API + web | Hosted auth keys (not configured yet) |
| `RAZORPAY_*` | API only | Payments (not configured yet) |
| `CORS_ORIGIN` | API | Exact Pages origin |

## Security invariants

- `EXCLUDE USING gist (unit_id, rental_period)` blocks overlapping bookings per
  unit; a partial unique index blocks a unit being out on two orders.
- Money is integer paise, calculated server-side.
- QR payloads are `nonce.HMAC-SHA256(unit_id.nonce, secret)`, revocable and
  never a raw id or serial.
- Roles are read from `user_roles` on every request; a scan alone grants nothing.
- Camera scanning needs HTTPS (Pages provides it) and must fall back to manual
  code entry.
