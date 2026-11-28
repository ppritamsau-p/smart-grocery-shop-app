import React, { useEffect, useState } from 'react';
import { MessageSquareCode, Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { formatCurrency } from '../../lib/format';
import type { AdminProduct, OrderSource, OrderStatus, PaymentStatus } from '../../types';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';

export function ManualOrderModal({
  open,
  onClose,
  onCreated,
  currencySymbol = '₹',
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  currencySymbol?: string;
}) {
  const { showToast } = useToast();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [saving, setSaving] = useState(false);

  const [whatsappPaste, setWhatsappPaste] = useState('');
  const [parsing, setParsing] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [source, setSource] = useState<OrderSource>('ADMIN_MANUAL');
  const [status, setStatus] = useState<OrderStatus>('CONFIRMED');
  const [paymentMethod, setPaymentMethod] = useState('Cash on Delivery');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('PENDING');
  const [discount, setDiscount] = useState('0');
  const [notes, setNotes] = useState('');
  const [selectedItems, setSelectedItems] = useState<
    Array<{ productId: string; quantity: number; unitPrice: number }>
  >([]);

  useEffect(() => {
    if (!open) return;
    api
      .get<{ products: AdminProduct[] }>('/api/products')
      .then((res) => setProducts(res.products))
      .catch(() => {});
  }, [open]);

  function addRow() {
    const first = products.find((p) => p.availableQuantity > 0);
    if (!first) {
      showToast('No in-stock products available.', 'error');
      return;
    }
    setSelectedItems((prev) => [
      ...prev,
      { productId: first.id, quantity: 1, unitPrice: first.sellingPrice },
    ]);
  }

  async function handleParseWhatsApp() {
    if (!whatsappPaste.trim()) return;
    setParsing(true);
    try {
      const res = await api.post<{
        parsed: {
          customerName: string;
          address: string;
          paymentMethod: string;
          matchedItems: Array<{ productId: string; quantity: number; unitPrice: number }>;
          unmatchedLines: string[];
        };
      }>('/api/orders/parse-whatsapp', { text: whatsappPaste });

      if (res.parsed.customerName) setCustomerName(res.parsed.customerName);
      if (res.parsed.address) setCustomerAddress(res.parsed.address);
      if (res.parsed.paymentMethod) setPaymentMethod(res.parsed.paymentMethod);
      setSource('WHATSAPP');
      setStatus('NEW'); // Keep unconfirmed by default when parsing WhatsApp message

      if (res.parsed.matchedItems.length > 0) {
        setSelectedItems(
          res.parsed.matchedItems.map((m) => ({
            productId: m.productId,
            quantity: m.quantity,
            unitPrice: m.unitPrice,
          })),
        );
      }

      if (res.parsed.unmatchedLines.length > 0) {
        showToast(
          `Matched ${res.parsed.matchedItems.length} items. Unmatched: ${res.parsed.unmatchedLines.join(', ')}`,
          'info',
        );
      } else {
        showToast(`Parsed ${res.parsed.matchedItems.length} items from WhatsApp message.`, 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to parse message.', 'error');
    } finally {
      setParsing(false);
    }
  }

  const subtotal = selectedItems.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
  const grandTotal = Math.max(0, subtotal - (Number(discount) || 0));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItems.length) {
      showToast('Add at least one product item.', 'error');
      return;
    }

    setSaving(true);
    try {
      await api.post('/api/orders', {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        source,
        status,
        paymentMethod,
        paymentStatus,
        discount: Number(discount) || 0,
        whatsappRawText: whatsappPaste.trim() || undefined,
        notes: notes.trim(),
        items: selectedItems,
      });
      showToast('Order created successfully.', 'success');
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
      setWhatsappPaste('');
      setSelectedItems([]);
      onCreated();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create order.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New Manual / WhatsApp Order Entry"
      subtitle="Enter walk-in, phone, or pasted WhatsApp orders. Stock reduces only when confirmed."
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* WhatsApp Message Parser */}
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-950 inline-flex items-center gap-1.5">
              <MessageSquareCode className="w-4 h-4 text-emerald-700" />
              Paste Customer WhatsApp Message (Optional Auto-Fill)
            </span>
            <button
              type="button"
              disabled={parsing || !whatsappPaste.trim()}
              onClick={handleParseWhatsApp}
              className="rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white px-3.5 py-1.5 text-xs font-bold cursor-pointer"
            >
              {parsing ? 'Parsing...' : 'Parse Message'}
            </button>
          </div>
          <textarea
            rows={3}
            value={whatsappPaste}
            onChange={(e) => setWhatsappPaste(e.target.value)}
            placeholder="Paste WhatsApp order text here to auto-fill products, customer name, and address..."
            className="w-full rounded-xl bg-white border border-emerald-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        {/* Customer Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Customer Name *</label>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">Address</label>
            <input
              type="text"
              value={customerAddress}
              onChange={(e) => setCustomerAddress(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        {/* Order Items */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase text-slate-600">Order Items</h3>
            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center gap-1 rounded-full bg-emerald-100 hover:bg-emerald-200 text-emerald-950 px-3.5 py-1.5 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Item
            </button>
          </div>

          {selectedItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
              Click "Add Item" or paste a WhatsApp message above.
            </div>
          ) : (
            <div className="space-y-2">
              {selectedItems.map((row, idx) => {
                const product = products.find((p) => p.id === row.productId);
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center rounded-2xl bg-slate-50 p-2.5 border border-slate-100"
                  >
                    <select
                      value={row.productId}
                      onChange={(e) => {
                        const p = products.find((x) => x.id === e.target.value);
                        setSelectedItems((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  productId: e.target.value,
                                  unitPrice: p ? p.sellingPrice : item.unitPrice,
                                }
                              : item,
                          ),
                        );
                      }}
                      className="col-span-6 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.availableQuantity} {p.unit} left)
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.001"
                      min="0.001"
                      value={row.quantity}
                      onChange={(e) =>
                        setSelectedItems((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, quantity: Number(e.target.value) || 0 } : item,
                          ),
                        )
                      }
                      className="col-span-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-right"
                    />
                    <div className="col-span-3 text-right text-xs font-bold text-slate-800">
                      {formatCurrency(row.quantity * row.unitPrice, currencySymbol)}
                      <div className="text-[10px] font-normal text-slate-500">
                        /{product?.unit ?? 'unit'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="col-span-1 text-slate-400 hover:text-red-600 flex justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Status & Billing */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Source</label>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value as OrderSource)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
            >
              <option value="ADMIN_MANUAL">Admin Entry</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="WEBSITE">Website</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Initial Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as OrderStatus)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
            >
              <option value="NEW">New (Unconfirmed)</option>
              <option value="CONFIRMED">Confirmed (Deduct Stock)</option>
              <option value="DELIVERED">Delivered (Deduct Stock)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Payment Method</label>
            <input
              type="text"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Discount</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Payment Status</label>
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
            >
              <option value="PENDING">Pending</option>
              <option value="PAID">Paid</option>
              <option value="PARTIAL">Partial</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Delivery slot or special instructions"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          <div className="text-sm font-extrabold text-emerald-950">
            Grand Total: {formatCurrency(grandTotal, currencySymbol)}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white px-6 py-2.5 text-xs font-bold cursor-pointer"
            >
              {saving ? 'Saving...' : 'Create Order'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
