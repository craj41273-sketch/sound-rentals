-- 0001_seed.sql
-- Seed: 8 categories, 8 brands, 20 products, 48 units with HMAC QR tokens,
-- 3 staff users (1 admin + 2 staff), 1 customer, sample orders/payments.
--
-- QR token format matches the API's qr module:
--   token = "<nonce>.<base64url(HMAC-SHA256(unit_id + '.' + nonce, secret))>"
-- Here the secret is the literal 'dev-secret'. Set QR_SEED_SECRET=dev-secret
-- in local .env so the dev API verifies these tokens. Production units get
-- tokens issued by POST /admin/units/:id/qr/rotate (or bulk-generate).
BEGIN;

-- ---------- users / roles ----------
INSERT INTO users (id, auth_provider, auth_subject, email, phone, full_name) VALUES
  ('00000000-0000-0000-0000-000000000001', 'seed', 'seed-admin',    'admin@soundrentals.in',  '+919900000001', 'Arjun Mehta'),
  ('00000000-0000-0000-0000-000000000002', 'seed', 'seed-staff-1',  'staff1@soundrentals.in', '+919900000002', 'Priya Nair'),
  ('00000000-0000-0000-0000-000000000003', 'seed', 'seed-staff-2',  'staff2@soundrentals.in', '+919900000003', 'Rohan Desai'),
  ('00000000-0000-0000-0000-000000000004', 'seed', 'seed-customer', 'customer@example.com',   '+919900000004', 'Demo Customer');

INSERT INTO user_roles (user_id, role, granted_by) VALUES
  ('00000000-0000-0000-0000-000000000001', 'admin',    NULL),
  ('00000000-0000-0000-0000-000000000001', 'staff',    NULL),
  ('00000000-0000-0000-0000-000000000002', 'staff',    '00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000003', 'staff',    '00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000004', 'customer', NULL);

INSERT INTO addresses (user_id, label, line1, city, state, pincode, is_default) VALUES
  ('00000000-0000-0000-0000-000000000004', 'home', '12, MG Road, Andheri West', 'Mumbai', 'Maharashtra', '400058', true);

-- ---------- categories / brands ----------
INSERT INTO categories (id, name, slug, description) VALUES
  ('10000000-0000-0000-0000-000000000001', 'PA Speakers',      'pa-speakers',      'Full-range PA speakers for events.'),
  ('10000000-0000-0000-0000-000000000002', 'Subwoofers',       'subwoofers',       'Low-end reinforcement.'),
  ('10000000-0000-0000-0000-000000000003', 'Mixers',           'mixers',           'Analog and digital mixing consoles.'),
  ('10000000-0000-0000-0000-000000000004', 'Amplifiers',       'amplifiers',       'Power amplifiers.'),
  ('10000000-0000-0000-0000-000000000005', 'Microphones',      'microphones',      'Vocal and instrument mics.'),
  ('10000000-0000-0000-0000-000000000006', 'DJ Gear',          'dj-gear',          'Controllers and decks.'),
  ('10000000-0000-0000-0000-000000000007', 'Stage Lighting',   'stage-lighting',   'Basic stage wash and effects.'),
  ('10000000-0000-0000-0000-000000000008', 'DI & Accessories', 'di-accessories',   'DI boxes, stands, cable kits.');

INSERT INTO brands (id, name, slug) VALUES
  ('20000000-0000-0000-0000-000000000001', 'JBL',       'jbl'),
  ('20000000-0000-0000-0000-000000000002', 'QSC',       'qsc'),
  ('20000000-0000-0000-0000-000000000003', 'Yamaha',    'yamaha'),
  ('20000000-0000-0000-0000-000000000004', 'Shure',     'shure'),
  ('20000000-0000-0000-0000-000000000005', 'Sennheiser', 'sennheiser'),
  ('20000000-0000-0000-0000-000000000006', 'Behringer', 'behringer'),
  ('20000000-0000-0000-0000-000000000007', 'Pioneer DJ', 'pioneer-dj'),
  ('20000000-0000-0000-0000-000000000008', 'Crown',     'crown');

