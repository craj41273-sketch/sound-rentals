import { Hono } from "hono";
import { cors } from "hono/cors";
import { Pool } from "pg";
import { attachDatabasePool } from "@neon/functions";
import { z } from "zod";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
attachDatabasePool(pool);

const ALLOWED_ORIGINS = new Set([
  "https://craj41273-sketch.github.io",
  "http://localhost:5173",
]);

const app = new Hono();
app.use(
  "*",
  cors({
    origin: (origin) => (origin && ALLOWED_ORIGINS.has(origin) ? origin : ""),
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
    maxAge: 86400,
  }),
);

const api = new Hono();

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const dayMs = 86_400_000;

const rangeSchema = z
  .object({ start: z.string().regex(DATE), end: z.string().regex(DATE) })
  .refine((v) => v.end >= v.start, { message: "end must be on or after start" });

function istParts(d: string) {
  return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
}

function rentalWindow(start: string, end: string) {
  const from = istParts(start);
  const to = istParts(end) + dayMs; // exclusive
  const days = Math.round((to - from) / dayMs);
  const endExclusive = new Date(to).toISOString().slice(0, 10);
  let weekendDays = 0;
  for (let i = 0; i < days; i++) {
    const wd = new Date(from + i * dayMs).getUTCDay();
    if (wd === 0 || wd === 6) weekendDays++;
  }
  return {
    days,
    weekendDays,
    lo: `${start}T00:00:00+05:30`,
    hi: `${endExclusive}T00:00:00+05:30`,
  };
}

const rangeWhere = `NOT EXISTS (
  SELECT 1 FROM rental_order_items roi
  WHERE roi.unit_id = pu.id
    AND roi.rental_period && tstzrange($LO::timestamptz, $HI::timestamptz, '[)')
) AND NOT EXISTS (
  SELECT 1 FROM availability_blocks ab
  WHERE ab.unit_id = pu.id
    AND tstzrange(ab.starts_at, ab.ends_at, '[)')
        && tstzrange($LO::timestamptz, $HI::timestamptz, '[)')
)`;

function fail(message: string, status = 400) {
  return Response.json({ error: { code: status === 404 ? "NOT_FOUND" : "VALIDATION", message } }, { status });
}

function paise(n: number) {
  return Math.max(0, Math.round(n));
}

api.get("/health", async (c) => {
  await pool.query("select 1");
  return c.json({ ok: true, db: "up" });
});

api.get("/categories", async (c) => {
  const { rows } = await pool.query(
    `select c.id, c.name, c.slug,
       (select count(*) from products p where p.category_id = c.id and p.is_active)::int products
     from categories c order by c.name`,
  );
  return c.json({ items: rows });
});

api.get("/brands", async (c) => {
  const { rows } = await pool.query(`select id, name, slug from brands order by name`);
  return c.json({ items: rows });
});

