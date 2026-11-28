# Smart Grocery Shop Management System

A complete, production-ready Grocery Shop Management System built with **React + TypeScript + Tailwind CSS**, **Node.js + Express.js**, and **PostgreSQL + Prisma**.

## Core Modules

1. **Customer Storefront (`/`)**
   - Mobile-responsive Material 3 green-and-white storefront
   - Category filter pills, live search, and in-stock filtering
   - Real-time stock indicators (Out of Stock / Low Stock warnings)
   - Persistent shopping cart with automatic total calculation
   - **Order on WhatsApp** button that formats the itemized cart message and opens `https://wa.me/<shopNumber>?text=...` while logging a `NEW` (unconfirmed) order in the admin queue

2. **Admin Portal (`/admin`)**
   - Secure JWT + bcrypt authentication (includes first-time shop admin setup screen if no admin exists yet)
   - **Dashboard**: Total products, today's sales & profit, total orders, inventory cost/retail valuation, low-stock alerts, recent orders, and 14-day sales/profit analytics
   - **Product Management**: Full manual CRUD, image upload or URL, category, brand, unit (`kg`, `gram`, `litre`, `ml`, `packet`, `piece`), purchase/selling prices, minimum stock alerts, and quick stock adjustments
   - **Inventory Management**: Atomic stock deduction when orders are confirmed, automatic stock restoration on cancellation, negative-stock prevention, and full `StockHistory` audit log
   - **Order Management & Billing**: Status workflow (`NEW` → `CONFIRMED` → `PREPARING` → `READY_FOR_DELIVERY` → `DELIVERED` / `CANCELLED`), manual order entry with WhatsApp message auto-parser, Meta WhatsApp Business Cloud API webhook (`/api/webhooks/whatsapp`), discounts, payment status, printable invoice view, and downloadable **PDF Invoices**
   - **Reports**: Daily, weekly, and monthly sales, best-selling products, gross profit margins, inventory valuation, and **Excel (`.xlsx`) + PDF** downloads
   - **Shop Settings & QR Code**: Configure shop name, WhatsApp number, address, GSTIN, live website URL, and generate downloadable **PNG & SVG QR codes**

---

## Local Development Setup

### Prerequisites
- Node.js 20+ (LTS)
- PostgreSQL 15+

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment Variables
Copy the example files and update your credentials:
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
Edit `backend/.env` with your PostgreSQL `DATABASE_URL` and a strong `JWT_SECRET`.

### 3. Run Database Migrations & Seed Initial Admin
```bash
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:migrate
npm --prefix backend run prisma:seed
```
*(Alternatively, skip `prisma:seed` and visit `/admin/login` in the browser to complete the First-Time Shop Setup form.)*

### 4. Start Development Servers
```bash
# Terminal 1 - Backend (http://localhost:4000)
npm run dev:backend

# Terminal 2 - Frontend (http://localhost:5173)
npm run dev:frontend
```

---

## Generate Storefront QR Code (PNG & SVG)

Once your live site is deployed (do not use placeholder URLs):

```bash
npm run generate-qr -- --url https://your-live-shop.pages.dev
```
This outputs:
- `exports/qr/shop-qr-code.png`
- `exports/qr/shop-qr-code.svg`

You can also enter your live URL inside **Admin → Settings & QR** to preview and download PNG/SVG directly from the browser.

---

## Build & Test

```bash
npm run build
npm run test:backend
```

## Create Clean Source ZIP

```bash
npm run create-zip
```
Generates `Grocery-Shop.zip` in the project root excluding `node_modules`, `dist`, `.env`, and runtime uploads.
