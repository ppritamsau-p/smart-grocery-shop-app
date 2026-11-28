const rawBase = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
export const API_BASE_URL = rawBase.replace(/\/+$/, '');

export function resolveImageUrl(imageUrl?: string | null): string | null {
  if (!imageUrl) return null;
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://') || imageUrl.startsWith('data:')) {
    return imageUrl;
  }
  return `${API_BASE_URL}${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}`;
}

export function formatCurrency(amount: number, symbol = '₹'): string {
  const num = Number(amount) || 0;
  const formatted = Number.isInteger(num) ? num.toLocaleString('en-IN') : num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${symbol}${formatted}`;
}

export function formatQuantity(qty: number): string {
  const num = Number(qty) || 0;
  return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/\.?0+$/, '');
}

export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function normalizeWhatsAppDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppOrderPreview(params: {
  items: Array<{ name: string; quantity: number; unit: string; sellingPrice: number }>;
  customerName: string;
  address: string;
  paymentMethod: string;
  currencySymbol?: string;
}): { message: string; total: number } {
  const currency = params.currencySymbol ?? '₹';
  let total = 0;
  const lines = params.items.map((item, idx) => {
    const lineTotal = Number((item.quantity * item.sellingPrice).toFixed(2));
    total = Number((total + lineTotal).toFixed(2));
    return `${idx + 1}. ${item.name} - ${formatQuantity(item.quantity)} ${item.unit} × ${currency}${formatQuantity(item.sellingPrice)} = ${currency}${formatQuantity(lineTotal)}`;
  });

  const message = [
    'Hello! I want to order groceries.',
    '',
    ...lines,
    '',
    `Total: ${currency}${formatQuantity(total)}`,
    '',
    `Customer Name: ${params.customerName}`,
    `Address: ${params.address}`,
    `Payment Method: ${params.paymentMethod}`,
    '',
    'Please confirm my order.',
  ].join('\n');

  return { message, total };
}

export function buildWhatsAppUrl(shopWhatsAppNumber: string, message: string): string {
  const digits = normalizeWhatsAppDigits(shopWhatsAppNumber);
  if (!digits) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
