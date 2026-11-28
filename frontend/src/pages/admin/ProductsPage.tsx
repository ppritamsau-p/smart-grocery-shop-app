import { useEffect, useState } from 'react';
import { ArrowUpDown, Edit3, Package, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { formatCurrency, formatQuantity, resolveImageUrl } from '../../lib/format';
import type { AdminProduct } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';
import { ProductModal } from '../../components/admin/ProductModal';
import { StockAdjustModal } from '../../components/admin/StockAdjustModal';

export function ProductsPage({ currencySymbol = '₹' }: { currencySymbol?: string }) {
  const { showToast } = useToast();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [stockFilter, setStockFilter] = useState<'all' | 'in' | 'low' | 'out'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null);
  const [stockProduct, setStockProduct] = useState<AdminProduct | null>(null);

  async function loadProducts() {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        includeInactive: 'true',
        stockStatus: stockFilter,
      });
      if (search.trim()) params.set('q', search.trim());
      if (categoryFilter !== 'All') params.set('category', categoryFilter);

      const res = await api.get<{ products: AdminProduct[]; categories: string[] }>(
        `/api/products?${params.toString()}`,
      );
      setProducts(res.products);
      setCategories(res.categories);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load products.', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, [categoryFilter, stockFilter]);

  async function handleDelete(product: AdminProduct) {
    if (!window.confirm(`Delete "${product.name}"? Past order invoices remain intact.`)) return;
    try {
      await api.delete(`/api/products/${product.id}`);
      showToast('Product deleted.', 'success');
      loadProducts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-3xl bg-white border border-emerald-100 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadProducts();
            }}
            className="relative flex-1 min-w-52 max-w-sm"
          >
            <Search className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, brand, category..."
              className="w-full rounded-full bg-emerald-50/60 border border-emerald-200 pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </form>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700"
          >
            <option value="All">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value as typeof stockFilter)}
            className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700"
          >
            <option value="all">All Stock Levels</option>
            <option value="in">In Stock</option>
            <option value="low">Low Stock Alert</option>
            <option value="out">Out of Stock</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingProduct(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2.5 text-xs font-bold shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
      </div>

      {/* Products Table */}
      <div className="rounded-3xl bg-white border border-emerald-100 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-emerald-50/60 text-xs font-bold text-emerald-950 uppercase">
              <tr>
                <th className="px-5 py-3.5">Product</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5 text-right">Purchase</th>
                <th className="px-5 py-3.5 text-right">Selling</th>
                <th className="px-5 py-3.5 text-right">Stock</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-xs text-slate-500">
                    Loading products...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-xs text-slate-500">
                    No products match your filters. Click "Add Product" to create one.
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const img = resolveImageUrl(p.imageUrl);
                  const out = p.availableQuantity <= 0;
                  const low = !out && p.availableQuantity <= p.minStockAlert;
                  return (
                    <tr key={p.id} className="hover:bg-emerald-50/25 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 overflow-hidden shrink-0 flex items-center justify-center">
                            {img ? (
                              <img src={img} alt={p.name} className="w-full h-full object-cover" />
                            ) : (
                              <Package className="w-5 h-5 text-emerald-700/40" />
                            )}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{p.name}</div>
                            <div className="text-xs text-slate-500">
                              {p.brand} • per {p.unit}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold text-slate-700">
                        {p.category}
                      </td>
                      <td className="px-5 py-3.5 text-right text-xs text-slate-600">
                        {formatCurrency(p.purchasePrice, currencySymbol)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-bold text-emerald-900">
                        {formatCurrency(p.sellingPrice, currencySymbol)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-slate-900">
                        {formatQuantity(p.availableQuantity)} {p.unit}
                        <div className="text-[11px] text-slate-400">
                          Alert ≤ {formatQuantity(p.minStockAlert)}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        {out ? (
                          <Badge tone="red">Out of Stock</Badge>
                        ) : low ? (
                          <Badge tone="amber">Low Stock</Badge>
                        ) : (
                          <Badge tone="green">In Stock</Badge>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setStockProduct(p)}
                            title="Increase / Decrease Stock"
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-900 px-3 py-1.5 text-xs font-bold cursor-pointer"
                          >
                            <ArrowUpDown className="w-3.5 h-3.5" />
                            Stock
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(p);
                              setModalOpen(true);
                            }}
                            title="Edit product & rates"
                            className="p-2 rounded-full text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p)}
                            title="Delete product"
                            className="p-2 rounded-full text-slate-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ProductModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        product={editingProduct}
        onSaved={loadProducts}
      />

      <StockAdjustModal
        open={Boolean(stockProduct)}
        onClose={() => setStockProduct(null)}
        product={stockProduct}
        onUpdated={loadProducts}
      />
    </div>
  );
}
