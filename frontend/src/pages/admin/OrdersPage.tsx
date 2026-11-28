import { useEffect, useState } from 'react';
import { FileText, Plus, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { formatCurrency, formatDateTime } from '../../lib/format';
import type { Order, OrderStatus, ShopPublicSettings } from '../../types';
import { OrderSourceBadge, OrderStatusBadge, PaymentStatusBadge } from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';
import { ManualOrderModal } from '../../components/admin/ManualOrderModal';
import { InvoiceModal } from '../../components/admin/InvoiceModal';

const STATUS_TABS: Array<{ key: 'ALL' | OrderStatus; label: string }> = [
  { key: 'ALL', label: 'All' },
  { key: 'NEW', label: 'New' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'PREPARING', label: 'Preparing' },
  { key: 'READY_FOR_DELIVERY', label: 'Ready' },
  { key: 'DELIVERED', label: 'Delivered' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

export function OrdersPage({ shop }: { shop: ShopPublicSettings }) {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [search, setSearch] = useState('');

  const [manualOpen, setManualOpen] = useState(false);
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);

  async function loadOrders() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ status: statusFilter });
      if (search.trim()) params.set('q', search.trim());
      const res = await api.get<{ orders: Order[] }>(`/api/orders?${params.toString()}`);
      setOrders(res.orders);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load orders.', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, [statusFilter]);

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="rounded-3xl bg-white border border-emerald-100 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadOrders();
            }}
            className="relative flex-1 min-w-56 max-w-sm"
          >
            <Search className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order #, invoice #, customer..."
              className="w-full rounded-full bg-emerald-50/60 border border-emerald-200 pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </form>

          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2.5 text-xs font-bold shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Order / Parse WhatsApp
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setStatusFilter(t.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                statusFilter === t.key
                  ? 'bg-emerald-700 text-white'
                  : 'bg-emerald-50/70 text-slate-700 hover:bg-emerald-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Orders Table */}
      <div className="rounded-3xl bg-white border border-emerald-100 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-emerald-50/60 text-xs font-bold text-emerald-950 uppercase">
              <tr>
                <th className="px-5 py-3.5">Order / Invoice</th>
                <th className="px-5 py-3.5">Customer</th>
                <th className="px-5 py-3.5">Source</th>
                <th className="px-5 py-3.5">Order Status</th>
                <th className="px-5 py-3.5">Payment</th>
                <th className="px-5 py-3.5 text-right">Total</th>
                <th className="px-5 py-3.5 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-xs text-slate-500">
                    Loading orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-xs text-slate-500">
                    No orders found in this status.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="hover:bg-emerald-50/25 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-900">{order.orderNumber}</div>
                      <div className="text-[11px] text-slate-500">{order.invoiceNumber}</div>
                      <div className="text-[11px] text-slate-400">{formatDateTime(order.createdAt)}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{order.customerName}</div>
                      {order.customerPhone && (
                        <div className="text-xs text-slate-500">{order.customerPhone}</div>
                      )}
                      <div className="text-[11px] text-slate-400 truncate max-w-48">
                        {order.items.length} items
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <OrderSourceBadge source={order.source} />
                    </td>
                    <td className="px-5 py-3.5">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="px-5 py-3.5 space-y-1">
                      <PaymentStatusBadge status={order.paymentStatus} />
                      <div className="text-[11px] text-slate-500">{order.paymentMethod}</div>
                    </td>
                    <td className="px-5 py-3.5 text-right font-extrabold text-emerald-950">
                      {formatCurrency(order.grandTotal, shop.currencySymbol)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setActiveOrder(order)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 hover:bg-emerald-700 text-emerald-950 hover:text-white px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Manage / Invoice
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ManualOrderModal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        onCreated={loadOrders}
        currencySymbol={shop.currencySymbol}
      />

      <InvoiceModal
        open={Boolean(activeOrder)}
        onClose={() => setActiveOrder(null)}
        order={activeOrder}
        shop={shop}
        onUpdated={(updated) => {
          setActiveOrder(updated);
          setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
        }}
      />
    </div>
  );
}
