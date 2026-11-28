import { Router } from 'express';
import QRCode from 'qrcode';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { normalizeWhatsAppNumber } from '../lib/whatsapp.js';
import { requireAdminAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

export const settingsRouter = Router();
settingsRouter.use(requireAdminAuth);

const updateSettingsSchema = z.object({
  shopName: z.string().min(2).max(120).optional(),
  tagline: z.string().max(240).optional(),
  whatsappNumber: z.string().max(30).optional(),
  phone: z.string().max(30).optional(),
  address: z.string().max(400).optional(),
  gstNumber: z.string().max(40).optional(),
  currencySymbol: z.string().min(1).max(6).optional(),
  liveWebsiteUrl: z.string().max(500).optional(),
  whatsappWebhookVerifyToken: z.string().max(200).optional(),
});

settingsRouter.get('/', async (_req, res, next) => {
  try {
    const settings = await prisma.shopSettings.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

settingsRouter.put('/', async (req, res, next) => {
  try {
    const body = updateSettingsSchema.parse(req.body);
    if (body.liveWebsiteUrl && body.liveWebsiteUrl.trim() !== '') {
      try {
        const parsed = new URL(body.liveWebsiteUrl.trim());
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          throw new Error('Invalid protocol');
        }
      } catch {
        throw new AppError('Live Website URL must be a valid http:// or https:// URL.', 400);
      }
    }

    const updated = await prisma.shopSettings.upsert({
      where: { id: 1 },
      update: {
        ...(body.shopName !== undefined ? { shopName: body.shopName.trim() } : {}),
        ...(body.tagline !== undefined ? { tagline: body.tagline.trim() } : {}),
        ...(body.whatsappNumber !== undefined
          ? { whatsappNumber: normalizeWhatsAppNumber(body.whatsappNumber) }
          : {}),
        ...(body.phone !== undefined ? { phone: body.phone.trim() } : {}),
        ...(body.address !== undefined ? { address: body.address.trim() } : {}),
        ...(body.gstNumber !== undefined ? { gstNumber: body.gstNumber.trim() } : {}),
        ...(body.currencySymbol !== undefined ? { currencySymbol: body.currencySymbol.trim() } : {}),
        ...(body.liveWebsiteUrl !== undefined ? { liveWebsiteUrl: body.liveWebsiteUrl.trim() } : {}),
        ...(body.whatsappWebhookVerifyToken !== undefined
          ? { whatsappWebhookVerifyToken: body.whatsappWebhookVerifyToken.trim() }
          : {}),
      },
      create: { id: 1 },
    });

    res.json({ settings: updated });
  } catch (err) {
    next(err);
  }
});

settingsRouter.get('/qr', async (req, res, next) => {
  try {
    const settings = await prisma.shopSettings.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    const requestedUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const targetUrl = requestedUrl || settings.liveWebsiteUrl.trim();

    if (!targetUrl) {
      throw new AppError(
        'Live website URL is not configured yet. Enter your deployed website URL first.',
        400,
      );
    }

    let parsed: URL;
    try {
      parsed = new URL(targetUrl);
    } catch {
      throw new AppError('Invalid URL format for QR code generation.', 400);
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new AppError('QR code URL must start with http:// or https://', 400);
    }

    const format = typeof req.query.format === 'string' ? req.query.format : 'json';

    if (format === 'png') {
      const pngBuffer = await QRCode.toBuffer(parsed.toString(), {
        type: 'png',
        width: 512,
        margin: 2,
        color: { dark: '#14532D', light: '#FFFFFF' },
      });
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Content-Disposition', 'attachment; filename="shop-qr-code.png"');
      res.send(pngBuffer);
      return;
    }

    if (format === 'svg') {
      const svg = await QRCode.toString(parsed.toString(), {
        type: 'svg',
        width: 512,
        margin: 2,
        color: { dark: '#14532D', light: '#FFFFFF' },
      });
      res.setHeader('Content-Type', 'image/svg+xml');
      res.setHeader('Content-Disposition', 'attachment; filename="shop-qr-code.svg"');
      res.send(svg);
      return;
    }

    const [pngDataUrl, svg] = await Promise.all([
      QRCode.toDataURL(parsed.toString(), {
        width: 512,
        margin: 2,
        color: { dark: '#14532D', light: '#FFFFFF' },
      }),
      QRCode.toString(parsed.toString(), {
        type: 'svg',
        width: 512,
        margin: 2,
        color: { dark: '#14532D', light: '#FFFFFF' },
      }),
    ]);

    res.json({ url: parsed.toString(), pngDataUrl, svg });
  } catch (err) {
    next(err);
  }
});
