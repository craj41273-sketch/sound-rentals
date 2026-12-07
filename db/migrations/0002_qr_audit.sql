-- 0002_qr_audit.sql: scan events and audit log.
BEGIN;

CREATE TABLE scan_events (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token          text NOT NULL,
  token_hash     text NOT NULL,
  unit_id        uuid REFERENCES product_units(id),
  order_id       uuid REFERENCES rental_orders(id),
  actor_user_id  uuid REFERENCES users(id),
  actor_role     user_role,
  action         scan_action NOT NULL,
  result         scan_result NOT NULL,
  reason         text,
  device_hint    text,
  meta           jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX scan_events_unit_idx ON scan_events(unit_id, created_at DESC);
CREATE INDEX scan_events_token_hash_idx ON scan_events(token_hash);
CREATE INDEX scan_events_order_idx ON scan_events(order_id);
CREATE INDEX scan_events_created_idx ON scan_events(created_at DESC);

CREATE TABLE audit_log (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES users(id),
  actor_role    user_role,
  action        text NOT NULL,
  entity_type   text NOT NULL,
  entity_id     uuid,
  before        jsonb,
  after         jsonb,
  meta          jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_entity_idx ON audit_log(entity_type, entity_id);
CREATE INDEX audit_log_actor_idx ON audit_log(actor_user_id, created_at DESC);
CREATE INDEX audit_log_created_idx ON audit_log(created_at DESC);

COMMIT;
