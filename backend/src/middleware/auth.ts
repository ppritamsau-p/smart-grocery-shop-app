import type { NextFunction, Request, Response } from 'express';
import { verifyAdminToken, type AdminJwtPayload } from '../lib/auth.js';

export interface AuthenticatedRequest extends Request {
  admin?: AdminJwtPayload;
}

export function requireAdminAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const cookieToken = (req.cookies as Record<string, string> | undefined)?.grocery_admin_token;
  const token = bearerToken || cookieToken;

  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }

  try {
    const payload = verifyAdminToken(token);
    req.admin = payload;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
  }
}
