import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { formatQuantity } from '../../lib/format';
import type { AdminProduct } from '../../types';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';

export function StockAdjustModal({
  open,
  onClose,
  product,
  onUpdated,
}: {
  open: boolean;
  onClose: () => void;
  product: AdminProduct | null;
  onUpdated: () => void;
}) {
  const { showToast } = useToast();
  const [mode, setMode] = useState<'INCREASE' | 'DECREASE' | 'SET'>('INCREASE');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setMode('INCREASE');
      setQuantity('');
      setReason('');
    }
  }, [open, product]);

  if (!product) return null;

  const qtyNum = Number(quantity) || 0;
  const previewQty =
    mode === 'INCREASE'
      ? product.availableQuantity + qtyNum
      : mode === 'DECREASE'
        ? product.availableQuantity - qtyNum
        : qtyNum;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    if (previewQty < 0) {
      showToast('Stock cannot go below zero.', 'error');
      return;
    }

    setSaving(true);
    try {
      await api.patch(`/api/products/${product.id}/stock`, {
        mode,
        quantity: qtyNum,
        reason: reason.trim() || (mode === 'INCREASE' ? 'Restock' : 'Manual stock adjustment'),
      });
      showToast(`Stock updated for ${product.name}.`, 'success');
      onUpdated();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Stock update failed.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Adjust Stock — ${product.name}`}
      subtitle={`Current stock: ${formatQuantity(product.availableQuantity)} ${product.unit}`}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          {(['INCREASE', 'DECREASE', 'SET'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-full py-2 text-xs font-bold border transition-colors cursor-pointer ${
                mode === m
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'
              }`}
            >
              {m === 'INCREASE' ? '+ Increase' : m === 'DECREASE' ? '- Decrease' : 'Set Exact'}
            </button>
          ))}
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Quantity ({product.unit})
          </label>
          <input
            type="number"
            step="0.001"
            min="0"
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder={`Enter ${product.unit}`}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
          <p
            className={`text-xs mt-1.5 font-semibold ${
              previewQty < 0 ? 'text-red-600' : 'text-emerald-800'
            }`}
          >
            New Stock Level: {formatQuantity(previewQty)} {product.unit}
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Reason / Note</label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Supplier delivery, Damaged items, Stock audit"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || previewQty < 0}
            className="rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white px-5 py-2 text-xs font-bold cursor-pointer"
          >
            {saving ? 'Updating...' : 'Apply Adjustment'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
