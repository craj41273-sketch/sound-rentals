import { useEffect } from "react";
import { Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { useCart } from "./lib/cart";
import Home from "./pages/Home";
import Catalog from "./pages/Catalog";
import Product from "./pages/Product";
import Cart from "./pages/Cart";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function Header() {
  const cart = useCart();
  return (
    <header className="sticky top-0 z-40 border-b border-white/8 bg-ink/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
        <Link to="/" className="text-sm font-semibold tracking-[0.18em] text-bone">
          SOUND<span className="text-amber">/</span>RENT
        </Link>
        <nav className="flex items-center gap-5 text-sm">
          <NavLink
            to="/catalog"
            className={({ isActive }) => (isActive ? "text-amber" : "text-mute hover:text-bone")}
          >
            Catalogue
          </NavLink>
          <Link to="/" className="hidden text-mute hover:text-bone sm:block"
            onClick={() => setTimeout(() => document.getElementById("how")?.scrollIntoView({ behavior: "smooth" }), 50)}>
            How it works
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden rounded-full border border-white/12 px-3 py-1 text-[11px] text-mute sm:block">
            Mumbai
          </span>
          <Link
            to="/cart"
            className="rounded-full bg-amber/15 px-3.5 py-1.5 text-sm font-medium text-amber hover:bg-amber/25"
          >
            Cart {cart.count > 0 ? `(${cart.count})` : ""}
          </Link>
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-16 border-t border-white/8">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:grid-cols-3">
        <div>
          <p className="text-sm font-semibold tracking-[0.18em] text-bone">
            SOUND<span className="text-amber">/</span>RENT
          </p>
          <p className="mt-3 max-w-xs text-xs leading-relaxed text-mute">
            Per-unit pro audio rental in Mumbai. Live availability, refundable deposits, GST
            invoices.
          </p>
        </div>
        <div className="text-xs text-mute">
          <p className="mb-2 text-[11px] uppercase tracking-[0.14em] text-bone/70">Rent</p>
          <ul className="space-y-1.5">
            <li><Link to="/catalog?category=pa-speakers" className="hover:text-amber">PA speakers</Link></li>
            <li><Link to="/catalog?category=subwoofers" className="hover:text-amber">Subwoofers</Link></li>
            <li><Link to="/catalog?category=microphones" className="hover:text-amber">Microphones</Link></li>
            <li><Link to="/catalog?category=dj-gear" className="hover:text-amber">DJ gear</Link></li>
          </ul>
        </div>
        <div className="text-xs text-mute">
          <p className="mb-2 text-[11px] uppercase tracking-[0.14em] text-bone/70">Company</p>
          <ul className="space-y-1.5">
            <li>GST invoice on every order</li>
            <li>Deposits refunded on return</li>
            <li>Mumbai delivery & pickup</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/8 px-5 py-4 text-center text-[11px] text-mute">
        © {new Date().getFullYear()} SoundRent. Prices in INR, inclusive of taxes where stated.
      </div>
    </footer>
  );
}

function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-5 py-24 text-center">
      <p className="text-[11px] uppercase tracking-[0.3em] text-amber">404</p>
      <h1 className="mt-3 text-2xl font-semibold text-bone">That page isn't on the rider</h1>
      <Link to="/" className="mt-6 inline-block text-sm text-amber hover:underline">
        Back to home
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollToTop />
      <Header />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/product/:slug" element={<Product />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
