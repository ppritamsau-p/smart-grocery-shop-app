export type ProductUnit = 'kg' | 'gram' | 'litre' | 'ml' | 'packet' | 'piece';

export type OrderStatus =
  | 'NEW'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export type OrderSource = 'WEBSITE' | 'WHATSAPP' | 'WHATSAPP_WEBHOOK' | 'ADMIN_MANUAL';

export type PaymentStatus = 'PENDING' | 'PAID' | 'PARTIAL' | 'REFUNDED';

export interface ShopPublicSettings {
  shopName: string;
  tagline: string;
  whatsappNumber: string;
  phone: string;
  address: string;
  currencySymbol: string;
  liveWebsiteUrl: string;
}

export interface ShopSettings extends ShopPublicSettings {
  id: number;
  gstNumber: string;
  whatsappWebhookVerifyToken: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  name: string;
  imageUrl: string | null;
  category: string;
  brand: string;
  unit: ProductUnit;
  purchasePrice?: number;
  sellingPrice: number;
  availableQuantity: number;
  minStockAlert: number;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminProduct extends Product {
  purchasePrice: number;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string | null;
  productName: string;
  brand: string;
  unit: string;
  quantity: number;
  purchasePrice: number;
  unitPrice: number;
  lineTotal: number;
}

export interface OrderStatusHistory {
  id: string;
  orderId: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string;
  changedBy: string;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  source: OrderSource;
  status: OrderStatus;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  subtotal: number;
  discount: number;
  grandTotal: number;
  stockDeducted: boolean;
  whatsappRawText: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
  deliveredAt: string | null;
  items: OrderItem[];
  statusHistory?: OrderStatusHistory[];
}

export interface StockHistoryEntry {
  id: string;
  productId: string;
  changeType: 'INITIAL' | 'RESTOCK' | 'MANUAL_ADJUSTMENT' | 'ORDER_CONFIRMED' | 'ORDER_CANCELLED' | 'RETURN';
  quantityChange: number;
  previousQty: number;
  newQty: number;
  reason: string;
  orderId: string | null;
  createdBy: string;
  createdAt: string;
  product?: { id: string; name: string; unit: string; brand: string };
  order?: { id: string; orderNumber: string } | null;
}

export interface DashboardSummary {
  metrics: {
    totalProducts: number;
    todaySales: number;
    todayOrdersCount: number;
    todayProfit: number;
    totalOrders: number;
    pendingConfirmationCount: number;
    totalInventoryValue: number;
    totalInventoryRetailValue: number;
    lowStockCount: number;
    outOfStockCount: number;
  };
  statusBreakdown: Record<string, number>;
  lowStockAlerts: AdminProduct[];
  recentOrders: Order[];
  salesAnalytics: Array<{ date: string; sales: number; profit: number; orders: number }>;
}

export interface FullReport {
  generatedAt: string;
  range: { from: string; to: string };
  summary: {
    totalOrders: number;
    totalRevenue: number;
    totalCost: number;
    totalProfit: number;
    profitMarginPercent: number;
    totalDiscount: number;
  };
  dailySales: Array<{ period: string; orders: number; revenue: number; cost: number; profit: number }>;
  weeklySales: Array<{ period: string; orders: number; revenue: number; cost: number; profit: number }>;
  monthlySales: Array<{ period: string; orders: number; revenue: number; cost: number; profit: number }>;
  bestSellingProducts: Array<{
    productId: string | null;
    productName: string;
    unit: string;
    quantitySold: number;
    revenue: number;
    cost: number;
    profit: number;
  }>;
  inventoryReport: Array<{
    id: string;
    name: string;
    category: string;
    brand: string;
    unit: string;
    availableQuantity: number;
    minStockAlert: number;
    purchasePrice: number;
    sellingPrice: number;
    stockCostValue: number;
    stockRetailValue: number;
    status: 'OUT_OF_STOCK' | 'LOW_STOCK' | 'IN_STOCK';
  }>;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: string;
}