api.get("/catalog", async (c) => {
  const q = c.req.query();
  const where: string[] = ["p.is_active"];
  const params: unknown[] = [];

  if (q.search) {
    params.push(`%${q.search}%`);
    where.push(`(p.name ilike $${params.length} or b.name ilike $${params.length})`);
  }
  if (q.category) {
    params.push(q.category);
    where.push(`c.slug = $${params.length}`);
  }
  if (q.brand) {
    params.push(q.brand);
    where.push(`b.slug = $${params.length}`);
  }
  if (q.min_power) {
    params.push(Number(q.min_power));
    where.push(`p.power_watts >= $${params.length}`);
  }
  if (q.max_power) {
    params.push(Number(q.max_power));
    where.push(`p.power_watts <= $${params.length}`);
  }
  if (q.min_price) {
    params.push(Number(q.min_price) * 100);
    where.push(`p.daily_price_paise >= $${params.length}`);
  }
  if (q.max_price) {
    params.push(Number(q.max_price) * 100);
    where.push(`p.daily_price_paise <= $${params.length}`);
  }

  let availableExpr = `(select count(*) from product_units pu where pu.product_id = p.id and pu.status <> 'retired')::int`;
  if (q.start && q.end) {
    const r = rangeSchema.safeParse({ start: q.start, end: q.end });
    if (!r.success) return fail("invalid date range");
    const w = rentalWindow(q.start, q.end);
    params.push(w.lo, w.hi);
    const lo = `$${params.length - 1}`;
    const hi = `$${params.length}`;
    availableExpr = `(select count(*) from product_units pu
      where pu.product_id = p.id and pu.status in ('available','rented')
      and ${rangeWhere.replaceAll("$LO", lo).replaceAll("$HI", hi)})::int`;
  }

  const sort =
    q.sort === "price_asc"
      ? "p.daily_price_paise asc"
      : q.sort === "price_desc"
        ? "p.daily_price_paise desc"
        : q.sort === "power_desc"
          ? "p.power_watts desc nulls last"
          : "p.daily_price_paise asc";

  const page = Math.max(1, Number(q.page) || 1);
  const limit = Math.min(60, Math.max(1, Number(q.limit) || 24));
  params.push(limit, (page - 1) * limit);

  const base = `from products p
    join brands b on b.id = p.brand_id
    join categories c on c.id = p.category_id
    where ${where.join(" and ")}`;

  const { rows } = await pool.query(
    `select p.id, p.slug, p.name, p.power_watts, p.daily_price_paise, p.deposit_paise,
            p.specs, b.name brand, b.slug brand_slug, c.name category, c.slug category_slug,
            ${availableExpr} available_units,
            (select count(*) from rental_order_items roi
              where roi.product_id = p.id)::int rentals
     ${base}
     order by ${sort}
     limit $${params.length - 1} offset $${params.length}`,
    params,
  );
  const count = await pool.query(`select count(*)::int total ${base}`, params.slice(0, -2));
  return c.json({ items: rows, page, limit, total: count.rows[0].total });
});

api.get("/products/:slug", async (c) => {
  const { rows } = await pool.query(
    `select p.*, b.name brand, b.slug brand_slug, c.name category, c.slug category_slug
     from products p
     join brands b on b.id = p.brand_id
     join categories c on c.id = p.category_id
     where p.slug = $1 and p.is_active`,
    [c.req.param("slug")],
  );
  if (!rows[0]) return fail("product not found", 404);
  const product = rows[0];
  const [images, units, reviews] = await Promise.all([
    pool.query(`select url, alt from product_images where product_id = $1 order by sort_order`, [product.id]),
    pool.query(
      `select status, count(*)::int n from product_units where product_id = $1 group by status`,
      [product.id],
    ),
    pool.query(
      `select r.rating, r.body, r.created_at, u.full_name
       from reviews r join users u on u.id = r.user_id
       where r.product_id = $1 order by r.created_at desc limit 20`,
      [product.id],
    ),
  ]);
  return c.json({
    product,
    images: images.rows,
    units: units.rows,
    reviews: reviews.rows,
  });
});

api.get("/products/:slug/availability", async (c) => {
  const r = rangeSchema.safeParse({ start: c.req.query("start"), end: c.req.query("end") });
  if (!r.success) return fail("start and end (YYYY-MM-DD) are required");
  const w = rentalWindow(r.data.start, r.data.end);
  const { rows } = await pool.query(
    `select p.id from products p where p.slug = $1 and p.is_active`,
    [c.req.param("slug")],
  );
  if (!rows[0]) return fail("product not found", 404);
  const { rows: units } = await pool.query(
    `select pu.id, pu.serial_number
     from product_units pu
     where pu.product_id = $1 and pu.status in ('available','rented')
       and ${rangeWhere.replaceAll("$LO", "$2").replaceAll("$HI", "$3")}
     order by pu.serial_number`,
    [rows[0].id, w.lo, w.hi],
  );
  return c.json({
    days: w.days,
    product_id: rows[0].id,
    available_units: units.length,
    unit_ids: units.map((u) => u.id),
  });
});

