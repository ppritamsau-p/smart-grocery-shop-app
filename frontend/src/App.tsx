import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { api, getStoredAdminToken, setStoredAdminToken } from './lib/api';
import { CartProvider } from './lib/cart';
import { ToastProvider } from './components/ui/Toast';
import type { AdminUser, ShopPublicSettings } from './types';
import { StorefrontPage } from './pages/StorefrontPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminLayout } from './components/admin/AdminLayout';
import { DashboardPage } from './pages/admin/DashboardPage';
import { ProductsPage } from './pages/admin/ProductsPage';
import { InventoryPage } from './pages/admin/InventoryPage';
import { OrdersPage } from './pages/admin/OrdersPage';
import { ReportsPage } from './pages/admin/ReportsPage';
import { SettingsPage } from './pages/admin/SettingsPage';

function AdminShell() {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [shop, setShop] = useState<ShopPublicSettings>({
    shopName: 'GreenBasket Smart Grocery',
    tagline: '',
    whatsappNumber: '',
    phone: '',
    address: '',
    currencySymbol: '₹',
    liveWebsiteUrl: '',
  });

  function loadShop() {
    api
      .get<{ shop: ShopPublicSettings }>('/api/storefront/init')
      .then((res) => setShop(res.shop))
      .catch(() => {});
  }

  useEffect(() => {
    loadShop();
    const token = getStoredAdminToken();
    if (!token) {
      // Still verify if cookie session exists
      api
        .get<{ admin: AdminUser }>('/api/auth/me')
        .then((res) => setAdmin(res.admin))
        .catch(() => setAdmin(null))
        .finally(() => setChecking(false));
      return;
    }
    api
      .get<{ admin: AdminUser }>('/api/auth/me')
      .then((res) => setAdmin(res.admin))
      .catch(() => {
        setStoredAdminToken(null);
        setAdmin(null);
      })
      .finally(() => setChecking(false));
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6FAF6] text-sm font-semibold text-emerald-900">
        Verifying admin session...
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="login"
        element={
          admin ? (
            <Navigate to="/admin" replace />
          ) : (
            <AdminLoginPage onAuthenticated={(user) => setAdmin(user)} />
          )
        }
      />
      <Route
        path=""
        element={
          admin ? (
            <AdminLayout
              admin={admin}
              title="Dashboard"
              subtitle={`Overview for ${shop.shopName}`}
              onLogout={() => setAdmin(null)}
            >
              <DashboardPage currencySymbol={shop.currencySymbol} />
            </AdminLayout>
          ) : (
            <Navigate to="/admin/login" replace />
          )
        }
      />
      <Route
        path="products"
        element={
          admin ? (
            <AdminLayout
              admin={admin}
              title="Product Catalog"
              subtitle="Manually manage products, pricing rates, and stock"
              onLogout={() => setAdmin(null)}
            >
              <ProductsPage currencySymbol={shop.currencySymbol} />
            </AdminLayout>
          ) : (
            <Navigate to="/admin/login" replace />
          )
        }
      />
      <Route
        path="inventory"
        element={
          admin ? (
            <AdminLayout
              admin={admin}
              title="Inventory & Stock History"
              subtitle="Real-time stock levels, low-stock alerts, and audit movements"
              onLogout={() => setAdmin(null)}
            >
              <InventoryPage currencySymbol={shop.currencySymbol} />
            </AdminLayout>
          ) : (
            <Navigate to="/admin/login" replace />
          )
        }
      />
      <Route
        path="orders"
        element={
          admin ? (
            <AdminLayout
              admin={admin}
              title="Orders & Billing"
              subtitle="Confirm WhatsApp & web orders, manage delivery, and print PDF invoices"
              onLogout={() => setAdmin(null)}
            >
              <OrdersPage shop={shop} />
            </AdminLayout>
          ) : (
            <Navigate to="/admin/login" replace />
          )
        }
      />
      <Route
        path="reports"
        element={
          admin ? (
            <AdminLayout
              admin={admin}
              title="Sales, Profit & Inventory Reports"
              subtitle="Daily, weekly, monthly analytics with Excel & PDF export"
              onLogout={() => setAdmin(null)}
            >
              <ReportsPage currencySymbol={shop.currencySymbol} />
            </AdminLayout>
          ) : (
            <Navigate to="/admin/login" replace />
          )
        }
      />
      <Route
        path="settings"
        element={
          admin ? (
            <AdminLayout
              admin={admin}
              title="Shop Settings & QR Code"
              subtitle="Configure WhatsApp number, invoice info, and live storefront QR code"
              onLogout={() => setAdmin(null)}
            >
              <SettingsPage onSettingsUpdated={loadShop} />
            </AdminLayout>
          ) : (
            <Navigate to="/admin/login" replace />
          )
        }
      />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <ToastProvider>
      <CartProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<StorefrontPage />} />
            <Route path="/admin/*" element={<AdminShell />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </CartProvider>
    </ToastProvider>
  );
}

export default App;
