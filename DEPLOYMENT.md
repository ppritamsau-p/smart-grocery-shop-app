# Production Deployment Guide

This application is architected with a decoupled **Cloudflare Pages** frontend, a **Node.js + Express** backend, and a managed **PostgreSQL** database.

---

## 1. Production Database (PostgreSQL)

Choose any managed PostgreSQL provider:
- **Neon** (`neon.tech`)
- **Supabase** (`supabase.com`)
- **Render PostgreSQL** (configured in `render.yaml`)
- **Railway PostgreSQL**

Copy the production connection string (`postgresql://USER:PASSWORD@HOST:5432/DB?sslmode=require`).

---

## 2. Backend Deployment (Render / Railway / Docker)

### Option A: Deploy to Render (Recommended)
1. Push this repository to GitHub/GitLab.
2. In Render, click **New → Blueprint** and select `render.yaml` (or create a Web Service manually with Root Directory `backend`).
3. Configure environment variables in Render Dashboard:
   - `NODE_ENV=production`
   - `DATABASE_URL=<your-production-postgres-url>`
   - `JWT_SECRET=<random-64-character-hex-string>`
   - `FRONTEND_URL=https://your-shop.pages.dev` (comma-separated if you also use a custom domain)
   - `WHATSAPP_WEBHOOK_VERIFY_TOKEN=<your-secret-verify-token>` *(optional, for Meta Cloud API)*
   - `WHATSAPP_APP_SECRET=<meta-app-secret>` *(optional, enables HMAC-SHA256 verification)*
4. Build & Start commands:
   - **Build**: `npm ci && npx prisma generate && npm run build`
   - **Start**: `npx prisma migrate deploy && node dist/server.js`
5. Verify health endpoint: `GET https://your-backend-url/api/health`.

### Option B: Docker Hosting (Fly.io, VPS, DigitalOcean, Cloud Run)
```bash
cd backend
docker build -t smart-grocery-backend .
docker run -d -p 4000:4000 --env-file .env smart-grocery-backend
```
> **Note on Product Images**: If using ephemeral containers (like Render free tier), paste external HTTPS image URLs (e.g., Cloudinary / S3 / R2) or mount a persistent volume at `/app/uploads`.

---

## 3. Frontend Deployment (Cloudflare Pages)

1. Connect your repository to **Cloudflare Pages** (or deploy via Wrangler CLI).
2. Configure build settings:
   - **Root directory**: `frontend`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. Add Cloudflare Pages Environment Variable:
   - `VITE_API_URL=https://your-backend-url` *(no trailing slash)*
4. `frontend/public/_redirects` is already included (`/* /index.html 200`) so `/admin/*` client routes work on page refresh.

Or deploy directly via Wrangler CLI:
```bash
cd frontend
npm ci
VITE_API_URL=https://your-backend-url npm run build
npx wrangler pages deploy dist --project-name=smart-grocery-shop
```

---

## 4. Initial Shop Setup & WhatsApp Configuration

1. Visit `https://your-shop.pages.dev/admin/login`.
2. Complete the **First-Time Shop Setup** form (or run `npm run prisma:seed` once against the production DB).
3. Go to **Admin → Settings & QR**:
   - Enter your **Shop WhatsApp Number** (with country code, e.g. `919876543210`).
   - Enter your **Live Storefront URL** (`https://your-shop.pages.dev`).
   - Click **Save Shop Settings**.
   - Download your **PNG** and **SVG** QR codes directly from the Settings card, or run:
     ```bash
     npm run generate-qr -- --url https://your-shop.pages.dev
     ```

---

## 5. Optional: WhatsApp Business Cloud API Webhook

1. In Meta for Developers → WhatsApp → Configuration:
   - **Callback URL**: `https://your-backend-url/api/webhooks/whatsapp`
   - **Verify Token**: Match `WHATSAPP_WEBHOOK_VERIFY_TOKEN` in backend `.env` or Admin Settings.
2. Subscribe to `messages` webhook fields.
3. Incoming customer text messages matching your product catalog automatically create **New (Unconfirmed)** orders in Admin → Orders without reducing inventory until confirmed by the shop owner.
