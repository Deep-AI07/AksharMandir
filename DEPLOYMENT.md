# 🛕 Akshar Mandir - Production Deployment Guide

This guide provides end-to-end instructions for deploying the **Akshar Mandir** full-stack e-commerce web application to production.

---

## 📋 Architecture Overview

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Motion.
  - Generates static assets in `frontend/dist/`.
  - Configured with client-side SPA routing and `/api` + `/uploads` proxy rewrites in `frontend/vercel.json`.
- **Backend**: Node.js, Express, TypeScript, Prisma ORM.
  - Compiles TypeScript to `backend/dist/`.
  - Includes REST APIs (`/api/products`, `/api/orders`, `/api/auth`, `/api/cart`, `/api/coupons`, `/api/content`, etc.).
- **Database**: Prisma ORM.
  - **Production**: PostgreSQL (Neon serverless Postgres via `DATABASE_URL`). `backend/scripts/db-prepare.mjs` automatically switches the Prisma datasource to `postgresql`, pushes the schema, and seeds empty databases on startup.
  - **Local Development**: SQLite (`file:./dev.db`, ignored by Git via `.gitignore`).

---

## 🚀 Deployment Options

### Option 1: Vercel (Frontend) + Render (Backend) + Neon (PostgreSQL) `[Recommended]`

This architecture separates the static frontend CDN from the backend API and serverless PostgreSQL database for persistence and scale.

