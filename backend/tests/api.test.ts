import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  buildWhatsAppClickToChatUrl,
  buildWhatsAppOrderMessage,
  normalizeWhatsAppNumber,
  parseWhatsAppOrderText,
  verifyMetaWebhookSignature,
} from '../src/lib/whatsapp.js';
import { generateInvoicePdfBuffer } from '../src/services/pdf.service.js';
import { generateReportExcelBuffer } from '../src/services/excel.service.js';

test('WhatsApp order message formatting and Click-to-Chat URL generation', () => {
  const message = buildWhatsAppOrderMessage({
    items: [
      { name: 'Rice', quantity: 5, unit: 'kg', unitPrice: 60, lineTotal: 300 },
      { name: 'Sugar', quantity: 2, unit: 'kg', unitPrice: 45, lineTotal: 90 },
      { name: 'Oil', quantity: 1, unit: 'litre', unitPrice: 150, lineTotal: 150 },
    ],
    total: 540,
    customerName: 'Aarav Sharma',
    address: '42 MG Road, Sector 4',
    paymentMethod: 'Cash on Delivery',
  });

  assert.match(message, /Hello! I want to order groceries\./);
  assert.match(message, /1\. Rice - 5 kg × ₹60 = ₹300/);
  assert.match(message, /2\. Sugar - 2 kg × ₹45 = ₹90/);
  assert.match(message, /3\. Oil - 1 litre × ₹150 = ₹150/);
  assert.match(message, /Total: ₹540/);
  assert.match(message, /Customer Name: Aarav Sharma/);
  assert.match(message, /Address: 42 MG Road, Sector 4/);
  assert.match(message, /Payment Method: Cash on Delivery/);
  assert.match(message, /Please confirm my order\./);

  assert.equal(normalizeWhatsAppNumber('98765 43210'), '919876543210');
  const url = buildWhatsAppClickToChatUrl('+91 98765-43210', message);
  assert.ok(url.startsWith('https://wa.me/919876543210?text='));
  assert.equal(decodeURIComponent(url.split('?text=')[1]), message);
});

test('WhatsApp order text parser matches catalog items and customer metadata', () => {
  const catalog = [
    {
      id: 'p1',
      name: 'Rice',
      brand: 'India Gate',
      unit: 'kg',
      sellingPrice: 60,
      purchasePrice: 48,
      availableQuantity: 50,
    },
    {
      id: 'p2',
      name: 'Sugar',
      brand: 'Madhur',
      unit: 'kg',
      sellingPrice: 45,
      purchasePrice: 38,
      availableQuantity: 30,
    },
  ];

  const text = `Hello! I want to order groceries.

1. Rice - 5 kg × ₹60 = ₹300
2. Sugar - 2 kg × ₹45 = ₹90

Total: ₹390

Customer Name: Priya Patel
Address: 12 Green Park
Payment Method: UPI on Delivery

Please confirm my order.`;

  const parsed = parseWhatsAppOrderText(text, catalog);
  assert.equal(parsed.customerName, 'Priya Patel');
  assert.equal(parsed.address, '12 Green Park');
  assert.equal(parsed.paymentMethod, 'UPI on Delivery');
  assert.equal(parsed.matchedItems.length, 2);
  assert.equal(parsed.matchedItems[0].productId, 'p1');
  assert.equal(parsed.matchedItems[0].quantity, 5);
  assert.equal(parsed.matchedItems[1].productId, 'p2');
  assert.equal(parsed.matchedItems[1].quantity, 2);
});

test('Meta WhatsApp webhook HMAC-SHA256 verification', () => {
  const secret = 'test-app-secret';
  const payload = Buffer.from(JSON.stringify({ object: 'whatsapp_business_account' }));
  const validSig =
    'sha256=' + crypto.createHmac('sha256', secret).update(payload).digest('hex');

  assert.equal(verifyMetaWebhookSignature(payload, validSig, secret), true);
  assert.equal(verifyMetaWebhookSignature(payload, 'sha256=badhash', secret), false);
});

test('PDF invoice generator produces a valid PDF buffer', async () => {
  const buf = await generateInvoicePdfBuffer(
    {
      invoiceNumber: 'INV-20261128-0001',
      orderNumber: 'ORD-20261128-0001',
      createdAt: new Date().toISOString(),
      customerName: 'Rohan Das',
      customerPhone: '9876543210',
      customerAddress: '101 Lake View',
      paymentMethod: 'Cash on Delivery',
      paymentStatus: 'PAID',
      status: 'DELIVERED',
      subtotal: 540,
      discount: 40,
      grandTotal: 500,
      items: [
        {
          productName: 'Rice',
          brand: 'India Gate',
          unit: 'kg',
          quantity: 5,
          unitPrice: 60,
          lineTotal: 300,
        },
      ],
    },
    {
      shopName: 'GreenBasket Smart Grocery',
      address: 'Main Market',
      phone: '9876543210',
      whatsappNumber: '919876543210',
      gstNumber: '',
      currencySymbol: '₹',
    },
  );

  assert.ok(Buffer.isBuffer(buf));
  assert.ok(buf.subarray(0, 5).toString('utf8') === '%PDF-');
  assert.ok(buf.length > 1000);
});

test('Excel report generator produces a valid XLSX buffer', async () => {
  const buf = await generateReportExcelBuffer(
    {
      generatedAt: new Date().toISOString(),
      range: { from: '2026-11-01T00:00:00.000Z', to: '2026-11-28T23:59:59.999Z' },
      summary: {
        totalOrders: 1,
        totalRevenue: 300,
        totalCost: 240,
        totalProfit: 60,
        profitMarginPercent: 20,
        totalDiscount: 0,
      },
      dailySales: [{ period: '2026-11-28', orders: 1, revenue: 300, cost: 240, profit: 60 }],
      weeklySales: [{ period: '2026-W48', orders: 1, revenue: 300, cost: 240, profit: 60 }],
      monthlySales: [{ period: '2026-11', orders: 1, revenue: 300, cost: 240, profit: 60 }],
      bestSellingProducts: [
        {
          productId: 'p1',
          productName: 'Rice',
          unit: 'kg',
          quantitySold: 5,
          revenue: 300,
          cost: 240,
          profit: 60,
        },
      ],
      inventoryReport: [
        {
          id: 'p1',
          name: 'Rice',
          category: 'Grains & Pulses',
          brand: 'India Gate',
          unit: 'kg',
          availableQuantity: 45,
          minStockAlert: 10,
          purchasePrice: 48,
          sellingPrice: 60,
          stockCostValue: 2160,
          stockRetailValue: 2700,
          status: 'IN_STOCK',
        },
      ],
    },
    'GreenBasket Smart Grocery',
  );

  assert.ok(Buffer.isBuffer(buf));
  // XLSX files are ZIP archives starting with PK
  assert.equal(buf.subarray(0, 2).toString('utf8'), 'PK');
  assert.ok(buf.length > 2000);
});

test('Express app health endpoint and auth guard behave securely', async () => {
  const app = createApp();

  const health = await request(app).get('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.status, 'ok');

  const unauthProducts = await request(app).get('/api/products');
  assert.equal(unauthProducts.status, 401);

  const unauthDashboard = await request(app).get('/api/dashboard');
  assert.equal(unauthDashboard.status, 401);

  const badWhatsappOrder = await request(app)
    .post('/api/storefront/whatsapp-order')
    .send({ customerName: 'A', customerAddress: 'x', items: [] });
  assert.equal(badWhatsappOrder.status, 400);
});
