import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useCart } from '../../lib/cart';
import {
  buildWhatsAppOrderPreview,
  buildWhatsAppUrl,
  formatCurrency,
  formatQuantity,
  resolveImageUrl,
} from '../../lib/format';
import type { Order, ShopPublicSettings } from '../../types';
import { useToast } from '../ui/Toast';

export function CartDrawer({
  open,
  onClose,
  shop,
}: {
  open: boolean;
  onClose: () => void;
  shop: ShopPublicSettings;
}) {
  const { items, subtotal, updateQuantity, removeItem, clearCart } = useCart();
  const { showToast } = useToast();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash on Delivery');
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    order: Order;
    whatsappMessage?: string;
    whatsappUrl?: string;
  } | null>(null);

  const preview = useMemo(
    () =>
      buildWhatsAppOrderPreview({
        items: items.map((i) => ({
          name: i.name,
          quantity: i.quantity,
          unit: i.unit,
          sellingPrice: i.sellingPrice,
        })),
        customerName: customerName || 'Customer',
        address: address || 'Pickup / To be shared',
        paymentMethod,
        currencySymbol: shop.currencySymbol,
      }),
    [items, customerName, address, paymentMethod, shop.currencySymbol],
  );

  if (!open) return null;

  async function handleOrderSubmit(mode: 'whatsapp' | 'website') {
    if (!items.length) return;
    if (customerName.trim().length < 2) {
      showToast('Please enter your name.', 'error');
      return;
    }
    if (address.trim().length < 4) {
      showToast('Please enter your delivery address.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerAddress: address.trim(),
        paymentMethod,
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      };

      if (mode === 'whatsapp') {
        const res = await api.post<{
          order: Order;
          whatsappMessage: string;
          whatsappUrl: string;
          shopWhatsappConfigured: boolean;
        }>('/api/storefront/whatsapp-order', payload);

        const waUrl = res.whatsappUrl || buildWhatsAppUrl(shop.whatsappNumber, res.whatsappMessage);
        setSubmittedResult({
          order: res.order,
          whatsappMessage: res.whatsappMessage,
          whatsappUrl: waUrl,
        });
        clearCart();

        if (waUrl) {
          window.open(waUrl, '_blank', 'noopener,noreferrer');
          showToast('Opening WhatsApp! Your order awaits shop confirmation.', 'success');
        } else {
          showToast(
            'Order logged as New. Shop WhatsApp number is not configured yet—copy the message below.',
            'info',
          );
        }
      } else {
        const res = await api.post<{ order: Order }>('/api/storefront/orders', payload);
        setSubmittedResult({ order: res.order });
        clearCart();
        showToast('Order placed! Awaiting shop confirmation.', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to place order.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white h-full flex flex-col shadow-2xl animate-fade-slide-up">
        <div className="px-6 py-4 border-b border-emerald-100 bg-emerald-50/50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-700 text-white flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-base">Your Grocery Cart</h2>
              <p className="text-xs text-slate-500">
                {items.length} {items.length === 1 ? 'item' : 'items'} selected
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubmittedResult(null);
              onClose();
            }}
            className="rounded-full p-2 text-slate-500 hover:bg-emerald-100 hover:text-emerald-900"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {submittedResult ? (
            <div className="rounded-3xl bg-emerald-50 border border-emerald-200 p-6 space-y-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-8 h-8 text-emerald-700 shrink-0" />
                <div>
                  <h3 className="font-bold text-emerald-950 text-lg">
                    Order Request Submitted
                  </h3>
                  <p className="text-xs text-emerald-800">
                    Order #{submittedResult.order.orderNumber} • Status: New (Pending Confirmation)
                  </p>
                </div>
              </div>

              <p className="text-sm text-slate-700">
                Our shop team will review stock and confirm your order shortly.
              </p>

              {submittedResult.whatsappMessage && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-600 uppercase">
                      WhatsApp Message
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(submittedResult.whatsappMessage || '');
                        showToast('Order message copied!', 'info');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap rounded-2xl bg-white border border-emerald-200 p-3 text-xs text-slate-700 font-sans">
                    {submittedResult.whatsappMessage}
                  </pre>
                  {submittedResult.whatsappUrl && (
                    <a
                      href={submittedResult.whatsappUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white font-bold py-3 px-5 text-sm shadow-sm transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Open WhatsApp Again
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setSubmittedResult(null);
                  onClose();
                }}
                className="w-full rounded-full border border-emerald-300 bg-white text-emerald-900 font-semibold py-2.5 text-sm hover:bg-emerald-50"
              >
                Continue Shopping
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-16 space-y-3">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <h3 className="font-bold text-slate-800">Your cart is empty</h3>
              <p className="text-sm text-slate-500 max-w-xs mx-auto">
                Add fresh groceries from our store to place an order or send your list on WhatsApp.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {items.map((item) => {
                  const step = item.unit === 'kg' || item.unit === 'litre' ? 0.5 : 1;
                  const imgSrc = resolveImageUrl(item.imageUrl);
                  return (
                    <div
                      key={item.productId}
                      className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/50 p-3"
                    >
                      <div className="w-14 h-14 rounded-xl bg-emerald-100/60 overflow-hidden shrink-0 flex items-center justify-center">
                        {imgSrc ? (
                          <img src={imgSrc} alt={item.name} className="w-full h-full object-cover" />
                        ) : (
                          <ShoppingBag className="w-5 h-5 text-emerald-700/50" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 truncate">{item.name}</h4>
                        <p className="text-xs text-slate-500">
                          {formatCurrency(item.sellingPrice, shop.currencySymbol)} / {item.unit}
                        </p>
                        <div className="flex items-center gap-2 mt-1.5">
                          <div className="inline-flex items-center rounded-full bg-white border border-emerald-200 px-1 py-0.5">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.productId, Number((item.quantity - step).toFixed(3)))}
                              className="p-1 text-emerald-800 hover:bg-emerald-50 rounded-full"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2 text-xs font-bold text-slate-800">
                              {formatQuantity(item.quantity)} {item.unit}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.productId, Number((item.quantity + step).toFixed(3)))}
                              disabled={item.quantity >= item.availableQuantity}
                              className="p-1 text-emerald-800 hover:bg-emerald-50 rounded-full disabled:opacity-40"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.productId)}
                            className="p-1.5 text-slate-400 hover:text-red-600 transition-colors"
                            aria-label="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="text-right font-bold text-sm text-emerald-950">
                        {formatCurrency(item.sellingPrice * item.quantity, shop.currencySymbol)}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-3xl bg-emerald-50/70 border border-emerald-100 p-4 space-y-3">
                <h3 className="font-bold text-sm text-emerald-950">Delivery & Contact Details</h3>
                <div className="space-y-2.5">
                  <input
                    type="text"
                    placeholder="Customer Name *"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full rounded-xl bg-white border border-emerald-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <input
                    type="tel"
                    placeholder="Phone Number (e.g. 9876543210)"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full rounded-xl bg-white border border-emerald-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <textarea
                    rows={2}
                    placeholder="Full Delivery Address *"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full rounded-xl bg-white border border-emerald-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full rounded-xl bg-white border border-emerald-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="Cash on Delivery">Cash on Delivery</option>
                    <option value="UPI / QR on Delivery">UPI / QR on Delivery</option>
                    <option value="Pay at Shop Counter">Pay at Shop Counter</option>
                  </select>
                </div>
              </div>

              <details className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <summary className="text-xs font-semibold text-slate-700 cursor-pointer">
                  Preview Auto-Generated WhatsApp Message
                </summary>
                <pre className="mt-2 whitespace-pre-wrap text-xs text-slate-600 font-sans bg-white p-3 rounded-xl border border-slate-100">
                  {preview.message}
                </pre>
              </details>
            </>
          )}
        </div>

        {!submittedResult && items.length > 0 && (
          <div className="p-5 border-t border-emerald-100 bg-white space-y-3">
            <div className="flex items-center justify-between text-base font-extrabold text-slate-900">
              <span>Total Payable</span>
              <span className="text-emerald-800 text-xl">
                {formatCurrency(subtotal, shop.currencySymbol)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleOrderSubmit('whatsapp')}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-60 text-white font-bold py-3 px-4 text-sm shadow-sm transition-all cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                Order on WhatsApp
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleOrderSubmit('website')}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-emerald-700 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-60 text-emerald-900 font-bold py-3 px-4 text-sm transition-all cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                Place Website Order
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
