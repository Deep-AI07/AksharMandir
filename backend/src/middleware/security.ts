import { Request, Response, NextFunction } from 'express';
import { IS_PRODUCTION } from '../config/env.js';

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

/**
 * In-memory rate limiter with periodic cleanup of expired records.
 */
export const createRateLimiter = (
  maxAttempts = 20,
  windowMs = 60 * 1000,
  options: { methods?: string[]; message?: string } = {}
) => {
  const attempts = new Map<string, RateLimitRecord>();
  const allowedMethods = options.methods || ['POST'];
  const customMessage = options.message;

  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, rec] of attempts.entries()) {
      if (now > rec.resetTime) {
        attempts.delete(key);
      }
    }
  }, Math.max(windowMs, 60 * 1000));
  timer.unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    if (allowedMethods.length > 0 && !allowedMethods.includes(req.method)) {
      return next();
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const record = attempts.get(clientIp);

    if (record && now <= record.resetTime) {
      record.count++;
      if (record.count > maxAttempts) {
        const retryAfter = Math.ceil((record.resetTime - now) / 1000);
        res.setHeader('Retry-After', String(retryAfter));
        res.status(429).json({
          success: false,
          message: customMessage || `Too many requests. Please try again after ${retryAfter} seconds.`,
        });
        return;
      }
    } else {
      attempts.set(clientIp, { count: 1, resetTime: now + windowMs });
    }

    next();
  };
};

// Backwards-compatible export for auth routes
export const authRateLimiter = (maxAttempts = 20, windowMs = 60 * 1000) =>
  createRateLimiter(maxAttempts, windowMs, {
    methods: ['POST'],
    message: 'Too many authentication attempts. Please wait a minute and try again.',
  });

// 2. Sensitive Path Traversal & File Protection Middleware
export const sensitiveFileGuard = (req: Request, res: Response, next: NextFunction): void => {
  let url = req.originalUrl || req.url;
  try {
    url = decodeURIComponent(url);
  } catch {
    res.status(400).json({ success: false, message: 'Malformed request URI.' });
    return;
  }
  const normalizedUrl = url.toLowerCase();

  if (
    normalizedUrl.includes('..') ||
    normalizedUrl.includes('/.') ||
    normalizedUrl.includes('\\.') ||
    normalizedUrl.includes('%2e%2e')
  ) {
    res.status(403).json({
      success: false,
      message: 'Access Forbidden: Directory traversal is not permitted.',
    });
    return;
  }

  const restrictedPatterns = [
    /\.env/i,
    /\.db($|\?)/i,
    /\.sqlite/i,
    /\.prisma/i,
    /prisma[\\/]/i,
    /\.git/i,
    /\.svn/i,
    /credential/i,
    /package\.json/i,
    /tsconfig/i,
    /\.sql($|\?)/i,
  ];

  for (const pattern of restrictedPatterns) {
    if (pattern.test(normalizedUrl)) {
      res.status(403).json({
        success: false,
        message: 'Access Forbidden: Target system resource is restricted.',
      });
      return;
    }
  }

  next();
};

// 3. Security Headers Middleware (Helmet-equivalent hardening)
export const securityHeaders = (req: Request, res: Response, next: NextFunction): void => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  if (IS_PRODUCTION) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  next();
};

// 4. Input & Query Parameter Sanitizer
export const inputSanitizer = (req: Request, res: Response, next: NextFunction): void => {
  const sanitize = (obj: any): any => {
    if (!obj || typeof obj !== 'object') return obj;

    for (const key of Object.keys(obj)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        delete obj[key];
        continue;
      }

      if (typeof obj[key] === 'string') {
        obj[key] = obj[key].replace(/\0/g, '');
      } else if (typeof obj[key] === 'object' && obj[key] !== null) {
        sanitize(obj[key]);
      }
    }
    return obj;
  };

  if (req.body) sanitize(req.body);
  if (req.query) sanitize(req.query);
  if (req.params) sanitize(req.params);

  next();
};
