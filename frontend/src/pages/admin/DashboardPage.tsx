import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ClipboardList,
  IndianRupee,
  Package,
  TrendingUp,
  Warehouse,
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatCurrency, formatDateTime, formatQuantity } from '../../lib/format';
import type { DashboardSummary } from '../../types';
import { OrderSourceBadge, OrderStatusBadge } from '../../components/ui/Badge';

export function DashboardPage({ currencySymbol = '₹' }: { currencySymbol?: string }) {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    api
      .get<DashboardSummary>('/api/dashboard')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 rounded-3xl bg-white border border-emerald-100 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-3xl bg-white border border-red-100 p-8 text-center text-sm text-red-700">
        Unable to load dashboard metrics. Please check backend connection.
      </div>
    );
  }

  const maxSale = Math.max(100, ...data.salesAnalytics.map((d) => d.sales));

  const kpis = [
    {
      label: "Today's Sales",
      value: formatCurrency(data.metrics.todaySales, currencySymbol),
      sub: `${data.metrics.todayOrdersCount} confirmed orders • Profit ${formatCurrency(data.metrics.todayProfit, currencySymbol)}`,
      icon: IndianRupee,
      tone: 'bg-emerald-700 text-white',
    },
    {
      label: 'Total Orders',
      value: String(data.metrics.totalOrders),
      sub: `${data.metrics.pendingConfirmationCount} awaiting confirmation`,
      icon: ClipboardList,
      tone: 'bg-emerald-100 text-emerald-900',
    },
    {
      label: 'Total Products',
      value: String(data.metrics.totalProducts),
      sub: `${data.metrics.lowStockCount} low stock • ${data.metrics.outOfStockCount} out of stock`,
      icon: Package,
      tone: 'bg-sky-100 text-sky-900',
    },
    {
      label: 'Inventory Value',
      value: formatCurrency(data.metrics.totalInventoryValue, currencySymbol),
      sub: `Retail value ${formatCurrency(data.metrics.totalInventoryRetailValue, currencySymbol)}`,
      icon: Warehouse,
      tone: 'bg-amber-100 text-amber-900',
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-3xl bg-white border border-emerald-100 p-5 shadow-2xs flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {kpi.label}
                </span>
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${kpi.tone}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <div>
                <div className="text-2xl font-extrabold text-slate-900">{kpi.value}</div>
                <p className="text-xs text-slate-500 mt-1">{kpi.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 14-Day Sales Analytics Chart */}
        <div className="lg:col-span-2 rounded-3xl bg-white border border-emerald-100 p-6 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-700" />
                14-Day Sales & Profit Analytics
              </h2>
              <p className="text-xs text-slate-500">Confirmed and delivered order revenue</p>
            </div>
            {hoverIdx !== null && data.salesAnalytics[hoverIdx] && (
              <div className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-950">
                {data.salesAnalytics[hoverIdx].date}:{' '}
                {formatCurrency(data.salesAnalytics[hoverIdx].sales, currencySymbol)} (Profit{' '}
                {formatCurrency(data.salesAnalytics[hoverIdx].profit, currencySymbol)})
              </div>
            )}
          </div>

          <div className="h-56 flex items-end gap-2 pt-4 pb-2 border-b border-slate-100">
            {data.salesAnalytics.map((day, idx) => {
              const heightPct = Math.max(4, Math.round((day.sales / maxSale) * 100));
              const profitPct = day.sales > 0 ? Math.max(2, Math.round((day.profit / maxSale) * 100)) : 0;
              return (
                <div
                  key={day.date}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                  className="flex-1 h-full flex flex-col justify-end items-center gap-1 group cursor-pointer"
                >
                  <div className="w-full max-w-8 flex-1 flex items-end relative">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className="w-full rounded-t-xl bg-emerald-200 group-hover:bg-emerald-300 transition-all relative overflow-hidden"
                    >
                      <div
                        style={{ height: `${Math.min(100, (profitPct / heightPct) * 100)}%` }}
                        className="absolute bottom-0 inset-x-0 bg-emerald-700 rounded-t-md"
                      />
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {day.date.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-emerald-200 inline-block" /> Total Sales
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-emerald-700 inline-block" /> Gross Profit
            </span>
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="rounded-3xl bg-white border border-emerald-100 p-6 shadow-2xs flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Low Stock Alerts
              </h2>
              <Link
                to="/admin/inventory"
                className="text-xs font-bold text-emerald-700 hover:underline inline-flex items-center gap-1"
              >
                Manage <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {data.lowStockAlerts.length === 0 ? (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-100 p-4 text-xs text-emerald-900">
                All active products are comfortably stocked above minimum alert thresholds.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {data.lowStockAlerts.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-xs font-bold text-slate-900 truncate">{item.name}</div>
                      <div className="text-[11px] text-slate-500">
                        Alert ≤ {formatQuantity(item.minStockAlert)} {item.unit}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold shrink-0 ${
                        item.availableQuantity <= 0
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {item.availableQuantity <= 0
                        ? 'Out of Stock'
                        : `${formatQuantity(item.availableQuantity)} ${item.unit}`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="rounded-3xl bg-white border border-emerald-100 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-slate-900">Recent Orders</h2>
            <p className="text-xs text-slate-500">Latest storefront, WhatsApp, and manual orders</p>
          </div>
          <Link
            to="/admin/orders"
            className="text-xs font-bold text-emerald-700 hover:underline inline-flex items-center gap-1"
          >
            All Orders <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-emerald-50/60 text-xs font-bold text-emerald-950 uppercase">
              <tr>
                <th className="px-5 py-3">Order</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Source</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Total</th>
                <th className="px-5 py-3 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recentOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    No orders recorded yet.
                  </td>
                </tr>
              ) : (
                data.recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-emerald-50/30 transition-colors">
                    <td className="px-5 py-3 font-bold text-slate-900">{order.orderNumber}</td>
                    <td className="px-5 py-3">
                      <div className="font-semibold text-slate-800">{order.customerName}</div>
                      {order.customerPhone && (
                        <div className="text-xs text-slate-500">{order.customerPhone}</div>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <OrderSourceBadge source={order.source} />
                    </td>
                    <td className="px-5 py-3">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-emerald-900">
                      {formatCurrency(order.grandTotal, currencySymbol)}
                    </td>
                    <td className="px-5 py-3 text-right text-xs text-slate-500">
                      {formatDateTime(order.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
