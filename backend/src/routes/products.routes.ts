import { Router } from 'express';
import { z } from 'zod';
import { prisma, toNumber } from '../lib/prisma.js';
import { requireAdminAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { uploadProductImage } from '../middleware/upload.js';
import { serializeProduct, serializeStockHistory } from '../services/serializers.js';

export const productsRouter = Router();
productsRouter.use(requireAdminAuth);

const unitEnum = z.enum(['kg', 'gram', 'litre', 'ml', 'packet', 'piece']);

const productSchema = z.object({
  name: z.string().min(1).max(160),
  imageUrl: z.string().max(1000).optional().nullable(),
  category: z.string().min(1).max(80),
  brand: z.string().min(1).max(80),
  unit: unitEnum,
  purchasePrice: z.number().nonnegative(),
  sellingPrice: z.number().nonnegative(),
  availableQuantity: z.number().nonnegative(),
  minStockAlert: z.number().nonnegative(),
  description: z.string().max(2000).optional().default(''),
  isActive: z.boolean().optional().default(true),
});

const stockAdjustSchema = z.object({
  mode: z.enum(['INCREASE', 'DECREASE', 'SET']),
  quantity: z.number().nonnegative(),
  reason: z.string().max(300).optional().default('Manual stock update'),
});

productsRouter.get('/', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const stockStatus = typeof req.query.stockStatus === 'string' ? req.query.stockStatus : 'all';
    const includeInactive = req.query.includeInactive === 'true';

    const products = await prisma.product.findMany({
      where: {
        ...(includeInactive ? {} : { isActive: true }),
        ...(category && category !== 'All' ? { category } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { brand: { contains: q, mode: 'insensitive' } },
                { category: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ updatedAt: 'desc' }, { name: 'asc' }],
    });

    const serialized = products.map(serializeProduct).filter((p) => {
      if (stockStatus === 'low') {
        return p.availableQuantity > 0 && p.availableQuantity <= p.minStockAlert;
      }
      if (stockStatus === 'out') {
        return p.availableQuantity <= 0;
      }
      if (stockStatus === 'in') {
        return p.availableQuantity > p.minStockAlert;
      }
      return true;
    });

    const categories = Array.from(new Set(products.map((p) => p.category))).sort();
    res.json({ products: serialized, categories });
  } catch (err) {
    next(err);
  }
});

productsRouter.post('/upload-image', uploadProductImage.single('image'), (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError('No image file uploaded.', 400);
    }
    res.status(201).json({
      imageUrl: `/uploads/${req.file.filename}`,
    });
  } catch (err) {
    next(err);
  }
});

productsRouter.post('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = productSchema.parse(req.body);
    const actor = req.admin?.email ?? 'admin';

    const created = await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          name: body.name.trim(),
          imageUrl: body.imageUrl?.trim() || null,
          category: body.category.trim(),
          brand: body.brand.trim(),
          unit: body.unit,
          purchasePrice: body.purchasePrice,
          sellingPrice: body.sellingPrice,
          availableQuantity: body.availableQuantity,
          minStockAlert: body.minStockAlert,
          description: body.description.trim(),
          isActive: body.isActive,
        },
      });

      if (body.availableQuantity > 0) {
        await tx.stockHistory.create({
          data: {
            productId: product.id,
            changeType: 'INITIAL',
            quantityChange: body.availableQuantity,
            previousQty: 0,
            newQty: body.availableQuantity,
            reason: 'Initial product stock',
            createdBy: actor,
          },
        });
      }

      return product;
    });

    res.status(201).json({ product: serializeProduct(created) });
  } catch (err) {
    next(err);
  }
});

productsRouter.put('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const id = String(req.params.id);
    const body = productSchema.partial().parse(req.body);
    const actor = req.admin?.email ?? 'admin';

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError('Product not found.', 404);
      }

      const prevQty = toNumber(existing.availableQuantity);
      const nextQty =
        body.availableQuantity !== undefined ? body.availableQuantity : prevQty;

      if (nextQty < 0) {
        throw new AppError('Available quantity cannot be negative.', 400);
      }

      const product = await tx.product.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: body.name.trim() } : {}),
          ...(body.imageUrl !== undefined ? { imageUrl: body.imageUrl?.trim() || null } : {}),
          ...(body.category !== undefined ? { category: body.category.trim() } : {}),
          ...(body.brand !== undefined ? { brand: body.brand.trim() } : {}),
          ...(body.unit !== undefined ? { unit: body.unit } : {}),
          ...(body.purchasePrice !== undefined ? { purchasePrice: body.purchasePrice } : {}),
          ...(body.sellingPrice !== undefined ? { sellingPrice: body.sellingPrice } : {}),
          ...(body.availableQuantity !== undefined ? { availableQuantity: body.availableQuantity } : {}),
          ...(body.minStockAlert !== undefined ? { minStockAlert: body.minStockAlert } : {}),
          ...(body.description !== undefined ? { description: body.description.trim() } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        },
      });

      const delta = Number((nextQty - prevQty).toFixed(3));
      if (delta !== 0) {
        await tx.stockHistory.create({
          data: {
            productId: product.id,
            changeType: delta > 0 ? 'RESTOCK' : 'MANUAL_ADJUSTMENT',
            quantityChange: delta,
            previousQty: prevQty,
            newQty: nextQty,
            reason: 'Updated via product editor',
            createdBy: actor,
          },
        });
      }

      return product;
    });

    res.json({ product: serializeProduct(updated) });
  } catch (err) {
    next(err);
  }
});

productsRouter.patch('/:id/stock', async (req: AuthenticatedRequest, res, next) => {
  try {
    const id = String(req.params.id);
    const body = stockAdjustSchema.parse(req.body);
    const actor = req.admin?.email ?? 'admin';

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError('Product not found.', 404);
      }

      const prevQty = toNumber(existing.availableQuantity);
      let nextQty = prevQty;
      if (body.mode === 'INCREASE') {
        nextQty = Number((prevQty + body.quantity).toFixed(3));
      } else if (body.mode === 'DECREASE') {
        nextQty = Number((prevQty - body.quantity).toFixed(3));
      } else {
        nextQty = Number(body.quantity.toFixed(3));
      }

      if (nextQty < 0) {
        throw new AppError(
          `Cannot reduce stock below zero. Available: ${prevQty} ${existing.unit}.`,
          400,
        );
      }

      const delta = Number((nextQty - prevQty).toFixed(3));
      const updated = await tx.product.update({
        where: { id },
        data: { availableQuantity: nextQty },
      });

      const history = await tx.stockHistory.create({
        data: {
          productId: existing.id,
          changeType: delta >= 0 ? 'RESTOCK' : 'MANUAL_ADJUSTMENT',
          quantityChange: delta,
          previousQty: prevQty,
          newQty: nextQty,
          reason: body.reason.trim() || 'Manual stock adjustment',
          createdBy: actor,
        },
      });

      return { updated, history };
    });

    res.json({
      product: serializeProduct(result.updated),
      historyEntry: serializeStockHistory(result.history),
    });
  } catch (err) {
    next(err);
  }
});

productsRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id);
    await prisma.product.delete({ where: { id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
