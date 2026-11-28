import PDFDocument from 'pdfkit';
import type { FullReportData } from './report.service.js';

function pdfCurrency(symbol: string, amount: number): string {
  const prefix = symbol === '₹' ? 'Rs. ' : `${symbol} `;
  return `${prefix}${amount.toFixed(2)}`;
}

export interface InvoiceOrderData {
  invoiceNumber: string;
  orderNumber: string;
  createdAt: Date | string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  subtotal: number;
  discount: number;
  grandTotal: number;
  items: Array<{
    productName: string;
    brand: string;
    unit: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
}

export interface InvoiceShopData {
  shopName: string;
  address: string;
  phone: string;
  whatsappNumber: string;
  gstNumber: string;
  currencySymbol: string;
}

export function generateInvoicePdfBuffer(
  order: InvoiceOrderData,
  shop: InvoiceShopData,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 45 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header band
    doc.rect(0, 0, doc.page.width, 95).fill('#15803D');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(20).text(shop.shopName, 45, 28);
    doc.font('Helvetica').fontSize(9.5).fillColor('#DCFCE7');
    const contactParts = [shop.address, shop.phone ? `Tel: ${shop.phone}` : '', shop.gstNumber ? `GSTIN: ${shop.gstNumber}` : ''].filter(Boolean);
    doc.text(contactParts.join('  |  ') || 'Retail Grocery Invoice', 45, 55, { width: 320 });

    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(16).text('INVOICE', 400, 28, { align: 'right', width: 150 });
    doc.font('Helvetica').fontSize(9.5).fillColor('#DCFCE7').text(order.invoiceNumber, 400, 50, { align: 'right', width: 150 });
    doc.text(`Order: ${order.orderNumber}`, 400, 64, { align: 'right', width: 150 });

    // Customer & Billing Meta
    let y = 118;
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(11).text('Bill To:', 45, y);
    doc.font('Helvetica-Bold').fontSize(10.5).text(order.customerName, 45, y + 16);
    doc.font('Helvetica').fontSize(9.5).fillColor('#475569');
    if (order.customerPhone) {
      doc.text(`Phone: ${order.customerPhone}`, 45, y + 32);
    }
    if (order.customerAddress) {
      doc.text(`Address: ${order.customerAddress}`, 45, y + 46, { width: 250 });
    }

    const formattedDate = new Date(order.createdAt).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(11).text('Invoice Details:', 340, y);
    doc.font('Helvetica').fontSize(9.5).fillColor('#475569');
    doc.text(`Date: ${formattedDate}`, 340, y + 16);
    doc.text(`Order Status: ${order.status.replace(/_/g, ' ')}`, 340, y + 31);
    doc.text(`Payment Method: ${order.paymentMethod}`, 340, y + 46);
    doc.text(`Payment Status: ${order.paymentStatus}`, 340, y + 61);

    // Table Header
    y = 215;
    doc.rect(45, y, 505, 24).fill('#F0FDF4');
    doc.fillColor('#166534').font('Helvetica-Bold').fontSize(9.5);
    doc.text('#', 53, y + 7, { width: 22 });
    doc.text('Item', 78, y + 7, { width: 205 });
    doc.text('Qty', 288, y + 7, { width: 70, align: 'right' });
    doc.text('Unit Price', 365, y + 7, { width: 85, align: 'right' });
    doc.text('Total', 455, y + 7, { width: 88, align: 'right' });

    y += 30;
    doc.font('Helvetica').fontSize(9.5).fillColor('#1E293B');

    order.items.forEach((item, idx) => {
      if (y > 720) {
        doc.addPage();
        y = 50;
      }
      const label = item.brand ? `${item.productName} (${item.brand})` : item.productName;
      doc.text(String(idx + 1), 53, y, { width: 22 });
      doc.text(label, 78, y, { width: 205 });
      doc.text(`${item.quantity} ${item.unit}`, 288, y, { width: 70, align: 'right' });
      doc.text(pdfCurrency(shop.currencySymbol, item.unitPrice), 365, y, { width: 85, align: 'right' });
      doc.text(pdfCurrency(shop.currencySymbol, item.lineTotal), 455, y, { width: 88, align: 'right' });
      y += 22;
      doc.moveTo(45, y - 5).lineTo(550, y - 5).strokeColor('#E2E8F0').lineWidth(0.5).stroke();
    });

    // Totals box
    y += 14;
    if (y > 700) {
      doc.addPage();
      y = 50;
    }

    doc.font('Helvetica').fontSize(10).fillColor('#475569');
    doc.text('Subtotal:', 350, y, { width: 95, align: 'right' });
    doc.fillColor('#0F172A').text(pdfCurrency(shop.currencySymbol, order.subtotal), 455, y, { width: 88, align: 'right' });

    y += 18;
    doc.fillColor('#475569').text('Discount:', 350, y, { width: 95, align: 'right' });
    doc.fillColor('#0F172A').text(`- ${pdfCurrency(shop.currencySymbol, order.discount)}`, 455, y, { width: 88, align: 'right' });

    y += 22;
    doc.rect(345, y - 5, 205, 26).fill('#15803D');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(11);
    doc.text('Grand Total:', 352, y + 2, { width: 95, align: 'right' });
    doc.text(pdfCurrency(shop.currencySymbol, order.grandTotal), 455, y + 2, { width: 88, align: 'right' });

    doc.fillColor('#64748B').font('Helvetica').fontSize(9).text(
      `Thank you for shopping with ${shop.shopName}!`,
      45,
      760,
      { align: 'center', width: 505 },
    );

    doc.end();
  });
}

