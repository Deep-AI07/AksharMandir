# Akshar Mandir — Handcrafted Wooden Temples E-Commerce & Admin CMS

Full-stack e-commerce storefront and Admin CMS for **Akshar Mandir** (*MFG Wooden Temple Since 1996* — Jam Khambhalia, Gujarat), featuring Folding Mandirs, Hand Carving temples, N.R.I. Special Mandirs, and Customize Designs.

- **Live Storefront:** https://akshar-mandir.vercel.app
- **Backend API:** https://aksharmandir.onrender.com

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, React Router, Lucide Icons, `jspdf` + `html2canvas` (on-demand PDF invoices)
- **Backend:** Node.js, Express, TypeScript, Prisma ORM, JWT Authentication, `bcryptjs`, Multer
- **Database:** PostgreSQL (**Neon** serverless Postgres in production; SQLite supported for local development)
- **Deployment & Storage:** Vercel (frontend + API/upload proxy), Render (backend API), Cloudinary CDN / PostgreSQL `UploadedAsset` fallback, Brevo Email API

---

## Key Features

### Customer Storefront
- **Catalog & Product Showcase:** Category browsing, filtering, sorting, quick view, wishlist, and cart management.
- **Custom Mandir Configurator (`/custom-mandir`):** Bespoke size, timber, carving style, and reference image upload requests.
- **Checkout & Payments (`/checkout`):** Default **Cash on Delivery (COD)** plus admin-toggleable **UPI ID / QR Code** payments.
- **Live Order Tracking (`/track-order`):** Public and authenticated order lookup by Order Number + Email/Mobile with live crafting/dispatch timeline and 1-page tax invoice print & PDF download.
- **Account & Security:** Registration redirecting to login, visibility toggles on password inputs, saved addresses, and email OTP password reset (`/forgot-password`).

### Admin Control Center (`/admin`)
- **Catalog & Inventory:** Full CRUD for products, categories, galleries, stock, and status flags.
- **Orders, Payments & Reports:** Manage order/delivery statuses, verify UPI/COD settlements, enable/disable UPI/QR payment and upload merchant QR code photo, and view sales reports.
- **Store Settings & CMS:** Live editing of announcement bar, hero/heritage story text, store logo, contact details, and dynamic Founder / Owner / Co-Owner showcase cards.
- **Customers & Inquiries:** Role management (`CUSTOMER` / `ADMIN`), temporary password generator, customer inquiries, and review moderation.

---

## Project Structure

```text
AksharMandir/
├── frontend/          # React + TypeScript + Vite web application (deployed on Vercel)
└── backend/           # Express + TypeScript + Prisma API server (deployed on Render)
```

---

## Local Development

1. **Install dependencies:**
   ```bash
   npm install --prefix backend
   npm install --prefix frontend
   ```

2. **Configure environment variables:**
   - `backend/.env`: `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL`
   - Optional production services on Render:
     - `DATABASE_URL` (Neon `postgresql://...` — `backend/scripts/db-prepare.mjs` auto-switches Prisma to PostgreSQL and seeds empty databases)
     - `BREVO_API_KEY` + `EMAIL_FROM` (Email OTP delivery for password resets)
     - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (CDN image hosting)

3. **Run development servers:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:3000`
   - Backend API: `http://localhost:5000`
