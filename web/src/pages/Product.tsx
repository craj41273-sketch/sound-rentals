import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, fmtDate, money } from "../lib/api";
import { useCart } from "../lib/cart";
import { Art, Badge, DateFields, ErrorNote, Skeleton } from "../components/ui";

export default function Product() {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const cart = useCart();
  const navigate = useNavigate();
  const [qty, setQty] = useState(1);

  const start = params.get("start") ?? cart.start;
  const end = params.get("end") ?? cart.end;

  const detail = useQuery({
    queryKey: ["product", slug],
    queryFn: () => api.product(slug),
    enabled: slug.length > 0,
  });

  const availability = useQuery({
    queryKey: ["availability", slug, start, end],
    queryFn: () => api.availability(slug, start, end),
    enabled: slug.length > 0 && Boolean(start && end && end >= start),
  });

  if (detail.isPending) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-10">
        <Skeleton className="h-8 w-48" />
        <div className="mt-6 grid gap-8 lg:grid-cols-2">
          <Skeleton className="aspect-[4/3]" />
          <div className="space-y-4">
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-24" />
            <Skeleton className="h-40" />
          </div>
        </div>
      </div>
    );
  }

  if (detail.isError || !detail.data) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16">
        <ErrorNote>We could not find that product.</ErrorNote>
        <Link to="/catalog" className="mt-6 inline-block text-sm text-amber hover:underline">
          Back to catalogue
        </Link>
      </div>
    );
  }

  const { product: p, reviews } = detail.data;
  const maxQty = Math.max(1, availability.data?.available_units ?? 1);
  const soldOut = availability.data?.available_units === 0;

  const addToCart = () => {
    cart.setDates(start, end);
    cart.add(
      {
        product_id: p.id,
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        daily_price_paise: p.daily_price_paise,
        deposit_paise: p.deposit_paise,
        available_units: Math.max(1, availability.data?.available_units ?? 1),
      },
      qty,
    );
    navigate("/cart");
  };

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <nav className="text-xs text-mute">
        <Link to="/catalog" className="hover:text-amber">
          Catalogue
        </Link>
        {" / "}
        <span>{p.category}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <Art name={p.name} className="aspect-[4/3] w-full rounded-2xl border border-white/8" />
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge>{p.brand}</Badge>
            <Badge>{p.category}</Badge>
            {p.power_watts ? <Badge>{p.power_watts} W</Badge> : null}
            <Badge>{money(p.deposit_paise)} deposit</Badge>
          </div>
        </div>

        <div>
          <h1 className="text-2xl font-semibold leading-tight text-bone sm:text-3xl">{p.name}</h1>
          <p className="mt-3 text-sm leading-relaxed text-mute">{p.description}</p>

          <div className="mt-5 flex items-end gap-2">
            <span className="text-3xl font-semibold text-amber">{money(p.daily_price_paise)}</span>
            <span className="pb-1 text-sm text-mute">/ day</span>
          </div>

          <div className="mt-6 rounded-2xl border border-white/10 bg-ink-2 p-4">
            <p className="text-sm font-medium text-bone">Check availability</p>
            <div className="mt-3">
              <DateFields
                start={start}
                end={end}
                onChange={(s, e) => cart.setDates(s, e)}
                compact
              />
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 text-sm">
              {availability.isPending ? (
                <span className="text-mute">Checking units…</span>
              ) : availability.isError ? (
                <span className="text-red-300">Could not check dates.</span>
              ) : soldOut ? (
                <span className="text-red-300">All units booked for these dates.</span>
              ) : (
                <span className="text-emerald-300">
                  {availability.data?.available_units} unit
                  {availability.data?.available_units === 1 ? "" : "s"} free ·{" "}
                  {availability.data?.days} days
                </span>
              )}
              <span className="text-xs text-mute">
                {start ? `${fmtDate(start)} → ${fmtDate(end)}` : ""}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 rounded-xl border border-white/12 px-3 py-2 text-sm">
              <span className="text-mute">Qty</span>
              <select
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className="bg-transparent text-bone outline-none"
              >
                {Array.from({ length: maxQty }).map((_, i) => (
                  <option key={i} value={i + 1} className="bg-ink-3">
                    {i + 1}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={addToCart}
              disabled={soldOut}
              className="flex-1 rounded-xl bg-amber px-5 py-3 text-sm font-semibold text-ink transition hover:bg-amber-2 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {soldOut ? "Unavailable for these dates" : "Add to cart"}
            </button>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-mute">
            {money(p.deposit_paise)} refundable deposit, released after return unless damage is
            reported. Late returns are billed per extra day.
          </p>

          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            <div>
              <h2 className="text-sm font-semibold text-bone">Specs</h2>
              <dl className="mt-2 divide-y divide-white/8 text-sm">
                {Object.entries(p.specs ?? {}).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-2">
                    <dt className="capitalize text-mute">{k.replaceAll("_", " ")}</dt>
                    <dd className="text-right text-bone">{String(v)}</dd>
                  </div>
                ))}
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-mute">Replacement value</dt>
                  <dd className="text-bone">{money(p.replacement_cost_paise)}</dd>
                </div>
              </dl>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-bone">What's in the box</h2>
              <ul className="mt-2 space-y-2 text-sm text-mute">
                {(p.whats_in_box ?? []).map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="text-amber">·</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      <section className="mt-14 border-t border-white/8 pt-8">
        <h2 className="text-lg font-semibold text-bone">
          Reviews {reviews.length ? `(${reviews.length})` : ""}
        </h2>
        {reviews.length === 0 ? (
          <p className="mt-2 text-sm text-mute">
            No reviews yet. Reviews open after a completed rental.
          </p>
        ) : (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {reviews.map((r) => (
              <li key={`${r.full_name}-${r.created_at}`} className="rounded-2xl border border-white/8 p-5">
                <p className="text-amber" aria-label={`${r.rating} out of 5`}>
                  {"★".repeat(r.rating)}
                  <span className="text-white/20">{"★".repeat(5 - r.rating)}</span>
                </p>
                <p className="mt-2 text-sm text-bone">{r.body}</p>
                <p className="mt-3 text-xs text-mute">{r.full_name}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