#### Step 1: Provision PostgreSQL Database (Neon)
1. Create a PostgreSQL database on [Neon](https://neon.tech).
2. Copy the pooled PostgreSQL connection string (`postgresql://...`).

#### Step 2: Deploy Backend (Render / Railway / Fly.io)
1. Push this repository to GitHub or GitLab.
2. In [Render.com](https://render.com) or [Railway.app](https://railway.app), create a new **Web Service** linked to your repository.
3. Configure the service settings:
   - **Root Directory**: `backend`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm run start`
   - **Node Version**: `>= 18.x`
4. Set the Environment Variables (never commit real values to Git):
   ```env
   NODE_ENV=production
   PORT=5000
   JWT_SECRET=<GENERATE_64_CHAR_RANDOM_HEX_SECRET>
   JWT_EXPIRES_IN=7d
   DATABASE_URL=<YOUR_NEON_POSTGRES_CONNECTION_STRING>
   FRONTEND_URL=https://your-frontend-domain.vercel.app
   ALLOWED_ORIGINS=https://your-frontend-domain.vercel.app
   SEED_ADMIN_EMAIL=<YOUR_ADMIN_EMAIL>
   SEED_ADMIN_PASSWORD=<STRONG_INITIAL_ADMIN_PASSWORD>
   ```
   *(Generate a strong `JWT_SECRET` locally with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)*
5. Deploy the backend service and copy its public URL (e.g., `https://akshar-mandir-api.onrender.com`).
6. Test API health by visiting: `https://akshar-mandir-api.onrender.com/api/health`

#### Step 3: Deploy Frontend (Vercel)
1. In [Vercel](https://vercel.com), click **Add New Project** and import the same repository.
2. Set the Project Configuration:
   - **Root Directory**: `frontend`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Check `frontend/vercel.json` so `/api/(.*)` and `/uploads/(.*)` rewrite to your Render backend URL (or set `VITE_API_URL` if calling the backend directly).
4. Click **Deploy**. Vercel will build the frontend with full SPA routing support.

---

### Option 2: Unified Single Service (Render, Railway, VPS, EC2, or Docker)

The backend is pre-configured to automatically serve `frontend/dist` and handle client-side SPA routing when both are built together.

1. In your host dashboard or terminal, build both frontend and backend:
   ```bash
   npm run build
   ```
2. Start the unified production server:
   ```bash
   npm run start
   ```
3. The server runs on `http://0.0.0.0:5000` (or the dynamic `$PORT` provided by your cloud host) serving both the frontend web app and the `/api` routes on the exact same domain.

---

## 🔑 Environment Variables Reference

### Backend (`backend/.env`)

| Variable | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `PORT` | No | `5000` | Port for the backend server |
| `NODE_ENV` | Yes | `production` | Enables production security headers and strict CORS/JWT checks |
| `JWT_SECRET` | Yes | - | Strong random secret (`>= 32` chars) for signing JWT tokens (server refuses to start in prod if missing) |
| `JWT_EXPIRES_IN` | No | `7d` | Token lifetime |
| `DATABASE_URL` | Yes | `file:./dev.db` | Prisma database connection string (`postgresql://...` in production) |
| `FRONTEND_URL` | Yes | `http://localhost:3000` | Primary allowed CORS origin |
| `ALLOWED_ORIGINS` | No | - | Comma-separated additional allowed CORS origins |
| `SEED_ADMIN_EMAIL` | No | `admin@aksharmandir.com` | Initial admin email used only when seeding an empty database |
| `SEED_ADMIN_PASSWORD` | Rec. | Random generated | Initial admin password used when seeding an empty database (remove or rotate after first login) |
| `BREVO_API_KEY` | Rec. | - | Brevo transactional email API key for password reset OTP emails |
| `EMAIL_FROM` | Rec. | - | Verified sender email address in Brevo |
| `EMAIL_FROM_NAME` | No | `Akshar Mandir` | Sender display name on transactional emails |
| `CLOUDINARY_CLOUD_NAME` | Rec. | - | Cloudinary cloud name for persistent CDN uploads |
| `CLOUDINARY_API_KEY` | Rec. | - | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Rec. | - | Cloudinary API secret |
| `PAYMENT_MODE` | No | `manual` | `manual` for Cash on Delivery + toggleable UPI ID / QR verification |
| `STORE_UPI_ID` | No | - | Merchant UPI VPA used when UPI/QR payment is enabled |
| `STORE_NAME` | No | `Akshar Mandir` | Brand name for invoice headers |
| `STORE_PHONE` | No | `+91 9998954673` | Customer care phone |
| `STORE_EMAIL` | No | `vadgamadipak9696@gmail.com` | Customer care email |

### Frontend (`frontend/.env`)

| Variable | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `VITE_API_URL` | No | `/api` (via Vercel rewrite) | Full URL to API (e.g. `https://api.yourdomain.com/api`). Leave empty when using `vercel.json` proxy rewrites. |

---

## 🗄️ Database & Initial Data

The application database is seeded with clean catalog & store defaults only when empty.

### Database Contents:
- **Handcrafted Mandirs** with specifications, wood types, finishes, dimensions, and imagery.
- **Categories & Store CMS Sections**: Categories, branding, Founder/Owner showcase, and initial store info.
- **Zero Mock Orders / Zero Fake Carts**: Real-time customer data only.

### Initializing a Fresh Database:
If deploying on a new database:
```bash
# Push schema and auto-seed if empty
npm --prefix backend start
```
Or manually:
```bash
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:push
SEED_ADMIN_PASSWORD="<STRONG_PASSWORD>" npm --prefix backend run prisma:seed
```

---

## 🛡️ Administrator Account Security

- Never store real admin passwords in Git, `DEPLOYMENT.md`, or `.env.example`.
- Set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in your host's private Environment Variables panel only for initial empty-database bootstrap, or omit `SEED_ADMIN_PASSWORD` during a manual CLI seed to auto-generate a one-time random password.
- Access the Admin Control Center at `/admin/login` and immediately rotate your password via the account security controls after first sign-in.

---

## 🧪 Post-Deployment Sanity Checklist

1. [ ] **Health Endpoint**: Navigate to `https://<your-backend>/api/health` — should return `{"status":"healthy"}`.
2. [ ] **Catalog Display**: Home page, `/mandirs`, and `/category/:slug` display all handcrafted mandir products.
3. [ ] **Live Cart & Wishlist**: Adding a product to cart updates badge counters instantly and persists across navigation.
4. [ ] **Checkout Flow**: Address submission, payment selection (COD / UPI QR), coupon verification, and order placement.
5. [ ] **Order Tracking**: Newly placed orders generate unique `AKM-YYYY-XXXX` tracking IDs, downloadable 1-page PDF invoices, and live order statuses.
6. [ ] **Admin Dashboard**: Sign in at `/admin/login` with your configured private credentials to manage products, categories, store content, and customer orders.

---

*Akshar Mandir is ready for live publishing!*
