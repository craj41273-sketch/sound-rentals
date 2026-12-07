import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { api, money } from "../lib/api";
import { useCart } from "../lib/cart";
import { DateFields, EmptyState, ErrorNote, Skeleton } from "../components/ui";

export default function Cart() {
  const cart = useCart();
  const [couponDraft, setCouponDraft] = useState(cart.coupon);
  const [delivery, setDelivery] = useState(false);
  const [city, setCity] = useState("Mumbai");

  const items = cart.items.flatMap((i) =>
    Array.from({ length: i.qty }).map(() => ({ product_id: i.product_id })),
  );

  const quote = useQuery({
    queryKey: [
      "quote",
      JSON.stringify({ ids: items.map((i) => i.product_id), start: cart.start, end: cart.end, coupon: cart.coupon, delivery, city }),
    ],
    queryFn: () =>
      api.quote({
        items,
        start: cart.start,
        end: cart.end,
        fulfilment: delivery ? "delivery" : "pickup",
        coupon_code: cart.coupon || undefined,
        city,
      }),
    enabled: items.length > 0 && Boolean(cart.start && cart.end && cart.end >= cart.start),
    retry: false,
  });

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16">
        <h1 className="text-2xl font-semibold text-bone">Your cart</h1>
        <div className="mt-6">
          <EmptyState
            title="Nothing booked yet"
            body="Pick your dates on any product page and add gear to the cart. Availability is checked per physical unit."
          />
        </div>
        <Link
          to="/catalog"
          className="mt-6 inline-block rounded-full bg-amber px-5 py-2.5 text-sm font-semibold text-ink hover:bg-amber-2"
        >
          Browse the catalogue
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <h1 className="text-2xl font-semibold text-bone">Your cart</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <div className="rounded-2xl border border-white/10 bg-ink-2 p-4">
            <p className="text-sm font-medium text-bone">Rental window</p>
            <div className="mt-3 max-w-md">
              <DateFields start={cart.start} end={cart.end} onChange={cart.setDates} compact />
            </div>
          </div>

          <ul className="mt-4 divide-y divide-white/8 rounded-2xl border border-white/10">
            {cart.items.map((i) => (
              <li key={i.product_id} className="flex flex-wrap items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <Link to={`/product/${i.slug}`} className="text-sm font-medium text-bone hover:text-amber">
                    {i.name}
                  </Link>
                  <p className="mt-0.5 text-xs text-mute">
                    {i.brand} · {money(i.daily_price_paise)}/day · {money(i.deposit_paise)} deposit
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-mute" htmlFor={`qty-${i.product_id}`}>
                    Qty
                  </label>
                  <select
                    id={`qty-${i.product_id}`}
                    value={i.qty}
                    onChange={(e) => cart.setQty(i.product_id, Number(e.target.value))}
                    className="rounded-lg border border-white/12 bg-ink-3 px-2 py-1.5 text-sm"
                  >
                    {Array.from({ length: i.available_units }).map((_, n) => (
                      <option key={n} value={n + 1}>
                        {n + 1}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => cart.remove(i.product_id)}
                    className="rounded-lg border border-white/12 px-2.5 py-1.5 text-xs text-mute hover:border-red-400/40 hover:text-red-300"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-mute">
              <input
                type="radio"
                checked={!delivery}
                onChange={() => setDelivery(false)}
                name="fulfilment"
              />
              Self-pickup
            </label>
            <label className="flex items-center gap-2 text-sm text-mute">
              <input
                type="radio"
                checked={delivery}
                onChange={() => setDelivery(true)}
                name="fulfilment"
              />
              Delivery
            </label>
            {delivery ? (
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                aria-label="Delivery city"
                className="w-36 rounded-lg border border-white/12 bg-ink-3 px-3 py-1.5 text-sm"
              />
            ) : null}
          </div>
        </section>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-white/10 bg-ink-2 p-5">
            <h2 className="text-sm font-semibold text-bone">Price breakdown</h2>

            <div className="mt-4 flex gap-2">
              <input
                value={couponDraft}
                onChange={(e) => setCouponDraft(e.target.value)}
                placeholder="Coupon code"
                className="min-w-0 flex-1 rounded-lg border border-white/12 bg-ink-3 px-3 py-2 text-sm uppercase"
              />
              <button
                onClick={() => cart.setCoupon(couponDraft.trim().toUpperCase())}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm hover:border-amber/50"
              >
                Apply
              </button>
            </div>
            {cart.coupon ? (
              <button
                onClick={() => {
                  cart.setCoupon("");
                  setCouponDraft("");
                }}
                className="mt-2 text-[11px] text-amber hover:underline"
              >
                Clear {cart.coupon}
              </button>
            ) : null}

            {quote.isPending ? (
              <div className="mt-5 space-y-2">
                <Skeleton className="h-4" />
                <Skeleton className="h-4" />
                <Skeleton className="h-4" />
              </div>
            ) : quote.isError ? (
              <div className="mt-4">
                <ErrorNote>{quote.error.message}</ErrorNote>
                <p className="mt-2 text-[11px] text-mute">
                  Remove the coupon or adjust dates to continue.
                </p>
              </div>
            ) : quote.data ? (
              <dl className="mt-5 space-y-2 text-sm">
                <Row label={`Rental (${quote.data.days} days)`} value={money(quote.data.subtotal_paise)} />
                {quote.data.weekend_surge_paise > 0 ? (
                  <Row label="Weekend surge" value={money(quote.data.weekend_surge_paise)} />
                ) : null}
                {quote.data.multiday_discount_paise > 0 ? (
                  <Row
                    label="Multi-day discount"
                    value={`− ${money(quote.data.multiday_discount_paise)}`}
                    accent
                  />
                ) : null}
                {quote.data.coupon_discount_paise > 0 ? (
                  <Row
                    label="Coupon"
                    value={`− ${money(quote.data.coupon_discount_paise)}`}
                    accent
                  />
                ) : null}
                <Row label="Delivery" value={money(quote.data.delivery_fee_paise)} />
                <div className="mt-4 border-t border-white/10 pt-3">
                  <Row label="Payable now" value={money(quote.data.total_paise)} strong />
                  <Row label="Refundable deposit" value={money(quote.data.deposit_paise)} />
                </div>
              </dl>
            ) : null}

            <button
              disabled
              className="mt-5 w-full rounded-xl bg-amber px-5 py-3 text-sm font-semibold text-ink opacity-40"
              title="Online checkout is not enabled in this preview"
            >
              Proceed to checkout
            </button>
            <p className="mt-2 text-[11px] leading-relaxed text-mute">
              This preview prices the booking live against Neon. Sign-in and Razorpay checkout
              are the next release; nothing is charged.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  strong,
  accent,
}: {
  label: string;
  value: string;
  strong?: boolean;
  accent?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className={strong ? "text-bone" : "text-mute"}>{label}</dt>
      <dd className={`${strong ? "text-base font-semibold text-bone" : accent ? "text-emerald-300" : "text-bone"}`}>
        {value}
      </dd>
    </div>
  );
}
