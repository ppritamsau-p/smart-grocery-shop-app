import { Router } from 'express';
import { z } from 'zod';
import { prisma, toNumber } from '../lib/prisma.js';
import { parseWhatsAppOrderText } from '../lib/whatsapp.js';
import { requireAdminAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { createOrder, updateOrderBilling, updateOrderStatus } from '../services/order.service.js';
import { generateInvoicePdfBuffer } from '../services/pdf.service.js';
import { serializeOrder } from '../services/serializers.js';

export const ordersRouter = Router();
ordersRouter.use(requireAdminAuth);

const orderStatusEnum = z.enum([
  'NEW',
  'CONFIRMED',
  'PREPARING',
  'READY_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
]);

const paymentStatusEnum = z.enum(['PENDING', 'PAID', 'PARTIAL', 'REFUNDED']);
const orderSourceEnum = z.enum(['WEBSITE', 'WHATSAPP', 'WHATSAPP_WEBHOOK', 'ADMIN_MANUAL']);

const createAdminOrderSchema = z.object({
  customerName: z.string().min(2).max(120),
  customerPhone: z.string().max(30).optional().default(''),
  customerAddress: z.string().max(400).optional().default(''),
  source: orderSourceEnum.optional().default('ADMIN_MANUAL'),
  status: orderStatusEnum.optional().default('NEW'),
  paymentMethod: z.string().min(2).max(80).default('Cash on Delivery'),
  paymentStatus: paymentStatusEnum.optional().default('PENDING'),
  discount: z.number().nonnegative().optional().default(0),
  whatsappRawText: z.string().optional(),
  notes: z.string().max(500).optional().default(''),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().positive(),
        unitPrice: z.number().nonnegative().optional(),
      }),
    )
    .min(1),
});

ordersRouter.get('/', async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' && req.query.status !== 'ALL' ? req.query.status : undefined;
    const source = typeof req.query.source === 'string' && req.query.source !== 'ALL' ? req.query.source : undefined;
    const paymentStatus =
      typeof req.query.paymentStatus === 'string' && req.query.paymentStatus !== 'ALL'
        ? req.query.paymentStatus
        : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const orders = await prisma.order.findMany({
      where: {
        ...(status ? { status: orderStatusEnum.parse(status) } : {}),
        ...(source ? { source: orderSourceEnum.parse(source) } : {}),
        ...(paymentStatus ? { paymentStatus: paymentStatusEnum.parse(paymentStatus) } : {}),
        ...(q
          ? {
              OR: [
                { orderNumber: { contains: q, mode: 'insensitive' } },
                { invoiceNumber: { contains: q, mode: 'insensitive' } },
                { customerName: { contains: q, mode: 'insensitive' } },
                { customerPhone: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    res.json({ orders: orders.map(serializeOrder) });
  } catch (err) {
    next(err);
  }
});

ordersRouter.post('/parse-whatsapp', async (req, res, next) => {
  try {
    const { text } = z.object({ text: z.string().min(1) }).parse(req.body);
    const products = await prisma.product.findMany({ where: { isActive: true } });
    const parsed = parseWhatsAppOrderText(
      text,
      products.map((p) => ({
        id: p.id,
        name: p.name,
        brand: p.brand,
        unit: p.unit,
        sellingPrice: toNumber(p.sellingPrice),
        purchasePrice: toNumber(p.purchasePrice),
        availableQuantity: toNumber(p.availableQuantity),
      })),
    );
    res.json({ parsed });
  } catch (err) {
    next(err);
  }
});

ordersRouter.get('/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!order) {
      throw new AppError('Order not found.', 404);
    }
    res.json({ order: serializeOrder(order) });
  } catch (err) {
    next(err);
  }
});

ordersRouter.post('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = createAdminOrderSchema.parse(req.body);
    const order = await createOrder({
      ...body,
      createdBy: req.admin?.email ?? 'admin',
    });
    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
});

ordersRouter.patch('/:id/status', async (req: AuthenticatedRequest, res, next) => {
  try {
    const id = String(req.params.id);
    const body = z
      .object({
        status: orderStatusEnum,
        note: z.string().max(300).optional().default(''),
      })
      .parse(req.body);

    const order = await updateOrderStatus(
      id,
      body.status,
      body.note || `Status updated to ${body.status}`,
      req.admin?.email ?? 'admin',
    );
    res.json({ order });
  } catch (err) {
    next(err);
  }
});

ordersRouter.patch('/:id/billing', async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const body = z
      .object({
        discount: z.number().nonnegative().optional(),
        paymentStatus: paymentStatusEnum.optional(),
        paymentMethod: z.string().min(2).max(80).optional(),
        notes: z.string().max(500).optional(),
      })
      .parse(req.body);

    const order = await updateOrderBilling(id, body);
    res.json({ order });
  } catch (err) {
    next(err);
  }
});

ordersRouter.get('/:id/invoice/pdf', async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const [order, settings] = await Promise.all([
      prisma.order.findUnique({
        where: { id },
        include: { items: true },
      }),
      prisma.shopSettings.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      }),
    ]);

    if (!order) {
      throw new AppError('Order not found.', 404);
    }

    const s = serializeOrder(order);
    const pdfBuffer = await generateInvoicePdfBuffer(
      {
        invoiceNumber: String(s.invoiceNumber),
        orderNumber: String(s.orderNumber),
        createdAt: order.createdAt,
        customerName: String(s.customerName),
        customerPhone: String(s.customerPhone),
        customerAddress: String(s.customerAddress),
        paymentMethod: String(s.paymentMethod),
        paymentStatus: String(s.paymentStatus),
        status: String(s.status),
        subtotal: toNumber(s.subtotal),
        discount: toNumber(s.discount),
        grandTotal: toNumber(s.grandTotal),
        items: (s.items ?? []).map((i) => ({
          productName: String(i.productName),
          brand: String(i.brand),
          unit: String(i.unit),
          quantity: toNumber(i.quantity),
          unitPrice: toNumber(i.unitPrice),
          lineTotal: toNumber(i.lineTotal),
        })),
      },
      {
        shopName: settings.shopName,
        address: settings.address,
        phone: settings.phone,
        whatsappNumber: settings.whatsappNumber,
        gstNumber: settings.gstNumber,
        currencySymbol: settings.currencySymbol,
      },
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${order.invoiceNumber}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});
