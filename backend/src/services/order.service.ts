import crypto from 'node:crypto';
import type { OrderSource, OrderStatus, PaymentStatus, Prisma } from '@prisma/client';
import { prisma, toNumber } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { serializeOrder } from './serializers.js';

export interface CreateOrderItemInput {
  productId: string;
  quantity: number;
  unitPrice?: number;
}

export interface CreateOrderInput {
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  source: OrderSource;
  status?: OrderStatus;
  paymentMethod?: string;
  paymentStatus?: PaymentStatus;
  discount?: number;
  whatsappRawText?: string;
  notes?: string;
  items: CreateOrderItemInput[];
  createdBy?: string;
}

const STOCK_ACTIVE_STATUSES = new Set<OrderStatus>([
  'CONFIRMED',
  'PREPARING',
  'READY_FOR_DELIVERY',
  'DELIVERED',
]);

function generateOrderIdentifiers(): { orderNumber: string; invoiceNumber: string } {
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  const timeSuffix = String(now.getTime()).slice(-4);
  return {
    orderNumber: `ORD-${datePart}-${timeSuffix}${rand}`,
    invoiceNumber: `INV-${datePart}-${timeSuffix}${rand}`,
  };
}

async function deductStockForOrderTx(
  tx: Prisma.TransactionClient,
  orderId: string,
  items: Array<{ productId: string | null; productName: string; quantity: number }>,
  actor: string,
) {
  for (const item of items) {
    if (!item.productId) {
      throw new AppError(`Cannot deduct stock for "${item.productName}" because it is no longer linked to a product.`, 400);
    }

    const product = await tx.product.findUnique({ where: { id: item.productId } });
    if (!product) {
      throw new AppError(`Product "${item.productName}" was not found.`, 404);
    }

    const prevQty = toNumber(product.availableQuantity);
    const newQty = Number((prevQty - item.quantity).toFixed(3));
    if (newQty < 0) {
      throw new AppError(
        `Insufficient stock for "${product.name}". Available: ${prevQty} ${product.unit}, requested: ${item.quantity} ${product.unit}.`,
        409,
      );
    }

    // Atomic conditional update prevents concurrent negative stock
    const updated = await tx.product.updateMany({
      where: {
        id: product.id,
        availableQuantity: { gte: item.quantity },
      },
      data: {
        availableQuantity: newQty,
      },
    });

    if (updated.count === 0) {
      throw new AppError(`Concurrent stock conflict for "${product.name}". Please retry.`, 409);
    }

    await tx.stockHistory.create({
      data: {
        productId: product.id,
        changeType: 'ORDER_CONFIRMED',
        quantityChange: -item.quantity,
        previousQty: prevQty,
        newQty,
        reason: `Order confirmed`,
        orderId,
        createdBy: actor,
      },
    });
  }
}

async function restoreStockForOrderTx(
  tx: Prisma.TransactionClient,
  orderId: string,
  items: Array<{ productId: string | null; productName: string; quantity: number }>,
  actor: string,
) {
  for (const item of items) {
    if (!item.productId) continue;
    const product = await tx.product.findUnique({ where: { id: item.productId } });
    if (!product) continue;

    const prevQty = toNumber(product.availableQuantity);
    const newQty = Number((prevQty + item.quantity).toFixed(3));

    await tx.product.update({
      where: { id: product.id },
      data: { availableQuantity: newQty },
    });

    await tx.stockHistory.create({
      data: {
        productId: product.id,
        changeType: 'ORDER_CANCELLED',
        quantityChange: item.quantity,
        previousQty: prevQty,
        newQty,
        reason: `Order cancelled — stock restored`,
        orderId,
        createdBy: actor,
      },
    });
  }
}

