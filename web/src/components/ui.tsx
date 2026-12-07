import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { fmtDate, money, type ProductSummary } from "../lib/api";

export function Art({ name, className = "" }: { name: string; className?: string }) {
  const hue = name.split("").reduce((n, ch) => n + ch.charCodeAt(0), 0) % 360;
  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{
        background: `radial-gradient(120% 120% at 18% 8%, hsl(${hue} 32% 24%), #101014 62%)`,
      }}
      aria-hidden="true"
    >
      <div className="absolute left-1/2 top-1/2 h-[46%] w-[46%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/15" />
      <div className="absolute left-1/2 top-1/2 h-[24%] w-[24%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-black/30" />
      <div className="absolute left-1/2 top-1/2 h-[7%] w-[7%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/25" />
      <span className="absolute bottom-3 left-4 text-[10px] uppercase tracking-[0.2em] text-white/40">
        {name.split(" ").slice(0, 2).join(" ")}
      </span>
    </div>
  );
}

export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-bone/80">
      {children}
    </span>
  );
}

export function ProductCard({
  p,
  start,
  end,
}: {
  p: ProductSummary;
  start?: string;
  end?: string;
}) {
  return (
    <Link
      to={`/product/${p.slug}${start && end ? `?start=${start}&end=${end}` : ""}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-white/8 bg-ink-2 transition hover:-translate-y-0.5 hover:border-amber/40"
    >
      <Art name={p.name} className="aspect-[4/3] w-full" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.14em] text-mute">
          <span>{p.brand}</span>
          {p.power_watts ? <span>{p.power_watts} W</span> : null}
        </div>
        <h3 className="text-sm font-semibold leading-snug text-bone">{p.name}</h3>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div>
            <span className="text-lg font-semibold text-amber">{money(p.daily_price_paise)}</span>
            <span className="text-xs text-mute"> / day</span>
          </div>
          <span className="text-[11px] text-mute">
            {start && end ? `${p.available_units} free` : `${p.available_units} units`}
          </span>
        </div>
        <div className="text-[11px] text-mute">
          {money(p.deposit_paise)} refundable deposit
          {start && end ? ` · ${fmtDate(start)} → ${fmtDate(end)}` : ""}
        </div>
      </div>
    </Link>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-white/6 ${className}`} />;
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/12 px-6 py-16 text-center">
      <p className="text-base font-medium text-bone">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-mute">{body}</p>
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200">
      {children}
    </div>
  );
}

export function DateFields({
  start,
  end,
  onChange,
  compact = false,
}: {
  start: string;
  end: string;
  onChange: (start: string, end: string) => void;
  compact?: boolean;
}) {
  return (
    <div className={`grid gap-3 ${compact ? "grid-cols-2" : "sm:grid-cols-2"}`}>
      <label className="block">
        <span className="mb-1 block text-[11px] uppercase tracking-[0.14em] text-mute">Pickup</span>
        <input
          type="date"
          value={start}
          min={new Date().toISOString().slice(0, 10)}
          onChange={(e) => {
            const s = e.target.value;
            onChange(s, end < s ? s : end);
          }}
          className="w-full rounded-xl border border-white/12 bg-ink-3 px-3 py-2.5 text-sm text-bone"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-[11px] uppercase tracking-[0.14em] text-mute">Return</span>
        <input
          type="date"
          value={end}
          min={start}
          onChange={(e) => onChange(start, e.target.value)}
          className="w-full rounded-xl border border-white/12 bg-ink-3 px-3 py-2.5 text-sm text-bone"
        />
      </label>
    </div>
  );
}
