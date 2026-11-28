import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { Product, ProductUnit } from '../types';

export interface CartItem {
  productId: string;
  name: string;
  brand: string;
  unit: ProductUnit;
  imageUrl: string | null;
  sellingPrice: number;
  availableQuantity: number;
  quantity: number;
}

interface CartContextValue {
  items: CartItem[];
  totalItemsCount: number;
  subtotal: number;
  addItem: (product: Product, qty?: number) => void;
  updateQuantity: (productId: string, nextQty: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  syncWithCatalog: (products: Product[]) => void;
}

const CART_STORAGE_KEY = 'smart_grocery_cart_v1';
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const addItem = (product: Product, qty = 1) => {
    if (product.availableQuantity <= 0) return;
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        const nextQty = Math.min(product.availableQuantity, Number((existing.quantity + qty).toFixed(3)));
        return prev.map((i) =>
          i.productId === product.id
            ? {
                ...i,
                sellingPrice: product.sellingPrice,
                availableQuantity: product.availableQuantity,
                quantity: nextQty,
              }
            : i,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          brand: product.brand,
          unit: product.unit,
          imageUrl: product.imageUrl,
          sellingPrice: product.sellingPrice,
          availableQuantity: product.availableQuantity,
          quantity: Math.min(product.availableQuantity, qty),
        },
      ];
    });
  };

  const updateQuantity = (productId: string, nextQty: number) => {
    setItems((prev) => {
      if (nextQty <= 0) {
        return prev.filter((i) => i.productId !== productId);
      }
      return prev.map((i) =>
        i.productId === productId
          ? {
              ...i,
              quantity: Math.min(i.availableQuantity, Number(nextQty.toFixed(3))),
            }
          : i,
      );
    });
  };

  const removeItem = (productId: string) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const clearCart = () => setItems([]);

  const syncWithCatalog = (products: Product[]) => {
    const map = new Map(products.map((p) => [p.id, p]));
    setItems((prev) =>
      prev.flatMap((item): CartItem[] => {
        const live = map.get(item.productId);
        if (!live || !live.isActive || live.availableQuantity <= 0) return [];
        return [
          {
            ...item,
            name: live.name,
            brand: live.brand,
            unit: live.unit,
            imageUrl: live.imageUrl,
            sellingPrice: live.sellingPrice,
            availableQuantity: live.availableQuantity,
            quantity: Math.min(item.quantity, live.availableQuantity),
          },
        ];
      }),
    );
  };

  const value = useMemo(() => {
    const totalItemsCount = items.length;
    const subtotal = Number(
      items.reduce((sum, i) => sum + i.sellingPrice * i.quantity, 0).toFixed(2),
    );
    return {
      items,
      totalItemsCount,
      subtotal,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      syncWithCatalog,
    };
  }, [items]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
