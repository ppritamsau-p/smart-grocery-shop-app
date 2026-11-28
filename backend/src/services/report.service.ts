import type { OrderStatus } from '@prisma/client';
import { prisma, toNumber } from '../lib/prisma.js';
import { serializeOrder, serializeProduct } from './serializers.js';

const REVENUE_STATUSES: OrderStatus[] = [
  'CONFIRMED',
  'PREPARING',
  'READY_FOR_DELIVERY',
  'DELIVERED',
];

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function getIsoWeekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export async function getDashboardSummary() {
  const now = new Date();
  const todayStart = startOfDay(now);
  const thirtyDaysAgo = new Date(todayStart);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);

  const [products, totalOrders, statusCounts, todayOrders, recentOrders, last30Orders] =
    await Promise.all([
      prisma.product.findMany({ where: { isActive: true } }),
      prisma.order.count(),
      prisma.order.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      prisma.order.findMany({
        where: {
          createdAt: { gte: todayStart },
          status: { in: REVENUE_STATUSES },
        },
        include: { items: true },
      }),
      prisma.order.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: { items: true },
      }),
      prisma.order.findMany({
        where: {
          createdAt: { gte: thirtyDaysAgo },
          status: { in: REVENUE_STATUSES },
        },
        include: { items: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

  let totalInventoryCostValue = 0;
  let totalInventoryRetailValue = 0;
  const lowStockProducts: ReturnType<typeof serializeProduct>[] = [];
  const outOfStockProducts: ReturnType<typeof serializeProduct>[] = [];

  for (const p of products) {
    const qty = toNumber(p.availableQuantity);
    const min = toNumber(p.minStockAlert);
    const cost = toNumber(p.purchasePrice);
    const sell = toNumber(p.sellingPrice);

    totalInventoryCostValue += qty * cost;
    totalInventoryRetailValue += qty * sell;

    if (qty <= 0) {
      outOfStockProducts.push(serializeProduct(p));
    } else if (qty <= min) {
      lowStockProducts.push(serializeProduct(p));
    }
  }

  const todaySales = todayOrders.reduce((sum, o) => sum + toNumber(o.grandTotal), 0);
  const todayProfit = todayOrders.reduce((sum, o) => {
    const cost = o.items.reduce(
      (c, i) => c + toNumber(i.purchasePrice) * toNumber(i.quantity),
      0,
    );
    return sum + (toNumber(o.grandTotal) - cost);
  }, 0);

  // Build 14-day sales analytics series (guaranteed contiguous days)
  const dayBuckets = new Map<string, { date: string; sales: number; profit: number; orders: number }>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(todayStart);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dayBuckets.set(key, { date: key, sales: 0, profit: 0, orders: 0 });
  }

  for (const order of last30Orders) {
    const key = order.createdAt.toISOString().slice(0, 10);
    const bucket = dayBuckets.get(key);
    if (bucket) {
      const revenue = toNumber(order.grandTotal);
      const cost = order.items.reduce(
        (c, i) => c + toNumber(i.purchasePrice) * toNumber(i.quantity),
        0,
      );
      bucket.sales = Number((bucket.sales + revenue).toFixed(2));
      bucket.profit = Number((bucket.profit + (revenue - cost)).toFixed(2));
      bucket.orders += 1;
    }
  }

  const statusBreakdown: Record<string, number> = {};
  for (const row of statusCounts) {
    statusBreakdown[row.status] = row._count._all;
  }

  return {
    metrics: {
      totalProducts: products.length,
      todaySales: Number(todaySales.toFixed(2)),
      todayOrdersCount: todayOrders.length,
      todayProfit: Number(todayProfit.toFixed(2)),
      totalOrders,
      pendingConfirmationCount: statusBreakdown.NEW ?? 0,
      totalInventoryValue: Number(totalInventoryCostValue.toFixed(2)),
      totalInventoryRetailValue: Number(totalInventoryRetailValue.toFixed(2)),
      lowStockCount: lowStockProducts.length,
      outOfStockCount: outOfStockProducts.length,
    },
    statusBreakdown,
    lowStockAlerts: [...outOfStockProducts, ...lowStockProducts].slice(0, 12),
    recentOrders: recentOrders.map(serializeOrder),
    salesAnalytics: Array.from(dayBuckets.values()),
  };
}

export interface FullReportData {
  generatedAt: string;
  range: { from: string; to: string };
  summary: {
    totalOrders: number;
    totalRevenue: number;
    totalCost: number;
    totalProfit: number;
    profitMarginPercent: number;
    totalDiscount: number;
  };
  dailySales: Array<{ period: string; orders: number; revenue: number; cost: number; profit: number }>;
  weeklySales: Array<{ period: string; orders: number; revenue: number; cost: number; profit: number }>;
  monthlySales: Array<{ period: string; orders: number; revenue: number; cost: number; profit: number }>;
  bestSellingProducts: Array<{
    productId: string | null;
    productName: string;
    unit: string;
    quantitySold: number;
    revenue: number;
    cost: number;
    profit: number;
  }>;
  inventoryReport: Array<{
    id: string;
    name: string;
    category: string;
    brand: string;
    unit: string;
    availableQuantity: number;
    minStockAlert: number;
    purchasePrice: number;
    sellingPrice: number;
    stockCostValue: number;
    stockRetailValue: number;
    status: 'OUT_OF_STOCK' | 'LOW_STOCK' | 'IN_STOCK';
  }>;
}

export async function generateFullReport(fromDate?: Date, toDate?: Date): Promise<FullReportData> {
  const to = toDate ? new Date(toDate) : new Date();
  to.setHours(23, 59, 59, 999);
  const from = fromDate ? new Date(fromDate) : new Date(to.getTime() - 89 * 86400000);
  from.setHours(0, 0, 0, 0);

  const [orders, products] = await Promise.all([
    prisma.order.findMany({
      where: {
        createdAt: { gte: from, lte: to },
        status: { in: REVENUE_STATUSES },
      },
      include: { items: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    }),
  ]);

  let totalRevenue = 0;
  let totalCost = 0;
  let totalDiscount = 0;

  const dailyMap = new Map<string, { period: string; orders: number; revenue: number; cost: number; profit: number }>();
  const weeklyMap = new Map<string, { period: string; orders: number; revenue: number; cost: number; profit: number }>();
  const monthlyMap = new Map<string, { period: string; orders: number; revenue: number; cost: number; profit: number }>();
  const productMap = new Map<
    string,
    { productId: string | null; productName: string; unit: string; quantitySold: number; revenue: number; cost: number; profit: number }
  >();

  for (const order of orders) {
    const rev = toNumber(order.grandTotal);
    const disc = toNumber(order.discount);
    const orderCost = order.items.reduce(
      (sum, item) => sum + toNumber(item.purchasePrice) * toNumber(item.quantity),
      0,
    );
    const orderProfit = rev - orderCost;

    totalRevenue += rev;
    totalCost += orderCost;
    totalDiscount += disc;

    const dayKey = order.createdAt.toISOString().slice(0, 10);
    const weekKey = getIsoWeekKey(order.createdAt);
    const monthKey = order.createdAt.toISOString().slice(0, 7);

    for (const [map, key] of [
      [dailyMap, dayKey],
      [weeklyMap, weekKey],
      [monthlyMap, monthKey],
    ] as const) {
      const existing = map.get(key) ?? { period: key, orders: 0, revenue: 0, cost: 0, profit: 0 };
      existing.orders += 1;
      existing.revenue = Number((existing.revenue + rev).toFixed(2));
      existing.cost = Number((existing.cost + orderCost).toFixed(2));
      existing.profit = Number((existing.profit + orderProfit).toFixed(2));
      map.set(key, existing);
    }

    // Proportional discount allocation across items for accurate item profit
    const subtotal = toNumber(order.subtotal) || 1;
    const netFactor = Math.max(0, (subtotal - disc) / subtotal);

    for (const item of order.items) {
      const key = `${item.productId ?? item.productName}::${item.unit}`;
      const qty = toNumber(item.quantity);
      const itemRev = toNumber(item.lineTotal) * netFactor;
      const itemCost = toNumber(item.purchasePrice) * qty;
      const existing = productMap.get(key) ?? {
        productId: item.productId,
        productName: item.productName,
        unit: item.unit,
        quantitySold: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
      };
      existing.quantitySold = Number((existing.quantitySold + qty).toFixed(3));
      existing.revenue = Number((existing.revenue + itemRev).toFixed(2));
      existing.cost = Number((existing.cost + itemCost).toFixed(2));
      existing.profit = Number((existing.profit + (itemRev - itemCost)).toFixed(2));
      productMap.set(key, existing);
    }
  }

  const totalProfit = Number((totalRevenue - totalCost).toFixed(2));
  const profitMarginPercent =
    totalRevenue > 0 ? Number(((totalProfit / totalRevenue) * 100).toFixed(2)) : 0;

  const inventoryReport = products.map((p) => {
    const qty = toNumber(p.availableQuantity);
    const min = toNumber(p.minStockAlert);
    const purchasePrice = toNumber(p.purchasePrice);
    const sellingPrice = toNumber(p.sellingPrice);
    const status: 'OUT_OF_STOCK' | 'LOW_STOCK' | 'IN_STOCK' =
      qty <= 0 ? 'OUT_OF_STOCK' : qty <= min ? 'LOW_STOCK' : 'IN_STOCK';
    return {
      id: p.id,
      name: p.name,
      category: p.category,
      brand: p.brand,
      unit: p.unit,
      availableQuantity: qty,
      minStockAlert: min,
      purchasePrice,
      sellingPrice,
      stockCostValue: Number((qty * purchasePrice).toFixed(2)),
      stockRetailValue: Number((qty * sellingPrice).toFixed(2)),
      status,
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    range: { from: from.toISOString(), to: to.toISOString() },
    summary: {
      totalOrders: orders.length,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      totalCost: Number(totalCost.toFixed(2)),
      totalProfit,
      profitMarginPercent,
      totalDiscount: Number(totalDiscount.toFixed(2)),
    },
    dailySales: Array.from(dailyMap.values()).sort((a, b) => b.period.localeCompare(a.period)),
    weeklySales: Array.from(weeklyMap.values()).sort((a, b) => b.period.localeCompare(a.period)),
    monthlySales: Array.from(monthlyMap.values()).sort((a, b) => b.period.localeCompare(a.period)),
    bestSellingProducts: Array.from(productMap.values()).sort((a, b) => b.revenue - a.revenue),
    inventoryReport,
  };
}
