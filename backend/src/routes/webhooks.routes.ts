import { Router, type NextFunction, type Request, type Response } from 'express';
import { env } from '../config/env.js';
import { prisma, toNumber } from '../lib/prisma.js';
import { parseWhatsAppOrderText, verifyMetaWebhookSignature } from '../lib/whatsapp.js';
import { createOrder } from '../services/order.service.js';

export const webhooksRouter = Router();

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

// Meta WhatsApp Cloud API verification handshake
webhooksRouter.get('/whatsapp', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    const settings = await prisma.shopSettings.findUnique({ where: { id: 1 } });
    const expectedToken = settings?.whatsappWebhookVerifyToken || env.whatsappWebhookVerifyToken;

    if (mode === 'subscribe' && expectedToken && token === expectedToken) {
      res.status(200).send(String(challenge ?? ''));
      return;
    }

    res.status(403).json({ error: 'Webhook verification failed.' });
  } catch (err) {
    next(err);
  }
});

// Receives WhatsApp Cloud API messages and creates NEW (unconfirmed!) orders
webhooksRouter.post('/whatsapp', async (req: RawBodyRequest, res: Response, next: NextFunction) => {
  try {
    const signature = req.header('x-hub-signature-256');
    if (!verifyMetaWebhookSignature(req.rawBody, signature, env.whatsappAppSecret)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    const payload = req.body as {
      entry?: Array<{
        changes?: Array<{
          value?: {
            contacts?: Array<{ profile?: { name?: string }; wa_id?: string }>;
            messages?: Array<{ from?: string; type?: string; text?: { body?: string } }>;
          };
        }>;
      }>;
    };

    const products = await prisma.product.findMany({ where: { isActive: true } });
    const catalog = products.map((p) => ({
      id: p.id,
      name: p.name,
      brand: p.brand,
      unit: p.unit,
      sellingPrice: toNumber(p.sellingPrice),
      purchasePrice: toNumber(p.purchasePrice),
      availableQuantity: toNumber(p.availableQuantity),
    }));

    const createdOrders: string[] = [];

    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const value = change.value;
        const contacts = value?.contacts ?? [];
        for (const msg of value?.messages ?? []) {
          if (msg.type !== 'text' || !msg.text?.body) continue;

          const parsed = parseWhatsAppOrderText(msg.text.body, catalog);
          if (parsed.matchedItems.length === 0) continue;

          const contactName =
            parsed.customerName ||
            contacts.find((c) => c.wa_id === msg.from)?.profile?.name ||
            `WhatsApp Customer (${msg.from ?? 'Unknown'})`;

          const order = await createOrder({
            customerName: contactName,
            customerPhone: msg.from ?? '',
            customerAddress: parsed.address,
            paymentMethod: parsed.paymentMethod,
            source: 'WHATSAPP_WEBHOOK',
            status: 'NEW', // Never auto-confirmed!
            whatsappRawText: msg.text.body,
            notes:
              parsed.unmatchedLines.length > 0
                ? `Unmatched lines: ${parsed.unmatchedLines.join(' | ')}`
                : '',
            items: parsed.matchedItems.map((i) => ({
              productId: i.productId,
              quantity: i.quantity,
            })),
            createdBy: 'whatsapp-webhook',
          });

          createdOrders.push(String(order.orderNumber));
        }
      }
    }

    res.status(200).json({ received: true, createdOrders });
  } catch (err) {
    next(err);
  }
});
