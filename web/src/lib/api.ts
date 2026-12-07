const BASE = (
  import.meta.env.VITE_API_BASE_URL ??
  "https://br-spring-water-bi43crwp-api.compute.c-5.ap-southeast-1.aws.neon.tech/v1"
).replace(/\/$/, "");

export type ProductSummary = {
  id: string;
  slug: string;
  name: string;
  power_watts: number | null;
  daily_price_paise: number;
  deposit_paise: number;
  specs: Record<string, unknown>;
  brand: string;
  brand_slug: string;
  category: string;
  category_slug: string;
  available_units: number;
  rentals: number;
};

export type ProductDetail = {
  product: ProductSummary & {
    description: string;
    whats_in_box: string[];
    replacement_cost_paise: number;
  };
  images: { url: string; alt: string }[];
  units: { status: string; n: number }[];
  reviews: { rating: number; body: string | null; created_at: string; full_name: string }[];
};

export type QuoteLine = {
  product_id: string;
  name: string;
  qty: number;
  daily_price_paise: number;
  line_total_paise: number;
  deposit_paise: number;
};

export type Quote = {
  days: number;
  lines: QuoteLine[];
  subtotal_paise: number;
  weekend_surge_paise: number;
  multiday_discount_paise: number;
  coupon_discount_paise: number;
  delivery_fee_paise: number;
  deposit_paise: number;
  total_paise: number;
  available: boolean;
};

type ApiError = { error?: { message?: string } };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as ApiError;
    throw new Error(body.error?.message ?? `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export const api = {
  catalog(params: URLSearchParams) {
    return request<{ items: ProductSummary[]; total: number; page: number; limit: number }>(
      `/catalog?${params.toString()}`,
    );
  },
  categories() {
    return request<{ items: { id: string; name: string; slug: string; products: number }[] }>(
      "/categories",
    );
  },
  brands() {
    return request<{ items: { id: string; name: string; slug: string }[] }>("/brands");
  },
  product(slug: string) {
    return request<ProductDetail>(`/products/${encodeURIComponent(slug)}`);
  },
  availability(slug: string, start: string, end: string) {
    return request<{ days: number; available_units: number; unit_ids: string[] }>(
      `/products/${encodeURIComponent(slug)}/availability?start=${start}&end=${end}`,
    );
  },
  quote(body: {
    items: { product_id: string }[];
    start: string;
    end: string;
    fulfilment: "pickup" | "delivery";
    coupon_code?: string;
    city?: string;
  }) {
    return request<Quote>("/quote", { method: "POST", body: JSON.stringify(body) });
  },
};

export function money(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

export function isoDate(offsetDays = 0): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function fmtDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
