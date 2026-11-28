import { toNumber } from '../lib/prisma.js';

export function serializeProduct<T extends Record<string, unknown>>(p: T) {
  return {
    ...p,
    purchasePrice: toNumber(p.purchasePrice),
    sellingPrice: toNumber(p.sellingPrice),
    availableQuantity: toNumber(p.availableQuantity),
    minStockAlert: toNumber(p.minStockAlert),
  };
}

export function serializeOrderItem<T extends Record<string, unknown>>(item: T) {
  return {
    ...item,
    quantity: toNumber(item.quantity),
    purchasePrice: toNumber(item.purchasePrice),
    unitPrice: toNumber(item.unitPrice),
    lineTotal: toNumber(item.lineTotal),
  };
}

export function serializeOrder<T extends Record<string, unknown> & { items?: Array<Record<string, unknown>> }>(order: T) {
  return {
    ...order,
    subtotal: toNumber(order.subtotal),
    discount: toNumber(order.discount),
    grandTotal: toNumber(order.grandTotal),
    items: order.items ? order.items.map(serializeOrderItem) : undefined,
  };
}

export function serializeStockHistory<T extends Record<string, unknown>>(entry: T) {
  return {
    ...entry,
    quantityChange: toNumber(entry.quantityChange),
    previousQty: toNumber(entry.previousQty),
    newQty: toNumber(entry.newQty),
  };
}
