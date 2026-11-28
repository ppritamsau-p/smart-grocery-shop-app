import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { hashPassword, signAdminToken, verifyPassword } from '../lib/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAdminAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { env } from '../config/env.js';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const setupSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  shopName: z.string().min(2).max(120).optional(),
  whatsappNumber: z.string().max(25).optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

function setAuthCookie(res: Parameters<typeof authRouter.post>[1] extends (...args: infer A) => unknown ? A[1] : never, token: string) {
  res.cookie('grocery_admin_token', token, {
    httpOnly: true,
    sameSite: env.isProduction ? 'none' : 'lax',
    secure: env.isProduction,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

authRouter.get('/setup-status', async (_req, res, next) => {
  try {
    const adminCount = await prisma.adminUser.count();
    res.json({ hasAdmin: adminCount > 0 });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/setup', async (req, res, next) => {
  try {
    const existingCount = await prisma.adminUser.count();
    if (existingCount > 0) {
      throw new AppError('Admin account is already configured. Please log in.', 403);
    }

    const body = setupSchema.parse(req.body);
    const passwordHash = await hashPassword(body.password);

    const admin = await prisma.adminUser.create({
      data: {
        email: body.email.toLowerCase().trim(),
        name: body.name.trim(),
        passwordHash,
      },
    });

    await prisma.shopSettings.upsert({
      where: { id: 1 },
      update: {
        ...(body.shopName ? { shopName: body.shopName.trim() } : {}),
        ...(body.whatsappNumber ? { whatsappNumber: body.whatsappNumber.trim() } : {}),
      },
      create: {
        id: 1,
        shopName: body.shopName?.trim() || 'GreenBasket Smart Grocery',
        whatsappNumber: body.whatsappNumber?.trim() || '',
      },
    });

    const token = signAdminToken({
      sub: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
    });

    setAuthCookie(res, token);
    res.status(201).json({
      token,
      admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const admin = await prisma.adminUser.findUnique({
      where: { email: body.email.toLowerCase().trim() },
    });

    if (!admin) {
      throw new AppError('Invalid email or password.', 401);
    }

    const valid = await verifyPassword(body.password, admin.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password.', 401);
    }

    const token = signAdminToken({
      sub: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
    });

    setAuthCookie(res, token);
    res.json({
      token,
      admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  res.clearCookie('grocery_admin_token', {
    httpOnly: true,
    sameSite: env.isProduction ? 'none' : 'lax',
    secure: env.isProduction,
  });
  res.json({ ok: true });
});

authRouter.get('/me', requireAdminAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const admin = await prisma.adminUser.findUnique({
      where: { id: req.admin!.sub },
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    });
    if (!admin) {
      throw new AppError('Admin account not found.', 401);
    }
    res.json({ admin });
  } catch (err) {
    next(err);
  }
});

authRouter.put('/password', requireAdminAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = changePasswordSchema.parse(req.body);
    const admin = await prisma.adminUser.findUnique({ where: { id: req.admin!.sub } });
    if (!admin) {
      throw new AppError('Admin account not found.', 404);
    }

    const valid = await verifyPassword(body.currentPassword, admin.passwordHash);
    if (!valid) {
      throw new AppError('Current password is incorrect.', 400);
    }

    const passwordHash = await hashPassword(body.newPassword);
    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { passwordHash },
    });

    res.json({ ok: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
});
