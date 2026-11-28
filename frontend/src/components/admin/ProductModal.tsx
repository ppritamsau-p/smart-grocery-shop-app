import React, { useEffect, useState } from 'react';
import { ImagePlus, Upload } from 'lucide-react';
import { api } from '../../lib/api';
import { resolveImageUrl } from '../../lib/format';
import type { AdminProduct, ProductUnit } from '../../types';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';

const UNITS: ProductUnit[] = ['kg', 'gram', 'litre', 'ml', 'packet', 'piece'];

const COMMON_CATEGORIES = [
  'Grains & Pulses',
  'Oils & Ghee',
  'Spices & Masala',
  'Dairy & Bakery',
  'Fresh Produce',
  'Beverages',
  'Snacks & Biscuits',
  'Household & Cleaning',
  'Personal Care',
];

export function ProductModal({
  open,
  onClose,
  product,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  product: AdminProduct | null;
  onSaved: () => void;
}) {
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [name, setName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [category, setCategory] = useState('Grains & Pulses');
  const [brand, setBrand] = useState('');
  const [unit, setUnit] = useState<ProductUnit>('kg');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [availableQuantity, setAvailableQuantity] = useState('');
  const [minStockAlert, setMinStockAlert] = useState('5');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (product) {
      setName(product.name);
      setImageUrl(product.imageUrl ?? '');
      setCategory(product.category);
      setBrand(product.brand);
      setUnit(product.unit);
      setPurchasePrice(String(product.purchasePrice));
      setSellingPrice(String(product.sellingPrice));
      setAvailableQuantity(String(product.availableQuantity));
      setMinStockAlert(String(product.minStockAlert));
      setDescription(product.description ?? '');
      setIsActive(product.isActive);
    } else {
      setName('');
      setImageUrl('');
      setCategory('Grains & Pulses');
      setBrand('');
      setUnit('kg');
      setPurchasePrice('');
      setSellingPrice('');
      setAvailableQuantity('0');
      setMinStockAlert('5');
      setDescription('');
      setIsActive(true);
    }
  }, [open, product]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await api.post<{ imageUrl: string }>('/api/products/upload-image', formData);
      setImageUrl(res.imageUrl);
      showToast('Product image uploaded.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        imageUrl: imageUrl.trim() || null,
        category: category.trim(),
        brand: brand.trim(),
        unit,
        purchasePrice: Number(purchasePrice),
        sellingPrice: Number(sellingPrice),
        availableQuantity: Number(availableQuantity),
        minStockAlert: Number(minStockAlert),
        description: description.trim(),
        isActive,
      };

      if (product) {
        await api.put(`/api/products/${product.id}`, payload);
        showToast('Product updated.', 'success');
      } else {
        await api.post('/api/products', payload);
        showToast('Product added to catalog.', 'success');
      }
      onSaved();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save product.', 'error');
    } finally {
      setSaving(false);
    }
  }

  const previewImg = resolveImageUrl(imageUrl);
  const margin =
    Number(sellingPrice) > 0
      ? (((Number(sellingPrice) - Number(purchasePrice || 0)) / Number(sellingPrice)) * 100).toFixed(1)
      : '0.0';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={product ? `Edit Product — ${product.name}` : 'Add New Product'}
      subtitle="Manual control over pricing, units, stock alerts, and storefront visibility"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-4 items-start">
          <div className="w-24 h-24 rounded-2xl bg-emerald-50 border border-emerald-200 overflow-hidden shrink-0 flex items-center justify-center">
            {previewImg ? (
              <img src={previewImg} alt="Preview" className="w-full h-full object-cover" />
            ) : (
              <ImagePlus className="w-8 h-8 text-emerald-600/40" />
            )}
          </div>
          <div className="flex-1 w-full space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              Product Image (Upload or Paste URL)
            </label>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 hover:bg-emerald-200 text-emerald-950 px-3.5 py-2 text-xs font-bold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? 'Uploading...' : 'Upload Photo'}
                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
              </label>
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://... or /uploads/..."
                className="flex-1 min-w-44 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Product Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Basmati Rice"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Brand *</label>
            <input
              type="text"
              required
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="e.g. India Gate"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Category *</label>
            <input
              type="text"
              required
              list="grocery-categories"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <datalist id="grocery-categories">
              {COMMON_CATEGORIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Unit *</label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as ProductUnit)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Purchase Price *</label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Selling Price * <span className="text-emerald-700 font-semibold">(Margin: {margin}%)</span>
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Available Quantity *</label>
            <input
              type="number"
              step="0.001"
              min="0"
              required
              value={availableQuantity}
              onChange={(e) => setAvailableQuantity(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Minimum Stock Alert *</label>
            <input
              type="number"
              step="0.001"
              min="0"
              required
              value={minStockAlert}
              onChange={(e) => setMinStockAlert(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Pack weight, quality grade, storage notes..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="rounded border-emerald-300 text-emerald-700 focus:ring-emerald-600"
          />
          Visible on Customer Storefront
        </label>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white px-6 py-2.5 text-xs font-bold shadow-xs cursor-pointer"
          >
            {saving ? 'Saving...' : product ? 'Save Changes' : 'Add Product'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
