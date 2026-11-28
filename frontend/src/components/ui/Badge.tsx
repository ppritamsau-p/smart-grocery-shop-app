import React from 'react';
import type { OrderSource, OrderStatus, PaymentStatus } from '../../types';

const toneClasses: Record<string, string> = {
  green: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-100 text-amber-800 border-amber-200',
  red: 'bg-red-100 text-red-800 border-red-200',
  blue: 'bg-sky-100 text-sky-800 border-sky-200',
  purple: 'bg-violet-100 text-violet-800 border-violet-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

export function Badge({
  children,
  tone = 'slate',
}: {
  children: React.ReactNode;
  tone?: keyof typeof toneClasses;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${toneClasses[tone]}`}
    >
      {children}
    </span>
  );
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const map: Record<OrderStatus, { label: string; tone: keyof typeof toneClasses }> = {
    NEW: { label: 'New (Unconfirmed)', tone: 'amber' },
    CONFIRMED: { label: 'Confirmed', tone: 'blue' },
    PREPARING: { label: 'Preparing', tone: 'purple' },
    READY_FOR_DELIVERY: { label: 'Ready for Delivery', tone: 'green' },
    DELIVERED: { label: 'Delivered', tone: 'green' },
    CANCELLED: { label: 'Cancelled', tone: 'red' },
  };
  const cfg = map[status];
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const map: Record<PaymentStatus, { label: string; tone: keyof typeof toneClasses }> = {
    PENDING: { label: 'Pending', tone: 'amber' },
    PAID: { label: 'Paid', tone: 'green' },
    PARTIAL: { label: 'Partial', tone: 'blue' },
    REFUNDED: { label: 'Refunded', tone: 'slate' },
  };
  const cfg = map[status];
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

export function OrderSourceBadge({ source }: { source: OrderSource }) {
  const map: Record<OrderSource, { label: string; tone: keyof typeof toneClasses }> = {
    WEBSITE: { label: 'Website', tone: 'blue' },
    WHATSAPP: { label: 'WhatsApp', tone: 'green' },
    WHATSAPP_WEBHOOK: { label: 'WA Webhook', tone: 'green' },
    ADMIN_MANUAL: { label: 'Admin Entry', tone: 'slate' },
  };
  const cfg = map[source];
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}
