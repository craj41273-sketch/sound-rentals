import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { isoDate } from "./api";

export type CartItem = {
  product_id: string;
  slug: string;
  name: string;
  brand: string;
  daily_price_paise: number;
  deposit_paise: number;
  qty: number;
  available_units: number;
};

type CartState = {
  items: CartItem[];
  start: string;
  end: string;
  coupon: string;
};

type CartApi = CartState & {
  count: number;
  add: (item: Omit<CartItem, "qty">, qty: number) => void;
  setQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  setDates: (start: string, end: string) => void;
  setCoupon: (coupon: string) => void;
};

const KEY = "sr-cart-v1";

const initial = (): CartState => ({
  items: [],
  start: isoDate(1),
  end: isoDate(4),
  coupon: "",
});

function load(): CartState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initial();
    const parsed = JSON.parse(raw) as Partial<CartState>;
    return { ...initial(), ...parsed, items: Array.isArray(parsed.items) ? parsed.items : [] };
  } catch {
    return initial();
  }
}

const CartContext = createContext<CartApi | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CartState>(load);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  const value = useMemo<CartApi>(() => {
    const add: CartApi["add"] = (item, qty) =>
      setState((s) => {
        const existing = s.items.find((i) => i.product_id === item.product_id);
        if (existing) {
          return {
            ...s,
            items: s.items.map((i) =>
              i.product_id === item.product_id
                ? { ...i, qty: Math.min(i.available_units, i.qty + qty) }
                : i,
            ),
          };
        }
        return { ...s, items: [...s.items, { ...item, qty }] };
      });

    return {
      ...state,
      count: state.items.reduce((n, i) => n + i.qty, 0),
      add,
      setQty: (productId, qty) =>
        setState((s) => ({
          ...s,
          items: s.items.map((i) =>
            i.product_id === productId
              ? { ...i, qty: Math.max(1, Math.min(i.available_units, qty)) }
              : i,
          ),
        })),
      remove: (productId) =>
        setState((s) => ({ ...s, items: s.items.filter((i) => i.product_id !== productId) })),
      clear: () => setState((s) => ({ ...s, items: [], coupon: "" })),
      setDates: (start, end) => setState((s) => ({ ...s, start, end })),
      setCoupon: (coupon) => setState((s) => ({ ...s, coupon })),
    };
  }, [state]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartApi {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
