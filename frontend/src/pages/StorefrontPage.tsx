import { useEffect, useMemo, useState } from 'react';
import { Leaf, MapPin, MessageCircle, Phone, ShoppingBag, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { useCart } from '../lib/cart';
import { formatCurrency, normalizeWhatsAppDigits } from '../lib/format';
import type { Product, ShopPublicSettings } from '../types';
import { StorefrontHeader } from '../components/storefront/StorefrontHeader';
import { ProductCard } from '../components/storefront/ProductCard';
import { CartDrawer } from '../components/storefront/CartDrawer';

export function StorefrontPage() {
  const { items, subtotal, syncWithCatalog } = useCart();

  const [loading, setLoading] = useState(true);
  const [shop, setShop] = useState<ShopPublicSettings>({
    shopName: 'GreenBasket Smart Grocery',
    tagline: 'Fresh groceries, honest prices, direct from our store',
    whatsappNumber: '',
    phone: '',
    address: '',
    currencySymbol: '₹',
    liveWebsiteUrl: '',
  });
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Array<{ name: string; count: number }>>([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get<{
        shop: ShopPublicSettings;
        categories: Array<{ name: string; count: number }>;
        products: Product[];
      }>('/api/storefront/init')
      .then((data) => {
        if (!active) return;
        setShop(data.shop);
        setCategories(data.categories);
        setProducts(data.products);
        syncWithCatalog(data.products);
      })
      .catch(() => {
        // Error state handled gracefully via empty catalog view
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (inStockOnly && p.availableQuantity <= 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, search, inStockOnly]);

  const waDigits = normalizeWhatsAppDigits(shop.whatsappNumber);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6FAF6]">
      <StorefrontHeader
        shop={shop}
        search={search}
        onSearchChange={setSearch}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8 pb-24 sm:pb-12">
        {/* Hero Banner */}
        <section className="rounded-3xl bg-gradient-to-br from-emerald-800 via-emerald-700 to-emerald-600 text-white p-6 sm:p-10 shadow-lg relative overflow-hidden">
          <div className="max-w-2xl space-y-4 relative z-10">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-xs px-3 py-1 text-xs font-semibold text-emerald-50">
              <Sparkles className="w-3.5 h-3.5" />
              Fresh Daily Stock • Instant WhatsApp Ordering
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {shop.shopName}
            </h2>
            <p className="text-emerald-50/90 text-sm sm:text-base max-w-xl">
              {shop.tagline}. Browse real-time store inventory, build your cart, and send your order directly on WhatsApp in one tap.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="#catalog"
                className="rounded-full bg-white text-emerald-900 font-bold px-5 py-2.5 text-sm shadow-sm hover:bg-emerald-50 transition-colors"
              >
                Browse Groceries
              </a>
              {waDigits && (
                <a
                  href={`https://wa.me/${waDigits}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-emerald-950/35 hover:bg-emerald-950/50 border border-white/25 text-white font-semibold px-5 py-2.5 text-sm transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Message Shop
                </a>
              )}
            </div>
          </div>
          <Leaf className="w-56 h-56 text-white/10 absolute -right-10 -bottom-10 rotate-12 pointer-events-none" />
        </section>

        {/* Category Filter Strip */}
        <section id="catalog" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 max-w-full">
              <button
                type="button"
                onClick={() => setSelectedCategory('All')}
                className={`rounded-full px-4 py-2 text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  selectedCategory === 'All'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-emerald-100 hover:bg-emerald-50'
                }`}
              >
                All ({products.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => setSelectedCategory(cat.name)}
                  className={`rounded-full px-4 py-2 text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    selectedCategory === cat.name
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-white text-slate-700 border border-emerald-100 hover:bg-emerald-50'
                  }`}
                >
                  {cat.name} ({cat.count})
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="rounded border-emerald-300 text-emerald-700 focus:ring-emerald-600"
              />
              In stock only
            </label>
          </div>

          {/* Product Grid */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-72 rounded-3xl bg-white border border-emerald-100 animate-pulse"
                />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-3xl bg-white border border-emerald-100 p-12 text-center space-y-2">
              <ShoppingBag className="w-10 h-10 text-emerald-600/40 mx-auto" />
              <h3 className="font-bold text-slate-800">No products found</h3>
              <p className="text-sm text-slate-500">
                {products.length === 0
                  ? 'The store catalog has not been populated yet. Add products from the Admin Panel.'
                  : 'Try adjusting your search or category filter.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  currencySymbol={shop.currencySymbol}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Mobile floating Cart bar */}
      {items.length > 0 && (
        <div className="sm:hidden fixed bottom-4 inset-x-4 z-40">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="w-full rounded-full bg-emerald-800 text-white px-5 py-3.5 shadow-xl flex items-center justify-between font-bold text-sm"
          >
            <span className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              {items.length} {items.length === 1 ? 'item' : 'items'} in Cart
            </span>
            <span>{formatCurrency(subtotal, shop.currencySymbol)} • Checkout →</span>
          </button>
        </div>
      )}

      <footer className="bg-white border-t border-emerald-100 py-8 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="space-y-1">
            <div className="font-bold text-slate-800 text-sm">{shop.shopName}</div>
            <div className="flex flex-wrap items-center gap-4">
              {shop.address && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                  {shop.address}
                </span>
              )}
              {shop.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-emerald-700" />
                  {shop.phone}
                </span>
              )}
            </div>
          </div>
          <div>© {new Date().getFullYear()} {shop.shopName}. Built for fast local grocery ordering.</div>
        </div>
      </footer>

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} shop={shop} />
    </div>
  );
}
