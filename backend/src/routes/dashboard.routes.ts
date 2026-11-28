import { Router } from 'express';
import { requireAdminAuth } from '../middleware/auth.js';
import { getDashboardSummary } from '../services/report.service.js';

export const dashboardRouter = Router();
dashboardRouter.use(requireAdminAuth);

dashboardRouter.get('/', async (_req, res, next) => {
  try {
    const summary = await getDashboardSummary();
    res.json(summary);
  } catch (err) {
    next(err);
  }
});
