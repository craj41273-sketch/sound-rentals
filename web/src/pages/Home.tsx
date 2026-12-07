import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { ProductCard, Skeleton } from "../components/ui";

const steps = [
  { n: "01", t: "Pick your dates", d: "Live per-unit availability. No double bookings, no waiting for a callback." },
  { n: "02", t: "Reserve the rig", d: "Transparent multi-day pricing, refundable deposit, GST invoice." },
  { n: "03", t: "Scan, set up, play", d: "Every unit carries a QR label. Scan at pickup to confirm condition and receipt." },
];

export default function Home() {
  const categories = useQuery({ queryKey: ["categories"], queryFn: api.categories });
  const featured = useQuery({
    queryKey: ["featured"],
    queryFn: () => api.catalog(new URLSearchParams({ sort: "price_desc", limit: "8" })),
  });

  return (
    <div>
      <section className="relative overflow-hidden border-b border-white/6">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              "radial-gradient(60% 70% at 78% 0%, rgba(240,160,60,0.18), transparent 60%), radial-gradient(50% 60% at 8% 100%, rgba(240,160,60,0.08), transparent 60%)",
          }}
        />
        <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-16 sm:pb-24 sm:pt-24">
          <p className="text-[11px] uppercase tracking-[0.3em] text-amber">
            Mumbai · per-unit booking
          </p>
          <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-[1.05] tracking-tight text-bone sm:text-6xl">
            Rent the rig.
            <br />
            Own the night.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-mute">
            PA systems, subwoofers, mixers, amps, microphones and DJ gear — booked by the
            actual unit, priced by the day, delivered or picked up.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to="/catalog"
              className="rounded-full bg-amber px-6 py-3 text-sm font-semibold text-ink transition hover:bg-amber-2"
            >
              Browse the catalogue
            </Link>
            <a
              href="#how"
              className="rounded-full border border-white/15 px-6 py-3 text-sm font-semibold text-bone transition hover:border-amber/60"
            >
              How rental works
            </a>
          </div>
          <dl className="mt-12 grid max-w-2xl grid-cols-2 gap-6 sm:grid-cols-4">
            {[
              [String(featured.data?.total ?? "—"), "gear models"],
              ["3", "day minimum"],
              ["₹0", "hidden fees"],
              ["24h", "support"],
            ].map(([v, k]) => (
              <div key={k}>
                <dt className="text-2xl font-semibold text-bone">{v}</dt>
                <dd className="text-[11px] uppercase tracking-[0.14em] text-mute">{k}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-xl font-semibold text-bone">Shop by category</h2>
          <Link to="/catalog" className="text-sm text-amber hover:underline">
            All gear
          </Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {categories.data?.items.map((c) => (
            <Link
              key={c.id}
              to={`/catalog?category=${c.slug}`}
              className="rounded-2xl border border-white/8 bg-ink-2 p-4 transition hover:border-amber/40"
            >
              <p className="text-sm font-medium text-bone">{c.name}</p>
              <p className="mt-1 text-[11px] text-mute">{c.products} models</p>
            </Link>
          ))}
          {categories.isPending
            ? Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-20" />)
            : null}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-14">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-xl font-semibold text-bone">Featured gear</h2>
          <Link to="/catalog?sort=price_desc" className="text-sm text-amber hover:underline">
            See all
          </Link>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featured.data?.items.map((p) => <ProductCard key={p.id} p={p} />)}
          {featured.isPending
            ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-72" />)
            : null}
        </div>
      </section>

      <section id="how" className="border-y border-white/6 bg-ink-2/60">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="text-xl font-semibold text-bone">How rental works</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            {steps.map((s) => (
              <div key={s.n} className="rounded-2xl border border-white/8 bg-ink p-6">
                <p className="text-[11px] tracking-[0.3em] text-amber">{s.n}</p>
                <h3 className="mt-3 text-base font-semibold text-bone">{s.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mute">{s.d}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-4">
            {[
              ["Tested every cycle", "Each unit is checked and cleaned between rentals."],
              ["Refundable deposits", "Deposit is released on return unless damage is reported."],
              ["GST invoice", "Business-ready invoices for every booking."],
              ["Late-night friendly", "Pickup slots that fit load-in and soundcheck."],
            ].map(([t, d]) => (
              <div key={t} className="rounded-xl border border-white/8 px-4 py-4">
                <p className="text-sm font-medium text-bone">{t}</p>
                <p className="mt-1 text-xs leading-relaxed text-mute">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="grid gap-6 lg:grid-cols-2">
          <blockquote className="rounded-2xl border border-white/8 bg-ink-2 p-7">
            <p className="text-lg leading-relaxed text-bone">
              “Two 18-inch subs and a QSC rig for a rooftop set. Booked in ten minutes,
              delivered by 4 pm, picked up the next morning.”
            </p>
            <footer className="mt-4 text-sm text-mute">Aditi — event producer, Bandra</footer>
          </blockquote>
          <div className="rounded-2xl border border-amber/25 bg-amber/8 p-7">
            <h3 className="text-base font-semibold text-bone">Booking with confidence</h3>
            <ul className="mt-4 space-y-3 text-sm text-mute">
              <li>Live availability is checked per physical unit, not per product.</li>
              <li>Deposits and late fees are calculated server-side, in rupees and paise.</li>
              <li>QR-labelled gear means the condition you receive is logged.</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
