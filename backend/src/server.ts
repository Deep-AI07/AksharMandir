import 'dotenv/config';
import express, { Request, Response } from 'express';
import compression from 'compression';
import cors from 'cors';
import path from 'path';
import fs from 'fs';

import { getJwtSecret, IS_PRODUCTION } from './config/env.js';
import prisma from './config/prisma.js';
import authRoutes from './routes/auth.routes.js';
import categoryRoutes from './routes/category.routes.js';
import productRoutes from './routes/product.routes.js';
import cartRoutes from './routes/cart.routes.js';
import wishlistRoutes from './routes/wishlist.routes.js';
import addressRoutes from './routes/address.routes.js';
import orderRoutes from './routes/order.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import customOrderRoutes from './routes/customOrder.routes.js';
import reviewRoutes from './routes/review.routes.js';
import couponRoutes from './routes/coupon.routes.js';
import contentRoutes from './routes/content.routes.js';
import adminRoutes from './routes/admin.routes.js';
import uploadRoutes from './routes/upload.routes.js';
import contactRoutes from './routes/contact.routes.js';
import { errorHandler } from './middleware/errorHandler.js';
import {
  sensitiveFileGuard,
  securityHeaders,
  inputSanitizer,
  authRateLimiter,
  createRateLimiter,
} from './middleware/security.js';

// Validate critical env config on startup (throws in production if JWT_SECRET is missing/weak)
getJwtSecret();

const app = express();
const PORT = process.env.PORT || 5000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

// Trust reverse proxy (Render, Railway, Vercel, Nginx) for accurate client IP rate limiting
app.set('trust proxy', 1);

// Disable Express fingerprint header
app.disable('x-powered-by');

// 0. Compress API & static payloads (gzip) for fast storefront and admin delivery
app.use(compression({ threshold: 512 }));

// 1. Security Headers
app.use(securityHeaders);

// 2. Sensitive Database & File Protection (Block direct dev.db, .env, or traversal attacks)
app.use(sensitiveFileGuard);

// 3. Configurable CORS (Strict allowlist in production)
const normalizeOrigin = (url: string) => url.trim().replace(/\/+$/, '');
const configuredOrigins = [
  ...FRONTEND_URL.split(',').map(normalizeOrigin).filter(Boolean),
  ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',').map(normalizeOrigin).filter(Boolean) : []),
  'https://akshar-mandir.vercel.app',
  ...(!IS_PRODUCTION
    ? ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:5000', 'http://127.0.0.1:5000']
    : []),
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin / server-to-server / curl without Origin header
      if (!origin) return callback(null, true);
      if (!IS_PRODUCTION || configuredOrigins.includes('*') || configuredOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS policy blocked request from origin: ${origin}`), false);
    },
    credentials: true,
  })
);

// Body Parsers & Input Sanitizer
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(inputSanitizer);

// Ensure static uploads folder exists with safe headers
const uploadsDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use(
  '/uploads',
  express.static(uploadsDir, {
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'");
    },
  })
);

// Database fallback for uploaded assets when Render's ephemeral disk resets
app.get('/uploads/:filename', async (req: Request, res: Response) => {
  try {
    const filename = path.basename(req.params.filename || '');
    if (!filename) {
      res.status(404).end();
      return;
    }
    const asset = await prisma.uploadedAsset.findUnique({ where: { filename } });
    if (!asset) {
      res.status(404).json({ success: false, message: 'Uploaded asset not found.' });
      return;
    }
    const buf = Buffer.from(asset.data, 'base64');
    res.setHeader('Content-Type', asset.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.send(buf);
  } catch {
    res.status(500).end();
  }
});

// Serve static public images folder (including mandirs gallery)
const candidateImageDirs = [
  path.resolve(process.cwd(), '../frontend/public/images'),
  path.resolve(process.cwd(), 'frontend/public/images'),
  path.resolve(process.cwd(), '../public/images'),
  path.resolve(process.cwd(), 'public/images'),
];
for (const dir of candidateImageDirs) {
  if (fs.existsSync(dir)) {
    app.use('/images', express.static(dir, { maxAge: '7d', etag: true }));
    break;
  }
}

// API Health Check (supports UptimeRobot GET/HEAD keep-alive pings)
app.get(['/health', '/api/health'], (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    service: 'Akshar Mandir Sanctum API',
    environment: process.env.NODE_ENV || 'development',
    version: '1.0.0',
  });
});

// Rate limiters for public write endpoints
const publicWriteLimiter = createRateLimiter(30, 10 * 60 * 1000, {
  methods: ['POST'],
  message: 'Too many submissions from this IP. Please wait a few minutes and try again.',
});

// API Routes Mounting
app.use('/api/auth', authRateLimiter(25, 60 * 1000), authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/addresses', addressRoutes);
app.use('/api/orders', publicWriteLimiter, orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/custom-orders', publicWriteLimiter, customOrderRoutes);
app.use('/api/reviews', publicWriteLimiter, reviewRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/contact', publicWriteLimiter, contactRoutes);

// 404 handler for unmatched API routes
app.all('/api/*', (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: `API route not found: ${req.method} ${req.originalUrl}`,
  });
});

// In production, serve the frontend dist if present
const frontendDistPath = path.resolve(process.cwd(), '../frontend/dist');
const altFrontendDistPath = path.resolve(process.cwd(), 'frontend/dist');
const localDistPath = path.resolve(process.cwd(), 'dist/public');
const staticPath = fs.existsSync(frontendDistPath)
  ? frontendDistPath
  : fs.existsSync(altFrontendDistPath)
    ? altFrontendDistPath
    : fs.existsSync(localDistPath)
      ? localDistPath
      : null;

if (staticPath) {
  app.use(express.static(staticPath));
  app.get('*', (req: Request, res: Response, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    res.sendFile(path.join(staticPath, 'index.html'));
  });
}

// Global Error Handler
app.use(errorHandler);

// Start Server
app.listen(PORT, () => {
  console.log(`=============================================`);
  console.log(`  AKSHAR MANDIR BACKEND API SERVER RUNNING  `);
  console.log(`  Port: http://localhost:${PORT}             `);
  console.log(`  Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`=============================================`);
});

export default app;
