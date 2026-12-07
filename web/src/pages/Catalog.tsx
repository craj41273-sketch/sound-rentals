import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { Art, DateFields, EmptyState, ErrorNote, ProductCard, Skeleton } from "../components/ui";

const sorts = [
  ["price_asc", "Price: low to high"],
  ["price_desc", "Price: high to low"],
  ["power_desc", "Power: high to low"],
] as const;

export default function Catalog() {
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<"grid" | "list">("grid");
  const [term, setTerm] = useState(params.get("search") ?? "");

  const categories = useQuery({ queryKey: ["categories"], queryFn: api.categories });
  const brands = useQuery({ queryKey: ["brands"], queryFn: api.brands });

  const query = new URLSearchParams(params);
  const products = useQuery({
    queryKey: ["catalog", query.toString()],
    queryFn: () => api.catalog(query),
  });

  const set = (key: string, value: string | null) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });

  const start = params.get("start") ?? "";
  const end = params.get("end") ?? "";
  const hasFilters = [...params.keys()].length > 0;

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-amber">Catalogue</p>
          <h1 className="mt-2 text-2xl font-semibold text-bone">Pro audio, ready to rent</h1>
          <p className="mt-1 text-sm text-mute">
            {products.data ? `${products.data.total} models` : "Loading gear…"} · per-unit
            availability
          </p>
        </div>
        <div className="flex rounded-full border border-white/12 p-1 text-xs">
          {(["grid", "list"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`rounded-full px-3 py-1.5 capitalize ${
                view === v ? "bg-amber text-ink" : "text-mute hover:text-bone"
              }`}
              aria-pressed={view === v}
            >
              {v}
            </button>
          ))}
        </div>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              set("search", term.trim() || null);
            }}
            className="flex gap-2"
          >
            <input
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Search gear or brand"
              aria-label="Search gear"
              className="min-w-0 flex-1 rounded-xl border border-white/12 bg-ink-3 px-3 py-2.5 text-sm"
            />
            <button className="rounded-xl bg-white/10 px-3 text-sm hover:bg-white/15" type="submit">
              Go
            </button>
          </form>

          <DateFields
            start={start}
            end={end}
            onChange={(s, e) => {
              setParams((prev) => {
                const next = new URLSearchParams(prev);
                next.set("start", s);
                next.set("end", e);
                return next;
              });
            }}
          />

          <label className="block">
            <span className="mb-1 block text-[11px] uppercase tracking-[0.14em] text-mute">
              Category
            </span>
            <select
              value={params.get("category") ?? ""}
              onChange={(e) => set("category", e.target.value || null)}
              className="w-full rounded-xl border border-white/12 bg-ink-3 px-3 py-2.5 text-sm"
            >
              <option value="">All categories</option>
              {categories.data?.items.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] uppercase tracking-[0.14em] text-mute">
              Brand
            </span>
            <select
              value={params.get("brand") ?? ""}
              onChange={(e) => set("brand", e.target.value || null)}
              className="w-full rounded-xl border border-white/12 bg-ink-3 px-3 py-2.5 text-sm"
            >
              <option value="">All brands</option>
              {brands.data?.items.map((b) => (
                <option key={b.id} value={b.slug}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-[11px] uppercase tracking-[0.14em] text-mute">
                Max ₹/day
              </span>
              <input
                type="number"
                min={0}
                value={params.get("max_price") ?? ""}
                onChange={(e) => set("max_price", e.target.value || null)}
                className="w-full rounded-xl border border-white/12 bg-ink-3 px-3 py-2.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] uppercase tracking-[0.14em] text-mute">
                Min watts
              </span>
              <input
                type="number"
                min={0}
                step={100}
                value={params.get("min_power") ?? ""}
                onChange={(e) => set("min_power", e.target.value || null)}
                className="w-full rounded-xl border border-white/12 bg-ink-3 px-3 py-2.5 text-sm"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-[11px] uppercase tracking-[0.14em] text-mute">
              Sort
            </span>
            <select
              value={params.get("sort") ?? "price_asc"}
              onChange={(e) => set("sort", e.target.value)}
              className="w-full rounded-xl border border-white/12 bg-ink-3 px-3 py-2.5 text-sm"
            >
              {sorts.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>

          {hasFilters ? (
            <button
              onClick={() => setParams(new URLSearchParams())}
              className="text-xs text-amber hover:underline"
            >
              Clear all filters
            </button>
          ) : null}
        </aside>

        <section>
          {products.isError ? (
            <ErrorNote>Could not load the catalogue. Please retry in a moment.</ErrorNote>
          ) : null}

          {products.isPending ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-72" />
              ))}
            </div>
          ) : products.data?.items.length === 0 ? (
            <EmptyState
              title="No gear matches those filters"
              body="Try widening the dates, clearing the price cap, or searching for a brand like JBL, QSC or Shure."
            />
          ) : view === "grid" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {products.data?.items.map((p) => (
                <ProductCard key={p.id} p={p} start={start} end={end} />
              ))}
            </div>
          ) : (
            <ul className="divide-y divide-white/8 rounded-2xl border border-white/10">
              {products.data?.items.map((p) => (
                <li key={p.id}>
                  <Link
                    to={`/product/${p.slug}`}
                    className="flex items-center gap-4 p-4 transition hover:bg-white/4"
                  >
                    <Art name={p.name} className="h-16 w-20 shrink-0 rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-bone">{p.name}</p>
                      <p className="mt-0.5 text-xs text-mute">
                        {p.brand} · {p.category}
                        {p.power_watts ? ` · ${p.power_watts} W` : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-amber">
                        {new Intl.NumberFormat("en-IN", {
                          style: "currency",
                          currency: "INR",
                          maximumFractionDigits: 0,
                        }).format(p.daily_price_paise / 100)}
                        <span className="text-xs font-normal text-mute"> / day</span>
                      </p>
                      <p className="text-[11px] text-mute">{p.available_units} free</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
