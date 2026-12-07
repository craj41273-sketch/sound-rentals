# API contract

Base URL: `https://api.<domain>/v1`. JSON in, JSON out.
`Authorization: Bearer <hosted-auth JWT>` on every non-public route.

Conventions:

- Money is integer **paise** (INR). Dates are `YYYY-MM-DD` business days (IST).
- Errors: `{ "error": { "code", "message", "details"? }, "request_id": "..." }`
  with codes `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION`, `NOT_FOUND`,
  `CONFLICT` (double-book / bad state), `RATE_LIMITED`, `PAYMENT_FAILED`,
  `QR_INVALID`, `QR_REVOKED`.
- Lists: `?page=1&limit=20` → `{ items, page, limit, total }`.
- Mutations accept `Idempotency-Key` (checkout, dispatch, return, refund).
- Roles are read from `user_roles` server-side per request. `admin` ⊃ `staff`.
- CORS allowlist: exact GitHub Pages origin(s). Rate limits: auth 10/min/IP,
  checkout 5/min/user, `/scan/resolve` 30/min/user, `/admin/scan/*` 120/min.

## Auth & public

| Method & path | Role | Request → Response |
|---|---|---|
| `POST /auth/bootstrap` | public | `{full_name?, phone?}` → `{user, roles[]}`; upserts by `(auth_provider, auth_subject)` |
| `GET /me` | customer | → `{user, roles[]}` |
| `GET /health` | public | → `{ok, db}` |
| `GET /categories` / `GET /brands` | public | → `{items}` |
| `GET /catalog` | public | `?search&category&brand&min_power&max_power&min_price&max_price&city&start&end&sort=price_asc\|price_desc\|popular&page&limit` → `{items[product+available_units], total}` |
| `GET /products/:slug` | public | → `{product, images[], whats_in_box[], reviews_summary, unit_count}` |
| `GET /products/:slug/availability` | public | `?start&end` → `{days, available_unit_ids[], unavailable_unit_ids[]}` |
| `POST /serviceability` | public | `{pincode, city}` → `{serviceable, delivery_fee_paise, slots[]}` |

## Quote, cart, checkout

| Method & path | Role | Request → Response |
|---|---|---|
| `POST /quote` | public | `{items[{product_id}], start, end, fulfilment, address_id?, coupon_code?}` → server breakdown `{days, lines[], subtotal_paise, weekend_surge_paise, multiday_discount_paise, coupon_discount_paise, delivery_fee_paise, deposit_paise, total_paise, available}` |
| `POST /coupons/validate` | customer | `{code, subtotal_paise, days}` → `{valid, discount_paise, reason?}` |
| `POST /checkout` | customer | `{items, start, end, fulfilment, address_id?, pickup_slot?, coupon_code?, accept_terms:true}` → booking tx → `{order, razorpay{order_id, amount_paise, key_id}}` or `409 CONFLICT` |
| `POST /checkout/:orderId/verify` | customer | `{razorpay_order_id, razorpay_payment_id, signature}` → `{order}` |
| `POST /payments/razorpay/webhook` | public, signed | raw body → `200` ack (capture/refund source of truth) |

## Customer account

