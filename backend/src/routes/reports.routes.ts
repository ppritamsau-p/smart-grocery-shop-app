import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAdminAuth } from '../middleware/auth.js';
import { generateReportExcelBuffer } from '../services/excel.service.js';
import { generateReportPdfBuffer } from '../services/pdf.service.js';
import { generateFullReport } from '../services/report.service.js';

export const reportsRouter = Router();
reportsRouter.use(requireAdminAuth);

function parseDateRange(query: Record<string, unknown>): { from?: Date; to?: Date } {
  const fromStr = typeof query.from === 'string' && query.from ? query.from : undefined;
  const toStr = typeof query.to === 'string' && query.to ? query.to : undefined;
  const from = fromStr ? new Date(fromStr) : undefined;
  const to = toStr ? new Date(toStr) : undefined;
  return {
    from: from && !Number.isNaN(from.getTime()) ? from : undefined,
    to: to && !Number.isNaN(to.getTime()) ? to : undefined,
  };
}

reportsRouter.get('/', async (req, res, next) => {
  try {
    const { from, to } = parseDateRange(req.query);
    const report = await generateFullReport(from, to);
    res.json({ report });
  } catch (err) {
    next(err);
  }
});

reportsRouter.get('/export/excel', async (req, res, next) => {
  try {
    const { from, to } = parseDateRange(req.query);
    const [report, settings] = await Promise.all([
      generateFullReport(from, to),
      prisma.shopSettings.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      }),
    ]);

    const buffer = await generateReportExcelBuffer(report, settings.shopName);
    const dateTag = new Date().toISOString().slice(0, 10);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="grocery-report-${dateTag}.xlsx"`,
    );
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

reportsRouter.get('/export/pdf', async (req, res, next) => {
  try {
    const { from, to } = parseDateRange(req.query);
    const [report, settings] = await Promise.all([
      generateFullReport(from, to),
      prisma.shopSettings.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      }),
    ]);

    const buffer = await generateReportPdfBuffer(
      report,
      settings.shopName,
      settings.currencySymbol,
    );
    const dateTag = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="grocery-report-${dateTag}.pdf"`,
    );
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});
