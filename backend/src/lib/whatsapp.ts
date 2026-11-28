import crypto from 'node:crypto';

export interface WhatsAppOrderLineItem {
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  lineTotal: number;
}

export function normalizeWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function formatQty(qty: number): string {
  return Number.isInteger(qty) ? String(qty) : qty.toFixed(2).replace(/\.?0+$/, '');
}

export function buildWhatsAppOrderMessage(params: {
  items: WhatsAppOrderLineItem[];
  total: number;
  customerName: string;
  address: string;
  paymentMethod: string;
  currencySymbol?: string;
}): string {
  const currency = params.currencySymbol ?? '₹';
  const lines = params.items.map(
    (item, idx) =>
      `${idx + 1}. ${item.name} - ${formatQty(item.quantity)} ${item.unit} × ${currency}${formatQty(item.unitPrice)} = ${currency}${formatQty(item.lineTotal)}`,
  );

  return [
    'Hello! I want to order groceries.',
    '',
    ...lines,
    '',
    `Total: ${currency}${formatQty(params.total)}`,
    '',
    `Customer Name: ${params.customerName}`,
    `Address: ${params.address}`,
    `Payment Method: ${params.paymentMethod}`,
    '',
    'Please confirm my order.',
  ].join('\n');
}

export function buildWhatsAppClickToChatUrl(shopNumber: string, message: string): string {
  const normalized = normalizeWhatsAppNumber(shopNumber);
  if (!normalized) return '';
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export interface CatalogCandidate {
  id: string;
  name: string;
  brand: string;
  unit: string;
  sellingPrice: number;
  purchasePrice: number;
  availableQuantity: number;
}

export interface ParsedWhatsAppOrder {
  customerName: string;
  address: string;
  paymentMethod: string;
  matchedItems: Array<{
    productId: string;
    productName: string;
    quantity: number;
    unit: string;
    unitPrice: number;
  }>;
  unmatchedLines: string[];
}

export function parseWhatsAppOrderText(
  text: string,
  catalog: CatalogCandidate[],
): ParsedWhatsAppOrder {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let customerName = '';
  let address = '';
  let paymentMethod = 'Cash on Delivery';
  const matchedItems: ParsedWhatsAppOrder['matchedItems'] = [];
  const unmatchedLines: string[] = [];

  for (const line of lines) {
    if (/^hello!?\s*i want to order/i.test(line) || /^please confirm my order/i.test(line) || /^total\s*:/i.test(line)) {
      continue;
    }

    const nameMatch = line.match(/^customer\s*name\s*:\s*(.+)$/i);
    if (nameMatch) {
      customerName = nameMatch[1].trim();
      continue;
    }

    const addrMatch = line.match(/^address\s*:\s*(.+)$/i);
    if (addrMatch) {
      address = addrMatch[1].trim();
      continue;
    }

    const payMatch = line.match(/^payment\s*method\s*:\s*(.+)$/i);
    if (payMatch) {
      paymentMethod = payMatch[1].trim();
      continue;
    }

    // Match structured line: "1. Rice - 5 kg × ₹60 = ₹300" or "Rice - 5 kg" or "2 Rice"
    const structured = line.match(/^(?:\d+\.\s*)?(.+?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*([a-zA-Z]+)?(?:\s*[×x*].*)?$/i);
    const simpleQtyFirst = line.match(/^(?:\d+\.\s*)?(\d+(?:\.\d+)?)\s*(?:x|×|\*)?\s+(.+)$/i);

    let rawName = '';
    let qty = 1;

    if (structured) {
      rawName = structured[1].trim();
      qty = Number(structured[2]);
    } else if (simpleQtyFirst) {
      qty = Number(simpleQtyFirst[1]);
      rawName = simpleQtyFirst[2].trim();
    } else {
      rawName = line.replace(/^\d+\.\s*/, '').trim();
    }

    if (!rawName || Number.isNaN(qty) || qty <= 0) {
      unmatchedLines.push(line);
      continue;
    }

    const needle = rawName.toLowerCase();
    const exact = catalog.find((p) => p.name.toLowerCase() === needle);
    const partial =
      exact ??
      catalog.find(
        (p) =>
          p.name.toLowerCase().includes(needle) ||
          needle.includes(p.name.toLowerCase()) ||
          `${p.brand} ${p.name}`.toLowerCase().includes(needle),
      );

    if (partial) {
      matchedItems.push({
        productId: partial.id,
        productName: partial.name,
        quantity: qty,
        unit: partial.unit,
        unitPrice: partial.sellingPrice,
      });
    } else {
      unmatchedLines.push(line);
    }
  }

  return {
    customerName,
    address,
    paymentMethod,
    matchedItems,
    unmatchedLines,
  };
}

export function verifyMetaWebhookSignature(
  rawBody: Buffer | undefined,
  signatureHeader: string | undefined,
  appSecret: string,
): boolean {
  if (!appSecret) return true; // Only enforced when WHATSAPP_APP_SECRET is configured
  if (!rawBody || !signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return false;
  }
  const expected = 'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
  const sigBuf = Buffer.from(signatureHeader);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}