-- ---------- products (20) ----------
INSERT INTO products (id, category_id, brand_id, name, slug, description, specs, power_watts, daily_price_paise, deposit_paise, replacement_cost_paise, whats_in_box) VALUES
('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','JBL PRX915 15" Powered PA','jbl-prx915','15-inch powered loudspeaker, 2000W peak, built-in DSP.','{"power_w":2000,"type":"powered","driver":"15in","bluetooth":true}',2000,350000,1000000,12000000,ARRAY['Speaker','Power cable','Manual']),
('30000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002','QSC K12.2 12" Powered PA','qsc-k12-2','2000W peak powered PA speaker with DSP presets.','{"power_w":2000,"type":"powered","driver":"12in"}',2000,400000,1200000,14000000,ARRAY['Speaker','Power cable']),
('30000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000003','Yamaha DXR12 Powered Speaker','yamaha-dxr12','1100W powered speaker, 12-inch woofer.','{"power_w":1100,"type":"powered","driver":"12in"}',1100,380000,1100000,13000000,ARRAY['Speaker','Power cable','Manual']),
('30000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','JBL SRX828S Dual 18" Sub','jbl-srx828s','Dual 18-inch passive subwoofer, 1600W AES.','{"power_w":1600,"type":"passive","driver":"2x18in"}',1600,550000,1500000,18000000,ARRAY['Subwoofer','SpeakON cable']),
('30000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','QSC KS118 18" Subwoofer','qsc-ks118','3600W peak 18-inch powered subwoofer.','{"power_w":3600,"type":"powered","driver":"18in"}',3600,700000,1800000,22000000,ARRAY['Subwoofer','Power cable']),
('30000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000003','Yamaha DXS15 Subwoofer','yamaha-dxs15','1020W powered 15-inch subwoofer.','{"power_w":1020,"type":"powered","driver":"15in"}',1020,500000,1400000,17000000,ARRAY['Subwoofer','Power cable']),
('30000000-0000-0000-0000-000000000007','10000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000003','Yamaha MG16XU Mixer','yamaha-mg16xu','16-channel analog mixer with USB and effects.','{"channels":16,"type":"analog","usb":true}',NULL,180000,500000,6000000,ARRAY['Mixer','Power cable','Manual']),
('30000000-0000-0000-0000-000000000008','10000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000006','Behringer X32 Digital Mixer','behringer-x32','40-input digital mixer, 32-channel audio interface.','{"channels":40,"type":"digital","usb":true}',NULL,450000,1200000,14000000,ARRAY['Mixer','Power cable','USB cable']),
('30000000-0000-0000-0000-000000000009','10000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000006','Behringer Xenyx 1202 Mixer','behringer-xenyx1202','12-input compact analog mixer.','{"channels":12,"type":"analog"}',NULL,90000,250000,3000000,ARRAY['Mixer','Power cable']),
('30000000-0000-0000-0000-000000000010','10000000-0000-0000-0000-000000000004','20000000-0000-0000-0000-000000000008','Crown XLS2502 Power Amp','crown-xls2502','2400W two-channel Class-D amplifier.','{"power_w":2400,"channels":2,"class":"D"}',2400,220000,600000,7000000,ARRAY['Amplifier','Power cable']),
('30000000-0000-0000-0000-000000000011','10000000-0000-0000-0000-000000000004','20000000-0000-0000-0000-000000000002','QSC GXD8 Power Amp','qsc-gxd8','1200W two-channel amplifier with DSP.','{"power_w":1200,"channels":2,"dsp":true}',1200,250000,650000,8000000,ARRAY['Amplifier','Power cable']),
('30000000-0000-0000-0000-000000000012','10000000-0000-0000-0000-000000000005','20000000-0000-0000-0000-000000000004','Shure SM58 Vocal Mic','shure-sm58','Industry-standard dynamic vocal microphone.','{"type":"dynamic","pattern":"cardioid"}',NULL,25000,50000,900000,ARRAY['Microphone','Clip','Pouch']),
('30000000-0000-0000-0000-000000000013','10000000-0000-0000-0000-000000000005','20000000-0000-0000-0000-000000000004','Shure Beta 58A Mic','shure-beta58a','Supercardioid dynamic vocal mic.','{"type":"dynamic","pattern":"supercardioid"}',NULL,35000,70000,1200000,ARRAY['Microphone','Clip','Pouch']),
('30000000-0000-0000-0000-000000000014','10000000-0000-0000-0000-000000000005','20000000-0000-0000-0000-000000000005','Sennheiser EW100 G4 Wireless','sennheiser-ew100-g4','UHF wireless handheld mic system.','{"type":"wireless","uhf":true}',NULL,180000,450000,5500000,ARRAY['Receiver','Handheld','PSU','Cable']),
('30000000-0000-0000-0000-000000000015','10000000-0000-0000-0000-000000000006','20000000-0000-0000-0000-000000000007','Pioneer DDJ-1000 Controller','pioneer-ddj1000','4-channel rekordbox DJ controller.','{"channels":4,"software":"rekordbox"}',NULL,650000,1500000,19000000,ARRAY['Controller','USB cable','PSU']),
('30000000-0000-0000-0000-000000000016','10000000-0000-0000-0000-000000000006','20000000-0000-0000-0000-000000000007','Pioneer CDJ-3000 Deck','pioneer-cdj3000','Flagship multi-player deck.','{"type":"deck"}',NULL,900000,2000000,26000000,ARRAY['Deck','Power cable','LAN cable']),
('30000000-0000-0000-0000-000000000017','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000003','Yamaha Stagepas 600BT','yamaha-stagepas600bt','Portable PA system, 680W, Bluetooth.','{"power_w":680,"type":"powered","portable":true}',680,300000,900000,10000000,ARRAY['2 speakers','Mixer','Cables']),
('30000000-0000-0000-0000-000000000018','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','JBL EON ONE Compact','jbl-eon-one-compact','400W portable PA with battery.','{"power_w":400,"type":"powered","battery":true}',400,250000,750000,8500000,ARRAY['Speaker','Power cable']),
('30000000-0000-0000-0000-000000000019','10000000-0000-0000-0000-000000000008','20000000-0000-0000-0000-000000000006','Behringer DI100 DI Box','behringer-di100','Active DI box for instruments.','{"type":"active"}',NULL,15000,30000,450000,ARRAY['DI box']),
('30000000-0000-0000-0000-000000000020','10000000-0000-0000-0000-000000000005','20000000-0000-0000-0000-000000000004','Shure BLX288 Dual Wireless','shure-blx288','Dual-channel wireless mic system.','{"type":"wireless","channels":2}',NULL,200000,500000,6000000,ARRAY['Receiver','2 handhelds','PSU','Cables']);

