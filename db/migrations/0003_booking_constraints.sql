-- 0003_booking_constraints.sql: DB-level double-booking protection.
-- Two independent guards:
--   1. EXCLUDE USING gist on (unit_id, rental_period): no two live order items
--      for the same unit may overlap. This is the real double-booking guard.
--   2. Partial unique index on is_unit_out: a unit can be physically out on at
--      most one order at a time, regardless of date ranges.
BEGIN;

ALTER TABLE rental_order_items ADD COLUMN rental_period tstzrange;

-- A booking occupies [start_date 00:00 IST, end_date+1 00:00 IST).
CREATE OR REPLACE FUNCTION set_rental_period()
RETURNS trigger AS $$
DECLARE
  o_start date;
  o_end date;
  o_status order_status;
BEGIN
  SELECT start_date, end_date, status INTO o_start, o_end, o_status
  FROM rental_orders WHERE id = NEW.order_id;

  IF NEW.unit_id IS NULL OR o_status IN ('cancelled', 'closed', 'returned') THEN
    NEW.rental_period := NULL;
  ELSE
    NEW.rental_period := tstzrange(
      (o_start::timestamp AT TIME ZONE 'Asia/Kolkata'),
      ((o_end + 1)::timestamp AT TIME ZONE 'Asia/Kolkata'),
      '[)'
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER rental_order_items_set_period
BEFORE INSERT OR UPDATE OF unit_id, order_id ON rental_order_items
FOR EACH ROW EXECUTE FUNCTION set_rental_period();

ALTER TABLE rental_order_items
  ADD CONSTRAINT rental_order_items_no_overlap
  EXCLUDE USING gist (
    unit_id WITH =,
    rental_period WITH &&
  )
  WHERE (unit_id IS NOT NULL AND rental_period IS NOT NULL);

-- Releasing an order frees its units; re-activating re-claims them.
CREATE OR REPLACE FUNCTION release_rental_periods()
RETURNS trigger AS $$
BEGIN
  IF NEW.status IN ('cancelled', 'closed', 'returned')
     AND (OLD.status IS DISTINCT FROM NEW.status) THEN
    UPDATE rental_order_items SET rental_period = NULL WHERE order_id = NEW.id;
  ELSIF NEW.status IN ('pending_payment','confirmed','dispatched','active','overdue')
     AND OLD.status IN ('cancelled','closed','returned') THEN
    UPDATE rental_order_items
    SET rental_period = tstzrange(
      (NEW.start_date::timestamp AT TIME ZONE 'Asia/Kolkata'),
      ((NEW.end_date + 1)::timestamp AT TIME ZONE 'Asia/Kolkata'),
      '[)'
    )
    WHERE order_id = NEW.id AND unit_id IS NOT NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER rental_orders_release_periods
AFTER UPDATE OF status ON rental_orders
FOR EACH ROW EXECUTE FUNCTION release_rental_periods();

-- Physical-out guard.
ALTER TABLE rental_order_items ADD COLUMN is_unit_out boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION set_is_unit_out()
RETURNS trigger AS $$
DECLARE o_status order_status;
BEGIN
  SELECT status INTO o_status FROM rental_orders WHERE id = NEW.order_id;
  NEW.is_unit_out := (NEW.unit_id IS NOT NULL AND o_status IN ('dispatched','active','overdue'));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER rental_order_items_set_out
BEFORE INSERT OR UPDATE OF unit_id, order_id ON rental_order_items
FOR EACH ROW EXECUTE FUNCTION set_is_unit_out();

CREATE OR REPLACE FUNCTION sync_is_unit_out()
RETURNS trigger AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    UPDATE rental_order_items
    SET is_unit_out = (unit_id IS NOT NULL AND NEW.status IN ('dispatched','active','overdue'))
    WHERE order_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER rental_orders_sync_out
AFTER UPDATE OF status ON rental_orders
FOR EACH ROW EXECUTE FUNCTION sync_is_unit_out();

CREATE UNIQUE INDEX rental_order_items_one_active_unit_out_idx
ON rental_order_items (unit_id)
WHERE is_unit_out = true;

CREATE INDEX rental_order_items_period_gist
ON rental_order_items USING gist (unit_id, rental_period);

COMMIT;
