import { Router } from 'express';
import { z } from 'zod';
import { prisma, toNumber } from '../lib/prisma.js';
import { buildWhatsAppClickToChatUrl, buildWhatsAppOrderMessage } from '../lib/whatsapp.js';
import { createOrder } from '../services/order.service.js';
import { serializeProduct } from '../services/serializers.js';

export const storefrontRouter = Router();

const customerOrderSchema = z.object({
  customerName: z.string().min(2).max(120),
  customerPhone: z.string().max(30).optional().default(''),
  customerAddress: z.string().min(4).max(400),
  paymentMethod: z.string().min(2).max(80).default('Cash on Delivery'),
  notes: z.string().max(400).optional().default(''),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().positive(),
      }),
    )
    .min(1),
});

storefrontRouter.get('/init', async (_req, res, next) => {
  try {
    const [settings, products] = await Promise.all([
      prisma.shopSettings.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      }),
      prisma.product.findMany({
        where: { isActive: true },
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
      }),
    ]);

    const categoryMap = new Map<string, number>();
    for (const p of products) {
      categoryMap.set(p.category, (categoryMap.get(p.category) ?? 0) + 1);
    }

    res.json({
      shop: {
        shopName: settings.shopName,
        tagline: settings.tagline,
        whatsappNumber: settings.whatsappNumber,
        phone: settings.phone,
        address: settings.address,
        currencySymbol: settings.currencySymbol,
        liveWebsiteUrl: settings.liveWebsiteUrl,
      },
      categories: Array.from(categoryMap.entries()).map(([name, count]) => ({ name, count })),
      products: products.map((p) => {
        const serialized = serializeProduct(p);
        // Never expose purchasePrice on public storefront
        const { purchasePrice: _omit, ...publicProduct } = serialized;
        return publicProduct;
      }),
    });
  } catch (err) {
    next(err);
  }
});

storefrontRouter.get('/products', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const inStockOnly = req.query.inStockOnly === 'true';

    const products = await prisma.product.findMany({
      where: {
        isActive: true,
        ...(category && category !== 'All' ? { category } : {}),
        ...(inStockOnly ? { availableQuantity: { gt: 0 } } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { brand: { contains: search, mode: 'insensitive' } },
                { category: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });

    res.json({
      products: products.map((p) => {
        const serialized = serializeProduct(p);
        const { purchasePrice: _omit, ...publicProduct } = serialized;
        return publicProduct;
      }),
    });
  } catch (err) {
    next(err);
  }
});

// Records a NEW (unconfirmed!) WhatsApp order and returns the exact Click-to-Chat URL
storefrontRouter.post('/whatsapp-order', async (req, res, next) => {
  try {
    const body = customerOrderSchema.parse(req.body);
    const settings = await prisma.shopSettings.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    const order = await createOrder({
      customerName: body.customerName,
      customerPhone: body.customerPhone,
      customerAddress: body.customerAddress,
      paymentMethod: body.paymentMethod,
      notes: body.notes,
      source: 'WHATSAPP',
      status: 'NEW', // Explicitly unconfirmed until admin confirms!
      items: body.items,
      createdBy: 'whatsapp-checkout',
    });

    const message = buildWhatsAppOrderMessage({
      items: (order.items ?? []).map((item) => ({
        name: String(item.productName),
        quantity: toNumber(item.quantity),
        unit: String(item.unit),
        unitPrice: toNumber(item.unitPrice),
        lineTotal: toNumber(item.lineTotal),
      })),
      total: toNumber(order.grandTotal),
      customerName: body.customerName,
      address: body.customerAddress,
      paymentMethod: body.paymentMethod,
      currencySymbol: settings.currencySymbol,
    });

    const whatsappUrl = buildWhatsAppClickToChatUrl(settings.whatsappNumber, message);

    res.status(201).json({
      order,
      whatsappMessage: message,
      whatsappUrl,
      shopWhatsappConfigured: Boolean(whatsappUrl),
    });
  } catch (err) {
    next(err);
  }
});

// Direct storefront order (also starts as NEW awaiting shop confirmation)
storefrontRouter.post('/orders', async (req, res, next) => {
  try {
    const body = customerOrderSchema.parse(req.body);
    const order = await createOrder({
      customerName: body.customerName,
      customerPhone: body.customerPhone,
      customerAddress: body.customerAddress,
      paymentMethod: body.paymentMethod,
      notes: body.notes,
      source: 'WEBSITE',
      status: 'NEW',
      items: body.items,
      createdBy: 'website-checkout',
    });

    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
});
