import { Router } from 'express';
import { prisma, toNumber } from '../lib/prisma.js';
import { requireAdminAuth } from '../middleware/auth.js';
import { serializeProduct, serializeStockHistory } from '../services/serializers.js';

export const inventoryRouter = Router();
inventoryRouter.use(requireAdminAuth);

inventoryRouter.get('/summary', async (_req, res, next) => {
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      orderBy: [{ availableQuantity: 'asc' }, { name: 'asc' }],
    });

    let totalCostValue = 0;
    let totalRetailValue = 0;
    const lowStock: ReturnType<typeof serializeProduct>[] = [];
    const outOfStock: ReturnType<typeof serializeProduct>[] = [];

    const items = products.map((p) => {
      const s = serializeProduct(p);
      totalCostValue += s.availableQuantity * s.purchasePrice;
      totalRetailValue += s.availableQuantity * s.sellingPrice;
      if (s.availableQuantity <= 0) {
        outOfStock.push(s);
      } else if (s.availableQuantity <= s.minStockAlert) {
        lowStock.push(s);
      }
      return {
        ...s,
        stockCostValue: Number((s.availableQuantity * s.purchasePrice).toFixed(2)),
        stockRetailValue: Number((s.availableQuantity * s.sellingPrice).toFixed(2)),
        stockStatus:
          s.availableQuantity <= 0
            ? 'OUT_OF_STOCK'
            : s.availableQuantity <= s.minStockAlert
              ? 'LOW_STOCK'
              : 'IN_STOCK',
      };
    });

    res.json({
      summary: {
        totalProducts: items.length,
        totalCostValue: Number(totalCostValue.toFixed(2)),
        totalRetailValue: Number(totalRetailValue.toFixed(2)),
        lowStockCount: lowStock.length,
        outOfStockCount: outOfStock.length,
      },
      lowStockAlerts: lowStock,
      outOfStockAlerts: outOfStock,
      items,
    });
  } catch (err) {
    next(err);
  }
});

inventoryRouter.get('/history', async (req, res, next) => {
  try {
    const productId = typeof req.query.productId === 'string' ? req.query.productId : undefined;
    const limit = Math.min(200, Math.max(10, Number(req.query.limit ?? 80)));

    const entries = await prisma.stockHistory.findMany({
      where: productId ? { productId } : undefined,
      include: {
        product: { select: { id: true, name: true, unit: true, brand: true } },
        order: { select: { id: true, orderNumber: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    res.json({
      history: entries.map((e) => ({
        ...serializeStockHistory(e),
        quantityChange: toNumber(e.quantityChange),
      })),
    });
  } catch (err) {
    next(err);
  }
});
