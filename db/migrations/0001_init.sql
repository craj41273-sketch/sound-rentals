-- 0001_init.sql: extensions, enums, core tables.
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid(), hmac(), digest()
CREATE EXTENSION IF NOT EXISTS btree_gist; -- EXCLUDE (uuid =, tstzrange &&)
CREATE EXTENSION IF NOT EXISTS citext;     -- users.email

-- ---------- enums ----------
CREATE TYPE user_role AS ENUM ('customer', 'staff', 'admin');

CREATE TYPE unit_status AS ENUM ('available', 'rented', 'maintenance', 'retired');
CREATE TYPE qr_status   AS ENUM ('active', 'revoked', 'lost');

CREATE TYPE order_status AS ENUM (
  'pending_payment', 'confirmed', 'dispatched', 'active',
  'returned', 'closed', 'cancelled', 'overdue'
);

CREATE TYPE payment_status AS ENUM ('pending', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded');
CREATE TYPE deposit_status AS ENUM ('held', 'partially_refunded', 'refunded', 'forfeited', 'waived');

CREATE TYPE scan_action AS ENUM (
  'resolve', 'confirm_receipt', 'dispatch', 'return_receive',
  'send_maintenance', 'mark_retired', 'dispute_attach'
);
CREATE TYPE scan_result AS ENUM ('success', 'rejected', 'unknown');

CREATE TYPE condition_grade AS ENUM ('ok', 'minor_wear', 'damaged', 'missing_parts');
CREATE TYPE notification_channel AS ENUM ('in_app', 'email');

-- ---------- users / auth mapping ----------
-- Auth is hosted. We store the provider subject as the stable key; no passwords.
CREATE TABLE users (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_provider   text NOT NULL,
  auth_subject    text NOT NULL,
  email           citext NOT NULL,
  phone           text,
  full_name       text NOT NULL,
  is_blacklisted  boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (auth_provider, auth_subject),
  UNIQUE (email)
);

CREATE TABLE user_roles (
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role       user_role NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  granted_by uuid REFERENCES users(id),
  PRIMARY KEY (user_id, role)
);

CREATE TABLE addresses (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label       text NOT NULL DEFAULT 'home',
  line1       text NOT NULL,
  line2       text,
  city        text NOT NULL,
  state       text NOT NULL,
  pincode     text NOT NULL,
  is_default  boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX addresses_user_idx ON addresses(user_id);

-- ---------- catalog ----------
CREATE TABLE categories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL UNIQUE,
  slug        text NOT NULL UNIQUE,
  description text
);

CREATE TABLE brands (
  id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name  text NOT NULL UNIQUE,
  slug  text NOT NULL UNIQUE
);

CREATE TABLE products (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id     uuid NOT NULL REFERENCES categories(id),
  brand_id        uuid NOT NULL REFERENCES brands(id),
  name            text NOT NULL,
  slug            text NOT NULL UNIQUE,
  description     text NOT NULL,
  specs           jsonb NOT NULL DEFAULT '{}'::jsonb,
  power_watts     integer,
  daily_price_paise integer NOT NULL CHECK (daily_price_paise > 0),
  deposit_paise   integer NOT NULL CHECK (deposit_paise >= 0),
  replacement_cost_paise integer NOT NULL CHECK (replacement_cost_paise > 0),
  whats_in_box    text[] NOT NULL DEFAULT '{}',
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_category_idx ON products(category_id);
CREATE INDEX products_brand_idx ON products(brand_id);
CREATE INDEX products_active_price_idx ON products(is_active, daily_price_paise);
CREATE INDEX products_power_idx ON products(power_watts);

CREATE TABLE product_images (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url        text NOT NULL,
  alt        text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0
);
CREATE INDEX product_images_product_idx ON product_images(product_id);

-- ---------- physical units (rental is per-unit) ----------
CREATE TABLE product_units (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id    uuid NOT NULL REFERENCES products(id),
  serial_number text NOT NULL UNIQUE,
  qr_token      text NOT NULL UNIQUE,
  qr_status     qr_status NOT NULL DEFAULT 'active',
  status        unit_status NOT NULL DEFAULT 'available',
  condition     condition_grade NOT NULL DEFAULT 'ok',
  location      text NOT NULL DEFAULT 'warehouse',
  purchase_date date,
  notes         text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX product_units_product_idx ON product_units(product_id);
CREATE INDEX product_units_status_idx ON product_units(status);
CREATE INDEX product_units_qr_token_idx ON product_units(qr_token);

-- Token history: old labels stay resolvable as revoked; only the active row's
-- token matches product_units.qr_token. Payload is HMAC-signed, never a raw id.
CREATE TABLE unit_qr_tokens (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id     uuid NOT NULL REFERENCES product_units(id) ON DELETE CASCADE,
  token       text NOT NULL UNIQUE,
  nonce       text NOT NULL,
  is_active   boolean NOT NULL DEFAULT true,
  issued_at   timestamptz NOT NULL DEFAULT now(),
  revoked_at  timestamptz,
  revoked_by  uuid REFERENCES users(id),
  revoke_reason text
);
CREATE INDEX unit_qr_tokens_unit_idx ON unit_qr_tokens(unit_id);
CREATE UNIQUE INDEX unit_qr_tokens_one_active_idx ON unit_qr_tokens(unit_id) WHERE is_active;

CREATE TABLE availability_blocks (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id     uuid NOT NULL REFERENCES product_units(id) ON DELETE CASCADE,
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz NOT NULL,
  reason      text NOT NULL,
  created_by  uuid REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT availability_blocks_range_ck CHECK (ends_at > starts_at)
);
CREATE INDEX availability_blocks_unit_idx ON availability_blocks(unit_id);

-- ---------- pricing / coupons ----------
CREATE TABLE coupons (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code               text NOT NULL UNIQUE,
  description        text,
  type               text NOT NULL CHECK (type IN ('percent', 'flat_paise')),
  value              integer NOT NULL CHECK (value > 0),
  min_order_paise    integer NOT NULL DEFAULT 0,
  max_discount_paise integer,
  starts_at          timestamptz NOT NULL DEFAULT now(),
  ends_at            timestamptz,
  max_uses           integer,
  uses_count         integer NOT NULL DEFAULT 0,
  active             boolean NOT NULL DEFAULT true
);

CREATE TABLE pricing_rules (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('weekend_surge_percent', 'multiday_discount', 'delivery_fee')),
  rule        jsonb NOT NULL,
  active      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ---------- orders ----------
CREATE TABLE rental_orders (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number      text NOT NULL UNIQUE,
  user_id           uuid NOT NULL REFERENCES users(id),
  status            order_status NOT NULL DEFAULT 'pending_payment',
  fulfilment        text NOT NULL CHECK (fulfilment IN ('pickup', 'delivery')),
  address_id        uuid REFERENCES addresses(id),
  start_date        date NOT NULL,
  end_date          date NOT NULL,
  days              integer NOT NULL CHECK (days > 0),
  pickup_slot       text,
  subtotal_paise    integer NOT NULL CHECK (subtotal_paise >= 0),
  discount_paise    integer NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  delivery_fee_paise integer NOT NULL DEFAULT 0 CHECK (delivery_fee_paise >= 0),
  deposit_paise     integer NOT NULL DEFAULT 0 CHECK (deposit_paise >= 0),
  total_paise       integer NOT NULL CHECK (total_paise >= 0),
  currency          text NOT NULL DEFAULT 'INR',
  coupon_id         uuid REFERENCES coupons(id),
  deposit_status    deposit_status NOT NULL DEFAULT 'held',
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rental_orders_date_ck CHECK (end_date >= start_date)
);
CREATE INDEX rental_orders_user_idx ON rental_orders(user_id);
CREATE INDEX rental_orders_status_idx ON rental_orders(status);
CREATE INDEX rental_orders_dates_idx ON rental_orders(start_date, end_date);
CREATE INDEX rental_orders_number_idx ON rental_orders(order_number);

CREATE TABLE rental_order_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        uuid NOT NULL REFERENCES rental_orders(id) ON DELETE CASCADE,
  product_id      uuid NOT NULL REFERENCES products(id),
  unit_id         uuid REFERENCES product_units(id),
  quantity        integer NOT NULL DEFAULT 1 CHECK (quantity = 1),
  daily_price_paise integer NOT NULL CHECK (daily_price_paise > 0),
  deposit_paise   integer NOT NULL CHECK (deposit_paise >= 0),
  line_total_paise integer NOT NULL CHECK (line_total_paise >= 0),
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rental_order_items_order_idx ON rental_order_items(order_id);
CREATE INDEX rental_order_items_unit_idx ON rental_order_items(unit_id);
CREATE INDEX rental_order_items_product_idx ON rental_order_items(product_id);

-- ---------- payments / deposits ----------
CREATE TABLE payments (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id           uuid NOT NULL REFERENCES rental_orders(id) ON DELETE CASCADE,
  provider           text NOT NULL DEFAULT 'razorpay',
  provider_order_id  text,
  provider_payment_id text,
  provider_signature text,
  amount_paise       integer NOT NULL CHECK (amount_paise > 0),
  currency           text NOT NULL DEFAULT 'INR',
  status             payment_status NOT NULL DEFAULT 'pending',
  kind               text NOT NULL CHECK (kind IN ('rental', 'deposit', 'late_fee', 'damage')),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payments_order_idx ON payments(order_id);
CREATE UNIQUE INDEX payments_provider_payment_uidx ON payments(provider_payment_id) WHERE provider_payment_id IS NOT NULL;

CREATE TABLE deposits (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        uuid NOT NULL UNIQUE REFERENCES rental_orders(id) ON DELETE CASCADE,
  amount_paise    integer NOT NULL CHECK (amount_paise >= 0),
  held_paise      integer NOT NULL DEFAULT 0,
  refunded_paise  integer NOT NULL DEFAULT 0,
  status          deposit_status NOT NULL DEFAULT 'held',
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- ---------- damage / maintenance / reviews / notifications ----------
CREATE TABLE damage_reports (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        uuid NOT NULL REFERENCES rental_orders(id),
  order_item_id   uuid NOT NULL REFERENCES rental_order_items(id),
  unit_id         uuid NOT NULL REFERENCES product_units(id),
  reported_by     uuid NOT NULL REFERENCES users(id),
  description     text NOT NULL,
  photo_urls      text[] NOT NULL DEFAULT '{}',
  estimated_cost_paise integer NOT NULL DEFAULT 0 CHECK (estimated_cost_paise >= 0),
  deposit_deduction_paise integer NOT NULL DEFAULT 0 CHECK (deposit_deduction_paise >= 0),
  status          text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'assessed', 'charged', 'waived', 'closed')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  resolved_at     timestamptz
);
CREATE INDEX damage_reports_order_idx ON damage_reports(order_id);
CREATE INDEX damage_reports_unit_idx ON damage_reports(unit_id);

CREATE TABLE maintenance_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id     uuid NOT NULL REFERENCES product_units(id) ON DELETE CASCADE,
  reported_by uuid REFERENCES users(id),
  note        text NOT NULL,
  status      text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'done')),
  starts_at   timestamptz NOT NULL DEFAULT now(),
  ends_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX maintenance_logs_unit_idx ON maintenance_logs(unit_id);

CREATE TABLE reviews (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    uuid NOT NULL REFERENCES rental_orders(id) ON DELETE CASCADE,
  product_id  uuid NOT NULL REFERENCES products(id),
  user_id     uuid NOT NULL REFERENCES users(id),
  rating      integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body        text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, product_id, user_id)
);

CREATE TABLE notifications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel    notification_channel NOT NULL DEFAULT 'in_app',
  kind       text NOT NULL,
  title      text NOT NULL,
  body       text NOT NULL,
  data       jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON notifications(user_id, created_at DESC);

COMMIT;