| Method & path | Role | Request → Response |
|---|---|---|
| `GET /account/orders` | customer (own) | `?status=upcoming\|active\|completed\|cancelled` → `{items}` |
| `GET /account/orders/:id` | customer (own) | → `{order, items[], payments[], deposits, qr_svg_url, timeline[]}` |
| `POST /account/orders/:id/cancel` | customer (own) | `{reason}` → `{order, refund{amount_paise, policy}}`; free ≥48h, 50% <48h, 0 after dispatch |
| `POST /account/orders/:id/extend` | customer (own) | `{extra_days}` → re-checks availability via booking tx → `{order, charge{amount_paise, razorpay_order_id}}` or `409` |
| `GET /account/orders/:id/invoice` | customer (own) | → `application/pdf` |
| `GET /account/orders/:id/qr` | customer (own) | → `image/svg+xml` signed order-pickup QR |
| `GET/POST/PATCH/DELETE /account/addresses(/:id)` | customer (own) | address body → `{address}` |
| `PATCH /account/profile` | customer | `{full_name?, phone?}` → `{user}` |
| `GET /account/payments` | customer (own) | → `{items[]}` |
| `GET /account/notifications` / `POST /account/notifications/:id/read` | customer (own) | → `{items}` / `{ok}` |
| `POST /account/support/tickets` | customer | `{order_id?, subject, body, photo_urls?}` → `{ticket}` |
| `GET /account/support/tickets(/:id)` / `POST .../:id/messages` | customer (own) | → `{ticket, messages[]}` / `{message}` |
| `POST /account/reviews` | customer (completed order) | `{order_id, product_id, rating 1-5, body?}` → `{review}` |
| `POST /account/uploads/sign` | customer | `{content_type, purpose}` → presigned PUT URL |

## Customer scan

| Method & path | Role | Request → Response |
|---|---|---|
| `POST /scan/resolve` | customer/staff/admin | `{token, device_hint?}` → `{unit, order?, allowed_actions[], condition_history[]}` or `{result:"unknown"\|"rejected", reason}`; always logs `scan_events` |
| `POST /scan/confirm-receipt` | customer | `{token, order_id, condition, checklist}` → `{ok, unit_status}`; rejects units not on caller's active order |
| `POST /scan/dispute` | customer (own) | `{token, order_id, description, photo_urls[]}` → `{damage_report}` |

## Admin — inventory & QR

| Method & path | Role | Request → Response |
|---|---|---|
| `GET/POST/PATCH /admin/products(/:id)` | staff | product body → `{product}` |
| `DELETE /admin/products/:id` | admin | → `{ok}` (soft delete) |
| `GET/POST/PATCH /admin/units(/:id)` | staff | unit body → `{unit}` |
| `DELETE /admin/units/:id` | admin | → `{ok}` (blocked if out) |
| `GET /admin/units/calendar` | staff | `?from&to&product_id?` → `{units[], cells[{unit_id,date,state,order_id?,block_id?}]}` |
| `POST /admin/units/:id/blocks` / `DELETE /admin/blocks/:id` | staff | `{from,to,reason}` → `{block}` / `{ok}` |
| `POST /admin/units/:id/maintenance` | staff | `{note, starts_at, ends_at?}` → `{maintenance_log, block}` |
| `GET /admin/units/:id/qr` | staff | → `{token, issued_at, status, history[]}` |
| `GET /admin/units/:id/qr.png?size=512` | staff | → `image/png` |
| `POST /admin/units/:id/qr/rotate` | admin | → `{token}`; revokes old, audits |
| `POST /admin/units/:id/qr/revoke` | admin | `{reason}` → `{ok}` |
| `POST /admin/units/:id/qr/lost` | staff | `{note}` → `{ok}` |
| `POST /admin/units/qr/bulk-generate` | admin | `{unit_ids[]}` → `{issued[{unit_id, token}]}` |
| `POST /admin/labels/pdf` | staff | `{unit_ids[]\|product_ids[], size:"50x50"\|"30x30", test_page?}` → `application/pdf` (A4, cut guides) |

## Admin — orders & scan console