-- ---------- 48 physical units (2-3 per product, cycling product order) ----------
WITH gen AS (
  SELECT g AS i,
         format('40000000-0000-0000-0000-%s', lpad(g::text, 12, '0'))::uuid AS id,
         (SELECT id   FROM products ORDER BY id LIMIT 1 OFFSET ((g-1) % 20)) AS product_id,
         (SELECT slug FROM products ORDER BY id LIMIT 1 OFFSET ((g-1) % 20)) AS slug,
         encode(gen_random_bytes(16), 'hex') AS nonce
  FROM generate_series(1, 48) g
)
INSERT INTO product_units (id, product_id, serial_number, qr_token, qr_status, status, condition, location, purchase_date)
SELECT id, product_id,
       'SN-' || lpad(i::text, 3, '0') || '-' || upper(substr(slug, 1, 6)),
       nonce || '.' || rtrim(replace(replace(
         encode(hmac(id::text || '.' || nonce, 'dev-secret', 'sha256'), 'base64'),
       '+', '-'), '/', '_'), '='),
       'active', 'available', 'ok', 'warehouse', current_date - (i * 7)
FROM gen;

INSERT INTO unit_qr_tokens (unit_id, token, nonce, is_active)
SELECT id, qr_token, split_part(qr_token, '.', 1), true FROM product_units;

-- ---------- coupons / pricing rules ----------
INSERT INTO coupons (code, description, type, value, min_order_paise, max_discount_paise, active) VALUES
  ('WELCOME10', '10% off first booking', 'percent', 10, 0, 500000, true),
  ('FLAT500',   'Flat Rs.500 off over Rs.5000', 'flat_paise', 50000, 500000, NULL, true);

INSERT INTO pricing_rules (name, kind, rule) VALUES
  ('Weekend surge',   'weekend_surge_percent', '{"percent":10}'),
  ('3+ day discount', 'multiday_discount',     '{"min_days":3,"percent":10}'),
  ('Mumbai delivery', 'delivery_fee',          '{"city":"Mumbai","fee_paise":50000}');

-- ---------- sample orders: A upcoming, B out on rent, C closed history ----------
INSERT INTO rental_orders (id, order_number, user_id, status, fulfilment, address_id, start_date, end_date, days, subtotal_paise, discount_paise, delivery_fee_paise, deposit_paise, total_paise, deposit_status) VALUES
  ('50000000-0000-0000-0000-000000000001','SR-2026-000001','00000000-0000-0000-0000-000000000004','confirmed','pickup',NULL,current_date+5,current_date+7,3,2700000,0,0,2500000,2700000,'held'),
  ('50000000-0000-0000-0000-000000000002','SR-2026-000002','00000000-0000-0000-0000-000000000004','dispatched','pickup',NULL,current_date-2,current_date+1,4,2600000,0,0,1500000,2600000,'held'),
  ('50000000-0000-0000-0000-000000000003','SR-2026-000003','00000000-0000-0000-0000-000000000004','closed','pickup',NULL,current_date-40,current_date-35,6,150000,0,0,50000,150000,'refunded');