const quoteSchema = rangeSchema.and(
  z.object({
    items: z.array(z.object({ product_id: z.string().uuid() })).min(1).max(20),
    fulfilment: z.enum(["pickup", "delivery"]).default("pickup"),
    coupon_code: z.string().trim().max(40).optional(),
    city: z.string().trim().max(80).optional(),
  }),
);

api.post("/quote", async (c) => {
  const parsed = quoteSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "invalid request");
  const { items, start, end, fulfilment, coupon_code, city } = parsed.data;
  const w = rentalWindow(start, end);

  const ids = [...new Set(items.map((i) => i.product_id))];
  const { rows: products } = await pool.query(
    `select id, name, daily_price_paise, deposit_paise from products
     where id = any($1::uuid[]) and is_active`,
    [ids],
  );
  if (products.length !== ids.length) return fail("one or more products are unavailable");

  const byId = new Map(products.map((p) => [p.id, p]));
  const lines = items.map((item) => {
    const p = byId.get(item.product_id)!;
    return {
      product_id: p.id,
      name: p.name,
      qty: 1,
      daily_price_paise: p.daily_price_paise,
      line_total_paise: p.daily_price_paise * w.days,
      deposit_paise: p.deposit_paise,
    };
  });

  const subtotal = lines.reduce((s, l) => s + l.line_total_paise, 0);
  const deposit = lines.reduce((s, l) => s + l.deposit_paise, 0);

  const { rows: rules } = await pool.query(
    `select kind, rule from pricing_rules where active`,
  );
  const surgeRule = rules.find((r) => r.kind === "weekend_surge_percent");
  const surgePct = Number(surgeRule?.rule?.percent ?? 0);
  const weekendBase = lines.reduce((s, l) => s + l.daily_price_paise * w.weekendDays, 0);
  const weekendSurge = paise((weekendBase * surgePct) / 100);

  const multiRule = rules.find(
    (r) => r.kind === "multiday_discount" && w.days >= Number(r.rule?.min_days ?? 3),
  );
  const multidayDiscount = paise(
    (subtotal * Number(multiRule?.rule?.percent ?? 0)) / 100,
  );

  let couponDiscount = 0;
  let couponId: string | null = null;
  if (coupon_code) {
    const { rows: coupons } = await pool.query(
      `select id, type, value, min_order_paise, max_discount_paise, max_uses, uses_count
       from coupons
       where upper(code) = upper($1) and active
         and starts_at <= now() and (ends_at is null or ends_at > now())`,
      [coupon_code],
    );
    const coupon = coupons[0];
    if (!coupon) return fail("coupon is not valid");
    if (coupon.max_uses !== null && coupon.uses_count >= coupon.max_uses)
      return fail("coupon has been fully redeemed");
    if (subtotal < coupon.min_order_paise) return fail("order does not meet coupon minimum");
    couponDiscount =
      coupon.type === "percent"
        ? paise((subtotal * coupon.value) / 100)
        : coupon.value;
    if (coupon.max_discount_paise !== null)
      couponDiscount = Math.min(couponDiscount, coupon.max_discount_paise);
    couponDiscount = Math.min(couponDiscount, subtotal);
    couponId = coupon.id;
  }

  let deliveryFee = 0;
  if (fulfilment === "delivery") {
    const feeRule = rules.find(
      (r) => r.kind === "delivery_fee" && (!r.rule?.city || r.rule.city === city),
    );
    deliveryFee = Number(feeRule?.rule?.fee_paise ?? 0);
  }

  const discount = multidayDiscount + couponDiscount;
  const total = Math.max(0, subtotal + weekendSurge + deliveryFee - discount);

  return c.json({
    days: w.days,
    lines,
    subtotal_paise: subtotal,
    weekend_surge_paise: weekendSurge,
    multiday_discount_paise: multidayDiscount,
    coupon_discount_paise: couponDiscount,
    coupon_id: couponId,
    delivery_fee_paise: deliveryFee,
    deposit_paise: deposit,
    total_paise: total,
    available: true,
  });
});

app.route("/v1", api);

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: { code: "INTERNAL", message: "Something went wrong" } }, 500);
});

export default app;