| Method & path | Role | Request → Response |
|---|---|---|
| `GET /admin/orders` | staff | `?status&from&to&customer&product_id&city` → `{items}` |
| `GET /admin/orders/:id` | staff | → `{order, customer, items[], payments, deposits, scan_events[], notes[]}` |
| `POST /admin/orders/:id/confirm` | staff | → `{order}` |
| `POST /admin/orders/:id/assign-units` | staff | `{item_id, token}` → `{item, unit}`; `409` on product mismatch |
| `POST /admin/orders/:id/note` / `.../cancel` / `.../close` | staff | `{body}` / `{reason}` → `{order}` |
| `POST /admin/orders/:id/refund` | admin | `{amount_paise, kind, reason}` → `{refund, deposit_status}` |
| `POST /admin/scan/resolve` | staff | `{token, order_id?}` → unit, status, active order, due date, deposit status, `allowed_actions[]`; no mutation |
| `POST /admin/scan/dispatch` | staff | `{token, order_id, condition, checklist}` → `{ok, unit_status, order_status, replayed?}`; idempotent per unit+order |
| `POST /admin/scan/batch-dispatch` | staff | `{order_id, tokens[]}` → `{results[], dispatched_count}` |
| `POST /admin/scan/return` | staff | `{token, order_id, condition, checklist, damage?}` → `{late_fee_paise, deposit, order_status}`; rejects unit not out on that order |
| `POST /admin/scan/maintenance` | staff | `{token, note}` → `{unit_status, block}` |
| `POST /admin/scan/retire` | admin | `{token, note}` → `{unit_status}` |
| `GET /admin/scan/events` | staff | `?actor&result&from&to` → `{items}` |

## Admin — customers, maintenance, coupons, reports, settings

| Method & path | Role | Request → Response |
|---|---|---|
| `GET /admin/customers` / `GET /admin/customers/:id` | staff | `?search` → `{items}` / `{customer, orders[], lifetime_value_paise}` |
| `POST /admin/customers/:id/blacklist` | admin | `{blacklisted, reason}` → `{customer}` |
| `GET /admin/maintenance` / `PATCH /admin/maintenance/:id` | staff | `?unit_id&status` / `{status, note}` → `{log}` |
| `GET /admin/damage-reports(/:id)` | staff | → `{report, order, unit}` |
| `POST /admin/damage-reports/:id/assess` | staff | `{estimated_cost_paise, deposit_deduction_paise, status}` → `{report}` |
| `POST /admin/damage-reports/:id/resolve` | admin | `{deposit_action, refund_paise?}` → `{report, deposit}` |
| `GET/POST/PATCH /admin/coupons(/:id)`, `DELETE` | staff / admin | coupon body → `{coupon}` |
| `GET/POST/PATCH /admin/pricing-rules(/:id)`, `DELETE` | staff / admin | `{name, kind, rule, active}` → `{rule}` |
| `GET /admin/reports/kpis` | staff | → `{revenue_today_paise, active_rentals, units_out, overdue_returns, utilisation_pct, unconfirmed_orders}` |
| `GET /admin/reports/revenue` | staff | `?from&to&group_by=day\|week` → `{series[]}` |
| `GET /admin/reports/utilisation` | staff | `?from&to` → `{weeks[{week, used_unit_days, capacity_unit_days, pct}]}` |
| `GET /admin/reports/products` | staff | `?from&to` → `{items[{product, revenue_paise, rentals}]}` |
| `GET /admin/reports/deposits` | staff | → `{held_paise, pending_refunds, forfeited_paise}` |
| `GET /admin/reports/scan-activity` | staff | `?from&to` → `{by_staff[{actor, dispatches, returns, rejections}]}` |
| any report `?format=csv` | staff | → `text/csv` |
| `GET/PATCH /admin/settings` | staff / admin | business details, GSTIN, cancellation thresholds, delivery slabs, templates |
| `GET/POST/PATCH/DELETE /admin/staff(/:id)` | admin | `{user_id, role}` → `{staff_user}` |
| `GET /admin/audit-log` | admin | `?entity_type&entity_id&actor&from&to` → `{items}` |

## Scan state machine (server-enforced)

```text
token -> HMAC verify -> active in unit_qr_tokens -> unit
  unknown / forged / revoked: result=unknown|rejected, scan_event, no state change
  available + order context -> dispatch (unit must match ordered product)
  rented + out on order     -> return_receive (late fee, damage, deposit decision)
  any non-retired           -> maintenance (creates availability block)
  any                       -> retire (admin only)
```

Dispatch is idempotent per `(unit_id, order_id)`: replaying the same label does
not create a second dispatch or a second scan event. A return is rejected unless
that unit is currently out on the given order.
