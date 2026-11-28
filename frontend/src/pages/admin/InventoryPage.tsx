import { useEffect, useState } from 'react';
import { AlertCircle, ArrowUpDown, History, PackageCheck, Warehouse } from 'lucide-react';
import { api } from '../../lib/api';
import { formatCurrency, formatDateTime, formatQuantity } from '../../lib/format';
import type { AdminProduct, StockHistoryEntry } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { StockAdjustModal } from '../../components/admin/StockAdjustModal';
import { useToast } from '../../components/ui/Toast';

interface InventoryItem extends AdminProduct {
  stockCostValue: number;
  stockRetailValue: number;
  stockStatus: 'OUT_OF_STOCK' | 'LOW_STOCK' | 'IN_STOCK';
}

interface InventorySummaryResponse {
  summary: {
    totalProducts: number;
    totalCostValue: number;
    totalRetailValue: number;
    lowStockCount: number;
    outOfStockCount: number;
  };
  lowStockAlerts: AdminProduct[];
  outOfStockAlerts: AdminProduct[];
  items: InventoryItem[];
}

export function InventoryPage({ currencySymbol = '₹' }: { currencySymbol?: string }) {
  const { showToast } = useToast();
  const [data, setData] = useState<InventorySummaryResponse | null>(null);
  const [history, setHistory] = useState<StockHistoryEntry[]>([]);
  const [tab, setTab] = useState<'levels' | 'history'>('levels');
  const [loading, setLoading] = useState(true);
  const [adjustTarget, setAdjustTarget] = useState<AdminProduct | null>(null);

  async function loadAll() {
    setLoading(true);
    try {
      const [sumRes, histRes] = await Promise.all([
        api.get<InventorySummaryResponse>('/api/inventory/summary'),
        api.get<{ history: StockHistoryEntry[] }>('/api/inventory/history?limit=100'),
      ]);
      setData(sumRes);
      setHistory(histRes.history);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load inventory.', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  if (loading || !data) {
    return (
      <div className="rounded-3xl bg-white border border-emerald-100 p-10 text-center text-xs text-slate-500">
        Loading inventory and stock history...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-3xl bg-white border border-emerald-100 p-5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase">
            <span>Stock Cost Value</span>
            <Warehouse className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">
            {formatCurrency(data.summary.totalCostValue, currencySymbol)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Retail: {formatCurrency(data.summary.totalRetailValue, currencySymbol)}
          </p>
        </div>
        <div className="rounded-3xl bg-white border border-emerald-100 p-5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase">
            <span>Active SKUs</span>
            <PackageCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">
            {data.summary.totalProducts}
          </div>
          <p className="text-xs text-slate-500 mt-1">Tracked in real time</p>
        </div>
        <div className="rounded-3xl bg-amber-50/70 border border-amber-200 p-5">
          <div className="flex items-center justify-between text-xs font-bold text-amber-800 uppercase">
            <span>Low Stock Alerts</span>
            <AlertCircle className="w-4 h-4 text-amber-700" />
          </div>
          <div className="text-2xl font-extrabold text-amber-950 mt-2">
            {data.summary.lowStockCount}
          </div>
          <p className="text-xs text-amber-800 mt-1">At or below minimum alert</p>
        </div>
        <div className="rounded-3xl bg-red-50/70 border border-red-200 p-5">
          <div className="flex items-center justify-between text-xs font-bold text-red-800 uppercase">
            <span>Out of Stock</span>
            <AlertCircle className="w-4 h-4 text-red-700" />
          </div>
          <div className="text-2xl font-extrabold text-red-950 mt-2">
            {data.summary.outOfStockCount}
          </div>
          <p className="text-xs text-red-800 mt-1">Blocked from ordering</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('levels')}
          className={`rounded-full px-5 py-2 text-xs font-bold transition-colors cursor-pointer ${
            tab === 'levels'
              ? 'bg-emerald-700 text-white'
              : 'bg-white border border-emerald-100 text-slate-700 hover:bg-emerald-50'
          }`}
        >
          Current Stock Levels ({data.items.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-bold transition-colors cursor-pointer ${
            tab === 'history'
              ? 'bg-emerald-700 text-white'
              : 'bg-white border border-emerald-100 text-slate-700 hover:bg-emerald-50'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Stock Movement History ({history.length})
        </button>
      </div>

      {tab === 'levels' ? (
        <div className="rounded-3xl bg-white border border-emerald-100 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-emerald-50/60 text-xs font-bold text-emerald-950 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Product</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5 text-right">Available</th>
                  <th className="px-5 py-3.5 text-right">Min Alert</th>
                  <th className="px-5 py-3.5 text-right">Cost Value</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-emerald-50/25">
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-900">{item.name}</div>
                      <div className="text-xs text-slate-500">{item.brand}</div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">{item.category}</td>
                    <td className="px-5 py-3.5 text-right font-bold text-slate-900">
                      {formatQuantity(item.availableQuantity)} {item.unit}
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs text-slate-500">
                      {formatQuantity(item.minStockAlert)} {item.unit}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold text-emerald-900">
                      {formatCurrency(item.stockCostValue, currencySymbol)}
                    </td>
                    <td className="px-5 py-3.5">
                      {item.stockStatus === 'OUT_OF_STOCK' ? (
                        <Badge tone="red">Out of Stock</Badge>
                      ) : item.stockStatus === 'LOW_STOCK' ? (
                        <Badge tone="amber">Low Stock</Badge>
                      ) : (
                        <Badge tone="green">In Stock</Badge>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setAdjustTarget(item)}
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-100 hover:bg-emerald-700 text-emerald-950 hover:text-white px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <ArrowUpDown className="w-3.5 h-3.5" />
                        Adjust
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl bg-white border border-emerald-100 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-emerald-50/60 text-xs font-bold text-emerald-950 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Product</th>
                  <th className="px-5 py-3.5">Type</th>
                  <th className="px-5 py-3.5 text-right">Change</th>
                  <th className="px-5 py-3.5 text-right">Before → After</th>
                  <th className="px-5 py-3.5">Reason / Order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-xs text-slate-500">
                      No stock movement history recorded yet.
                    </td>
                  </tr>
                ) : (
                  history.map((h) => (
                    <tr key={h.id} className="hover:bg-emerald-50/25">
                      <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(h.createdAt)}
                      </td>
                      <td className="px-5 py-3 font-bold text-slate-900">
                        {h.product?.name ?? 'Deleted Product'}
                      </td>
                      <td className="px-5 py-3">
                        <Badge
                          tone={
                            h.quantityChange > 0
                              ? 'green'
                              : h.changeType === 'ORDER_CONFIRMED'
                                ? 'blue'
                                : 'amber'
                          }
                        >
                          {h.changeType.replace(/_/g, ' ')}
                        </Badge>
                      </td>
                      <td
                        className={`px-5 py-3 text-right font-bold ${
                          h.quantityChange > 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {h.quantityChange > 0 ? '+' : ''}
                        {formatQuantity(h.quantityChange)} {h.product?.unit ?? ''}
                      </td>
                      <td className="px-5 py-3 text-right text-xs text-slate-600">
                        {formatQuantity(h.previousQty)} → {formatQuantity(h.newQty)}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-600">
                        {h.reason}
                        {h.order?.orderNumber ? ` (${h.order.orderNumber})` : ''}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <StockAdjustModal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        product={adjustTarget}
        onUpdated={loadAll}
      />
    </div>
  );
}
