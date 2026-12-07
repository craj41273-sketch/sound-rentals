-- 0004_views.sql: helper views for availability and reports.
BEGIN;

CREATE VIEW v_units_out AS
SELECT
  u.id AS unit_id, u.serial_number, u.product_id, p.name AS product_name,
  o.id AS order_id, o.order_number, o.end_date, o.status AS order_status, o.user_id
FROM product_units u
JOIN products p ON p.id = u.product_id
JOIN rental_order_items roi ON roi.unit_id = u.id AND roi.is_unit_out = true
JOIN rental_orders o ON o.id = roi.order_id;

CREATE VIEW v_unit_blocks AS
SELECT unit_id, starts_at, ends_at, reason, 'block'::text AS source
FROM availability_blocks
UNION ALL
SELECT roi.unit_id,
       lower(roi.rental_period) AS starts_at,
       upper(roi.rental_period) AS ends_at,
       'booking'::text AS reason,
       'booking'::text AS source
FROM rental_order_items roi
WHERE roi.unit_id IS NOT NULL AND roi.rental_period IS NOT NULL;

CREATE VIEW v_daily_revenue AS
SELECT
  date_trunc('day', p.created_at AT TIME ZONE 'Asia/Kolkata')::date AS day,
  SUM(p.amount_paise) FILTER (WHERE p.kind = 'rental' AND p.status = 'captured')::bigint AS rental_paise,
  SUM(p.amount_paise) FILTER (WHERE p.kind = 'late_fee' AND p.status = 'captured')::bigint AS late_fee_paise,
  COUNT(DISTINCT p.order_id) FILTER (WHERE p.status = 'captured')::int AS paid_orders
FROM payments p
GROUP BY 1;

COMMIT;