-- unit_id triggers set rental_period / is_unit_out from the parent order status.
INSERT INTO rental_order_items (order_id, product_id, unit_id, daily_price_paise, deposit_paise, line_total_paise) VALUES
  ('50000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001',350000,1000000,1050000),
  ('50000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000004','40000000-0000-0000-0000-000000000004',550000,1500000,1650000),
  ('50000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000015','40000000-0000-0000-0000-000000000015',650000,1500000,2600000),
  ('50000000-0000-0000-0000-000000000003','30000000-0000-0000-0000-000000000012','40000000-0000-0000-0000-000000000012',25000,50000,150000);

UPDATE product_units SET status = 'rented' WHERE serial_number LIKE 'SN-015-%';

INSERT INTO payments (order_id, provider_order_id, provider_payment_id, amount_paise, status, kind) VALUES
  ('50000000-0000-0000-0000-000000000001','seed_rzp_a','seed_pay_a',2700000,'captured','rental'),
  ('50000000-0000-0000-0000-000000000002','seed_rzp_b','seed_pay_b',2600000,'captured','rental'),
  ('50000000-0000-0000-0000-000000000002','seed_rzp_bd','seed_pay_bd',1500000,'captured','deposit'),
  ('50000000-0000-0000-0000-000000000003','seed_rzp_c','seed_pay_c',150000,'captured','rental'),
  ('50000000-0000-0000-0000-000000000003','seed_rzp_cd','seed_pay_cd',50000,'refunded','deposit');

INSERT INTO deposits (order_id, amount_paise, held_paise, refunded_paise, status) VALUES
  ('50000000-0000-0000-0000-000000000001',2500000,2500000,0,'held'),
  ('50000000-0000-0000-0000-000000000002',1500000,1500000,0,'held'),
  ('50000000-0000-0000-0000-000000000003',50000,0,50000,'refunded');

-- ---------- maintenance block (future) ----------
INSERT INTO availability_blocks (unit_id, starts_at, ends_at, reason, created_by) VALUES
  ('40000000-0000-0000-0000-000000000002',
   (current_date+3)::timestamp AT TIME ZONE 'Asia/Kolkata',
   (current_date+6)::timestamp AT TIME ZONE 'Asia/Kolkata',
   'maintenance', '00000000-0000-0000-0000-000000000001');

-- ---------- review, notification, scan/audit samples ----------
INSERT INTO reviews (order_id, product_id, user_id, rating, body) VALUES
  ('50000000-0000-0000-0000-000000000003','30000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000004',5,'Clean, no feedback. Worked perfectly.');

INSERT INTO notifications (user_id, kind, title, body, data) VALUES
  ('00000000-0000-0000-0000-000000000004','return_reminder','Return due tomorrow','Your DDJ-1000 rental is due back tomorrow by 8 PM.','{"order_id":"50000000-0000-0000-0000-000000000002"}');

INSERT INTO scan_events (token, token_hash, unit_id, order_id, actor_user_id, actor_role, action, result, device_hint)
SELECT u.qr_token, encode(digest(u.qr_token, 'sha256'), 'hex'),
       u.id, '50000000-0000-0000-0000-000000000002',
       '00000000-0000-0000-0000-000000000002', 'staff', 'dispatch', 'success', 'seed'
FROM product_units u WHERE u.serial_number LIKE 'SN-015-%';

INSERT INTO scan_events (token, token_hash, unit_id, order_id, actor_user_id, actor_role, action, result, device_hint)
SELECT u.qr_token, encode(digest(u.qr_token, 'sha256'), 'hex'),
       u.id, '50000000-0000-0000-0000-000000000003',
       '00000000-0000-0000-0000-000000000002', 'staff', 'return_receive', 'success', 'seed'
FROM product_units u WHERE u.serial_number LIKE 'SN-012-%';

INSERT INTO audit_log (actor_user_id, actor_role, action, entity_type, entity_id, after) VALUES
  ('00000000-0000-0000-0000-000000000001','admin','seed.run','system',NULL,'{"products":20,"units":48}');

COMMIT;
