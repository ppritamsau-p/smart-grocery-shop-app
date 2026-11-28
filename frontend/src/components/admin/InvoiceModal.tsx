import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { api, downloadAuthenticatedFile } from '../../lib/api';
import { formatCurrency, formatDateTime, formatQuantity } from '../../lib/format';
import type { Order, OrderStatus, PaymentStatus, ShopPublicSettings } from '../../types';
import { Modal } from '../ui/Modal';
import { OrderSourceBadge, OrderStatusBadge, PaymentStatusBadge } from '../ui/Badge';
import { useToast } from '../ui/Toast';

const ORDER_FLOW: Array<{ status: OrderStatus; label: string }> = [
  { status: 'NEW', label: 'New' },
  { status: 'CONFIRMED', label: 'Confirm Order' },
  { status: 'PREPARING', label: 'Preparing' },
  { status: 'READY_FOR_DELIVERY', label: 'Ready for Delivery' },
  { status: 'DELIVERED', label: 'Delivered' },
  { status: 'CANCELLED', label: 'Cancel' },
];

export function InvoiceModal({
  open,
  onClose,
  order,
  shop,
  onUpdated,
}: {
  open: boolean;
  onClose: () => void;
  order: Order | null;
  shop: ShopPublicSettings;
  onUpdated: (updated: Order) => void;
}) {
  const { showToast } = useToast();
  const [discount, setDiscount] = useState('0');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('PENDING');
  const [paymentMethod, setPaymentMethod] = useState('Cash on Delivery');
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (order) {
      setDiscount(String(order.discount));
      setPaymentStatus(order.paymentStatus);
      setPaymentMethod(order.paymentMethod);
    }
  }, [order]);

  if (!order) return null;

  async function handleStatusChange(nextStatus: OrderStatus) {
    if (!order) return;
    setUpdating(true);
    try {
      const res = await api.patch<{ order: Order }>(`/api/orders/${order.id}/status`, {
        status: nextStatus,
      });
      onUpdated(res.order);
      showToast(`Order marked as ${nextStatus.replace(/_/g, ' ')}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed.', 'error');
    } finally {
      setUpdating(false);
    }
  }

  async function handleBillingSave() {
    if (!order) return;
    setUpdating(true);
    try {
      const res = await api.patch<{ order: Order }>(`/api/orders/${order.id}/billing`, {
        discount: Number(discount) || 0,
        paymentStatus,
        paymentMethod,
      });
      onUpdated(res.order);
      showToast('Billing details saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update billing.', 'error');
    } finally {
      setUpdating(false);
    }
  }

  async function handlePdfDownload() {
    if (!order) return;
    try {
      await downloadAuthenticatedFile(
        `/api/orders/${order.id}/invoice/pdf`,
        `${order.invoiceNumber}.pdf`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'PDF download failed.', 'error');
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Order & Invoice — ${order.invoiceNumber}`}
      subtitle={`Order ${order.orderNumber} • Created ${formatDateTime(order.createdAt)}`}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-6">
        {/* Status Transitions */}
        <div className="no-print rounded-2xl bg-emerald-50/70 border border-emerald-100 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase text-emerald-950">Order Workflow</span>
            <div className="flex items-center gap-2">
              <OrderSourceBadge source={order.source} />
              <OrderStatusBadge status={order.status} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {ORDER_FLOW.map((step) => (
              <button
                key={step.status}
                type="button"
                disabled={updating || order.status === step.status}
                onClick={() => handleStatusChange(step.status)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                  order.status === step.status
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : step.status === 'CANCELLED'
                      ? 'bg-white text-red-700 border-red-200 hover:bg-red-50'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-100'
                } disabled:opacity-60`}
              >
                {step.label}
              </button>
            ))}
          </div>
          {order.status === 'NEW' && (
            <p className="text-[11px] text-amber-800 font-medium">
              Note: New orders have NOT deducted inventory yet. Clicking "Confirm Order" atomically deducts stock.
            </p>
          )}
        </div>

        {/* Printable Invoice Area */}
        <div
          id="printable-invoice"
          className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5"
        >
          <div className="flex flex-wrap justify-between items-start gap-4 border-b border-slate-200 pb-4">
            <div>
              <h3 className="text-xl font-extrabold text-emerald-900">{shop.shopName}</h3>
              {shop.address && <p className="text-xs text-slate-500 mt-0.5">{shop.address}</p>}
              {shop.phone && <p className="text-xs text-slate-500">Tel: {shop.phone}</p>}
            </div>
            <div className="text-right">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Tax / Retail Invoice
              </div>
              <div className="text-base font-extrabold text-slate-900">{order.invoiceNumber}</div>
              <div className="text-xs text-slate-500">Order: {order.orderNumber}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="font-bold text-slate-500 uppercase mb-1">Bill To</div>
              <div className="font-bold text-slate-900 text-sm">{order.customerName}</div>
              {order.customerPhone && <div className="text-slate-600">{order.customerPhone}</div>}
              {order.customerAddress && (
                <div className="text-slate-600 mt-0.5">{order.customerAddress}</div>
              )}
            </div>
            <div className="sm:text-right space-y-1">
              <div>
                <span className="text-slate-500">Date: </span>
                <span className="font-semibold text-slate-800">{formatDateTime(order.createdAt)}</span>
              </div>
              <div>
                <span className="text-slate-500">Payment: </span>
                <span className="font-semibold text-slate-800">{order.paymentMethod}</span>
              </div>
              <div className="inline-flex sm:justify-end">
                <PaymentStatusBadge status={order.paymentStatus} />
              </div>
            </div>
          </div>

          <table className="w-full text-left text-xs border-t border-b border-slate-200">
            <thead>
              <tr className="bg-emerald-50/70 text-emerald-950 font-bold uppercase">
                <th className="py-2.5 px-2">#</th>
                <th className="py-2.5 px-2">Item</th>
                <th className="py-2.5 px-2 text-right">Qty</th>
                <th className="py-2.5 px-2 text-right">Unit Price</th>
                <th className="py-2.5 px-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {order.items.map((item, idx) => (
                <tr key={item.id}>
                  <td className="py-2.5 px-2 text-slate-500">{idx + 1}</td>
                  <td className="py-2.5 px-2 font-semibold text-slate-900">
                    {item.productName}
                    {item.brand ? ` (${item.brand})` : ''}
                  </td>
                  <td className="py-2.5 px-2 text-right">
                    {formatQuantity(item.quantity)} {item.unit}
                  </td>
                  <td className="py-2.5 px-2 text-right">
                    {formatCurrency(item.unitPrice, shop.currencySymbol)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-bold text-slate-900">
                    {formatCurrency(item.lineTotal, shop.currencySymbol)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex flex-col items-end space-y-1 text-sm">
            <div className="flex justify-between w-56 text-slate-600">
              <span>Subtotal</span>
              <span>{formatCurrency(order.subtotal, shop.currencySymbol)}</span>
            </div>
            <div className="flex justify-between w-56 text-slate-600">
              <span>Discount</span>
              <span>- {formatCurrency(order.discount, shop.currencySymbol)}</span>
            </div>
            <div className="flex justify-between w-56 pt-2 border-t border-slate-200 font-extrabold text-base text-emerald-900">
              <span>Grand Total</span>
              <span>{formatCurrency(order.grandTotal, shop.currencySymbol)}</span>
            </div>
          </div>
        </div>

        {/* Billing Controls */}
        <div className="no-print rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
          <div className="text-xs font-bold uppercase text-slate-600">Update Billing & Payment</div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Discount</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Payment Status</label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="PENDING">Pending</option>
                <option value="PAID">Paid</option>
                <option value="PARTIAL">Partial</option>
                <option value="REFUNDED">Refunded</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Method</label>
              <input
                type="text"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <button
              type="button"
              disabled={updating}
              onClick={handleBillingSave}
              className="rounded-full bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-bold cursor-pointer"
            >
              Save Billing
            </button>
          </div>
        </div>

        {/* Invoice Print & PDF Download */}
        <div className="no-print flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handlePdfDownload}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2.5 text-xs font-bold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download PDF Invoice
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-full border border-emerald-700 text-emerald-900 bg-emerald-50 hover:bg-emerald-100 px-5 py-2.5 text-xs font-bold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print Invoice
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-700"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