export async function createOrder(input: CreateOrderInput) {
  if (!input.items.length) {
    throw new AppError('Order must contain at least one item.', 400);
  }

  // WhatsApp-initiated & webhook orders MUST NOT be auto-confirmed
  const requestedStatus: OrderStatus =
    input.source === 'WHATSAPP' || input.source === 'WHATSAPP_WEBHOOK'
      ? 'NEW'
      : (input.status ?? 'NEW');

  const actor = input.createdBy ?? 'customer';

  return prisma.$transaction(async (tx) => {
    const productIds = Array.from(new Set(input.items.map((i) => i.productId)));
    const products = await tx.product.findMany({
      where: { id: { in: productIds } },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    let subtotal = 0;
    const preparedItems: Array<{
      productId: string;
      productName: string;
      brand: string;
      unit: string;
      quantity: number;
      purchasePrice: number;
      unitPrice: number;
      lineTotal: number;
    }> = [];

    for (const item of input.items) {
      const product = productMap.get(item.productId);
      if (!product) {
        throw new AppError(`Product not found: ${item.productId}`, 404);
      }
      if (!product.isActive) {
        throw new AppError(`Product "${product.name}" is currently unavailable.`, 400);
      }
      if (item.quantity <= 0) {
        throw new AppError(`Quantity for "${product.name}" must be positive.`, 400);
      }

      const available = toNumber(product.availableQuantity);
      if (available < item.quantity) {
        throw new AppError(
          `Only ${available} ${product.unit} of "${product.name}" available in stock.`,
          409,
        );
      }

      const unitPrice = item.unitPrice !== undefined ? item.unitPrice : toNumber(product.sellingPrice);
      const lineTotal = Number((unitPrice * item.quantity).toFixed(2));
      subtotal = Number((subtotal + lineTotal).toFixed(2));

      preparedItems.push({
        productId: product.id,
        productName: product.name,
        brand: product.brand,
        unit: product.unit,
        quantity: item.quantity,
        purchasePrice: toNumber(product.purchasePrice),
        unitPrice,
        lineTotal,
      });
    }

    const discount = Math.max(0, Number((input.discount ?? 0).toFixed(2)));
    if (discount > subtotal) {
      throw new AppError('Discount cannot exceed subtotal.', 400);
    }
    const grandTotal = Number((subtotal - discount).toFixed(2));
    const { orderNumber, invoiceNumber } = generateOrderIdentifiers();
    const shouldDeduct = STOCK_ACTIVE_STATUSES.has(requestedStatus);

    const created = await tx.order.create({
      data: {
        orderNumber,
        invoiceNumber,
        customerName: input.customerName.trim(),
        customerPhone: (input.customerPhone ?? '').trim(),
        customerAddress: (input.customerAddress ?? '').trim(),
        source: input.source,
        status: requestedStatus,
        paymentMethod: (input.paymentMethod ?? 'Cash on Delivery').trim(),
        paymentStatus: input.paymentStatus ?? 'PENDING',
        subtotal,
        discount,
        grandTotal,
        stockDeducted: shouldDeduct,
        whatsappRawText: input.whatsappRawText ?? null,
        notes: (input.notes ?? '').trim(),
        confirmedAt: shouldDeduct ? new Date() : null,
        deliveredAt: requestedStatus === 'DELIVERED' ? new Date() : null,
        items: {
          create: preparedItems,
        },
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: requestedStatus,
            note:
              input.source === 'WHATSAPP'
                ? 'Order initiated via WhatsApp (awaiting confirmation)'
                : input.source === 'WHATSAPP_WEBHOOK'
                  ? 'Received via WhatsApp Business Webhook (awaiting confirmation)'
                  : 'Order created',
            changedBy: actor,
          },
        },
      },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (shouldDeduct) {
      await deductStockForOrderTx(
        tx,
        created.id,
        preparedItems.map((i) => ({
          productId: i.productId,
          productName: i.productName,
          quantity: i.quantity,
        })),
        actor,
      );
    }

    return serializeOrder(created);
  });
}

export async function updateOrderStatus(
  orderId: string,
  newStatus: OrderStatus,
  note: string,
  actor: string,
) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) {
      throw new AppError('Order not found.', 404);
    }

    if (order.status === newStatus) {
      return serializeOrder(
        await tx.order.findUniqueOrThrow({
          where: { id: orderId },
          include: {
            items: true,
            statusHistory: { orderBy: { createdAt: 'asc' } },
          },
        }),
      );
    }

    if (order.status === 'DELIVERED' && newStatus === 'CANCELLED') {
      throw new AppError('Delivered orders cannot be cancelled directly.', 400);
    }

    let nextStockDeducted = order.stockDeducted;
    const itemPayload = order.items.map((i) => ({
      productId: i.productId,
      productName: i.productName,
      quantity: toNumber(i.quantity),
    }));

    // Transition into an active/confirmed state from an unconfirmed state -> deduct stock
    if (STOCK_ACTIVE_STATUSES.has(newStatus) && !order.stockDeducted) {
      await deductStockForOrderTx(tx, order.id, itemPayload, actor);
      nextStockDeducted = true;
    }

    // Transition to CANCELLED when stock was previously deducted -> restore stock
    if (newStatus === 'CANCELLED' && order.stockDeducted) {
      await restoreStockForOrderTx(tx, order.id, itemPayload, actor);
      nextStockDeducted = false;
    }

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        status: newStatus,
        stockDeducted: nextStockDeducted,
        confirmedAt:
          STOCK_ACTIVE_STATUSES.has(newStatus) && !order.confirmedAt ? new Date() : order.confirmedAt,
        deliveredAt: newStatus === 'DELIVERED' ? new Date() : order.deliveredAt,
        statusHistory: {
          create: {
            fromStatus: order.status,
            toStatus: newStatus,
            note: note.trim(),
            changedBy: actor,
          },
        },
      },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });

    return serializeOrder(updated);
  });
}

export async function updateOrderBilling(
  orderId: string,
  data: {
    discount?: number;
    paymentStatus?: PaymentStatus;
    paymentMethod?: string;
    notes?: string;
  },
) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    throw new AppError('Order not found.', 404);
  }

  const subtotal = toNumber(order.subtotal);
  const nextDiscount = data.discount !== undefined ? Math.max(0, Number(data.discount.toFixed(2))) : toNumber(order.discount);
  if (nextDiscount > subtotal) {
    throw new AppError('Discount cannot exceed subtotal.', 400);
  }
  const nextGrandTotal = Number((subtotal - nextDiscount).toFixed(2));

  const updated = await prisma.order.update({
    where: { id: orderId },
    data: {
      discount: nextDiscount,
      grandTotal: nextGrandTotal,
      paymentStatus: data.paymentStatus ?? order.paymentStatus,
      paymentMethod: data.paymentMethod ?? order.paymentMethod,
      notes: data.notes !== undefined ? data.notes : order.notes,
    },
    include: {
      items: true,
      statusHistory: { orderBy: { createdAt: 'asc' } },
    },
  });

  return serializeOrder(updated);
}
