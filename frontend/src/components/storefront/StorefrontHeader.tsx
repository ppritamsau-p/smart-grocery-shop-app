import { Search, ShoppingBag, ShieldCheck, MessageCircle } from 'lucide-react';
import { useCart } from '../../lib/cart';
import { formatCurrency, normalizeWhatsAppDigits } from '../../lib/format';
import type { ShopPublicSettings } from '../../types';
import { Link } from 'react-router-dom';

export function StorefrontHeader({
  shop,
  search,
  onSearchChange,
  onOpenCart,
}: {
  shop: ShopPublicSettings;
  search: string;
  onSearchChange: (val: string) => void;
  onOpenCart: () => void;
}) {
  const { items, subtotal } = useCart();
  const totalQtyLabel = items.length;
  const waDigits = normalizeWhatsAppDigits(shop.whatsappNumber);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-emerald-100 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center gap-3 justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shadow-sm">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-emerald-950 tracking-tight leading-none">
              {shop.shopName}
            </h1>
            <p className="text-xs text-slate-500 hidden sm:block mt-0.5">{shop.tagline}</p>
          </div>
        </div>

        {/* Search Input */}
        <div className="order-3 sm:order-2 w-full sm:w-auto sm:flex-1 sm:max-w-md">
          <div className="relative">
            <Search className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search rice, oil, sugar, brands..."
              className="w-full rounded-full bg-emerald-50/70 border border-emerald-200/80 pl-10 pr-4 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white transition-all"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="order-2 sm:order-3 flex items-center gap-2">
          {waDigits && (
            <a
              href={`https://wa.me/${waDigits}`}
              target="_blank"
              rel="noreferrer"
              className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-emerald-700" />
              Chat
            </a>
          )}

          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            title="Admin Dashboard"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <span className="hidden sm:inline">Admin</span>
          </Link>

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-sm font-semibold shadow-sm transition-all cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Cart</span>
            <span className="rounded-full bg-white text-emerald-900 px-2 py-0.5 text-xs font-bold">
              {totalQtyLabel}
            </span>
            {subtotal > 0 && (
              <span className="hidden sm:inline text-emerald-100 text-xs font-medium">
                • {formatCurrency(subtotal, shop.currencySymbol)}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