export function generateReportPdfBuffer(
  report: FullReportData,
  shopName: string,
  currencySymbol: string,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.rect(0, 0, doc.page.width, 78).fill('#15803D');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(18).text(`${shopName} — Business Report`, 40, 22);
    doc.font('Helvetica').fontSize(9.5).fillColor('#DCFCE7').text(
      `Period: ${report.range.from.slice(0, 10)} to ${report.range.to.slice(0, 10)}   |   Generated: ${report.generatedAt.slice(0, 10)}`,
      40,
      48,
    );

    let y = 98;
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12).text('Executive Summary', 40, y);
    y += 20;
    doc.font('Helvetica').fontSize(10).fillColor('#334155');
    doc.text(`Total Confirmed/Delivered Orders: ${report.summary.totalOrders}`, 40, y);
    doc.text(`Total Revenue: ${pdfCurrency(currencySymbol, report.summary.totalRevenue)}`, 290, y);
    y += 16;
    doc.text(`Total Cost (COGS): ${pdfCurrency(currencySymbol, report.summary.totalCost)}`, 40, y);
    doc.text(`Gross Profit: ${pdfCurrency(currencySymbol, report.summary.totalProfit)} (${report.summary.profitMarginPercent}%)`, 290, y);

    // Best Selling Products
    y += 32;
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12).text('Best-Selling Products (Top 15)', 40, y);
    y += 18;
    doc.rect(40, y, 515, 20).fill('#F0FDF4');
    doc.fillColor('#166534').font('Helvetica-Bold').fontSize(9);
    doc.text('Product', 46, y + 6, { width: 210 });
    doc.text('Qty Sold', 260, y + 6, { width: 70, align: 'right' });
    doc.text('Revenue', 340, y + 6, { width: 100, align: 'right' });
    doc.text('Profit', 450, y + 6, { width: 98, align: 'right' });
    y += 24;

    doc.font('Helvetica').fontSize(9).fillColor('#1E293B');
    for (const item of report.bestSellingProducts.slice(0, 15)) {
      if (y > 740) {
        doc.addPage();
        y = 45;
      }
      doc.text(item.productName, 46, y, { width: 210 });
      doc.text(`${item.quantitySold} ${item.unit}`, 260, y, { width: 70, align: 'right' });
      doc.text(pdfCurrency(currencySymbol, item.revenue), 340, y, { width: 100, align: 'right' });
      doc.text(pdfCurrency(currencySymbol, item.profit), 450, y, { width: 98, align: 'right' });
      y += 18;
    }

    // Daily Sales Summary
    y += 20;
    if (y > 680) {
      doc.addPage();
      y = 45;
    }
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12).text('Daily Sales & Profit (Recent 15 Days)', 40, y);
    y += 18;
    doc.rect(40, y, 515, 20).fill('#F0FDF4');
    doc.fillColor('#166534').font('Helvetica-Bold').fontSize(9);
    doc.text('Date', 46, y + 6, { width: 120 });
    doc.text('Orders', 180, y + 6, { width: 70, align: 'right' });
    doc.text('Revenue', 280, y + 6, { width: 120, align: 'right' });
    doc.text('Profit', 420, y + 6, { width: 125, align: 'right' });
    y += 24;

    doc.font('Helvetica').fontSize(9).fillColor('#1E293B');
    for (const row of report.dailySales.slice(0, 15)) {
      if (y > 740) {
        doc.addPage();
        y = 45;
      }
      doc.text(row.period, 46, y, { width: 120 });
      doc.text(String(row.orders), 180, y, { width: 70, align: 'right' });
      doc.text(pdfCurrency(currencySymbol, row.revenue), 280, y, { width: 120, align: 'right' });
      doc.text(pdfCurrency(currencySymbol, row.profit), 420, y, { width: 125, align: 'right' });
      y += 18;
    }

    // Inventory Snapshot
    doc.addPage();
    y = 45;
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12).text('Inventory Report', 40, y);
    y += 18;
    doc.rect(40, y, 515, 20).fill('#F0FDF4');
    doc.fillColor('#166534').font('Helvetica-Bold').fontSize(9);
    doc.text('Product', 46, y + 6, { width: 185 });
    doc.text('Category', 235, y + 6, { width: 95 });
    doc.text('Stock', 335, y + 6, { width: 70, align: 'right' });
    doc.text('Cost Value', 415, y + 6, { width: 75, align: 'right' });
    doc.text('Status', 495, y + 6, { width: 55, align: 'right' });
    y += 24;

    doc.font('Helvetica').fontSize(8.5).fillColor('#1E293B');
    for (const inv of report.inventoryReport) {
      if (y > 750) {
        doc.addPage();
        y = 45;
      }
      doc.text(inv.name, 46, y, { width: 185 });
      doc.text(inv.category, 235, y, { width: 95 });
      doc.text(`${inv.availableQuantity} ${inv.unit}`, 335, y, { width: 70, align: 'right' });
      doc.text(pdfCurrency(currencySymbol, inv.stockCostValue), 415, y, { width: 75, align: 'right' });
      doc.text(inv.status.replace(/_/g, ' '), 495, y, { width: 55, align: 'right' });
      y += 17;
    }

    doc.end();
  });
}
