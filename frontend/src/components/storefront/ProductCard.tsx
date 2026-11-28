import { Minus, Package, Plus, ShoppingCart } from 'lucide-react';
import { useCart } from '../../lib/cart';
import { formatCurrency, formatQuantity, resolveImageUrl } from '../../lib/format';
import type { Product } from '../../types';

export function ProductCard({
  product,
  currencySymbol,
}: {
  product: Product;
  currencySymbol: string;
}) {
  const { items, addItem, updateQuantity } = useCart();
  const cartItem = items.find((i) => i.productId === product.id);
  const outOfStock = product.availableQuantity <= 0;
  const lowStock = !outOfStock && product.availableQuantity <= product.minStockAlert;
  const imgSrc = resolveImageUrl(product.imageUrl);

  const step = product.unit === 'kg' || product.unit === 'litre' ? 0.5 : 1;

  return (
    <div className="group flex flex-col rounded-3xl bg-white border border-emerald-100/90 shadow-xs hover:shadow-md hover:border-emerald-200 transition-all duration-200 overflow-hidden">
      <div className="relative aspect-4/3 bg-emerald-50/50 overflow-hidden flex items-center justify-center">
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-emerald-700/40 p-4">
            <Package className="w-12 h-12 mb-1" />
            <span className="text-[11px] font-medium uppercase tracking-wider">{product.category}</span>
          </div>
        )}

        <span className="absolute top-3 left-3 rounded-full bg-white/95 backdrop-blur-xs px-2.5 py-1 text-[11px] font-semibold text-emerald-900 shadow-xs">
          {product.category}
        </span>

        {outOfStock ? (
          <span className="absolute top-3 right-3 rounded-full bg-red-600 text-white px-2.5 py-1 text-[11px] font-bold shadow-xs">
            Out of Stock
          </span>
        ) : lowStock ? (
          <span className="absolute top-3 right-3 rounded-full bg-amber-500 text-white px-2.5 py-1 text-[11px] font-bold shadow-xs">
            Only {formatQuantity(product.availableQuantity)} {product.unit} left
          </span>
        ) : null}
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
            {product.brand}
          </p>
          <h3 className="font-bold text-slate-900 text-base leading-snug mt-0.5 line-clamp-2">
            {product.name}
          </h3>
          {product.description && (
            <p className="text-xs text-slate-500 mt-1 line-clamp-2">{product.description}</p>
          )}
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
          <div>
            <div className="text-lg font-extrabold text-emerald-900 leading-none">
              {formatCurrency(product.sellingPrice, currencySymbol)}
            </div>
            <div className="text-xs text-slate-500 mt-1">per {product.unit}</div>
          </div>

          {outOfStock ? (
            <button
              type="button"
              disabled
              className="rounded-full bg-slate-100 text-slate-400 px-4 py-2 text-xs font-semibold cursor-not-allowed"
            >
              Unavailable
            </button>
          ) : cartItem ? (
            <div className="inline-flex items-center gap-1 rounded-full bg-emerald-700 text-white p-1 shadow-xs">
              <button
                type="button"
                onClick={() => updateQuantity(product.id, Number((cartItem.quantity - step).toFixed(3)))}
                className="w-7 h-7 rounded-full hover:bg-emerald-800 flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="min-w-10 text-center text-xs font-bold px-1">
                {formatQuantity(cartItem.quantity)} {product.unit}
              </span>
              <button
                type="button"
                onClick={() => updateQuantity(product.id, Number((cartItem.quantity + step).toFixed(3)))}
                disabled={cartItem.quantity >= product.availableQuantity}
                className="w-7 h-7 rounded-full hover:bg-emerald-800 disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => addItem(product, 1)}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 hover:bg-emerald-700 text-emerald-900 hover:text-white px-4 py-2 text-xs font-bold transition-colors cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              Add
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
