import crypto from 'crypto';

const INSECURE_PLACEHOLDER_SECRETS = new Set([
  '',
  'your_jwt_secret_here',
  'akshar_mandir_divine_jwt_secret_key_2026_vedic_craft',
  'secret',
  'changeme',
]);

export const isProduction = (): boolean => process.env.NODE_ENV === 'production';
export const IS_PRODUCTION = process.env.NODE_ENV === 'production';

let cachedDevJwtSecret: string | null = null;

/**
 * Returns the JWT signing secret.
 * In production, refuses to start with a missing, short, or placeholder secret.
 * In development, falls back to an ephemeral per-process random secret rather than a hardcoded string.
 */
export function getJwtSecret(): string {
  const configured = (process.env.JWT_SECRET || '').trim();

  if (configured && !INSECURE_PLACEHOLDER_SECRETS.has(configured) && configured.length >= 32) {
    return configured;
  }

  if (IS_PRODUCTION) {
    throw new Error(
      'FATAL: JWT_SECRET environment variable must be set to a strong secret (>= 32 characters) in production.'
    );
  }

  if (!cachedDevJwtSecret) {
    cachedDevJwtSecret = crypto.randomBytes(32).toString('hex');
    console.warn(
      '[Security Warning] JWT_SECRET is missing or weak in .env. Using an ephemeral random secret for this dev session.'
    );
  }
  return cachedDevJwtSecret;
}

export function getPaymentConfig() {
  const razorpayKeyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const razorpayKeySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const razorpayWebhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  const isRazorpayEnabled = Boolean(razorpayKeyId && razorpayKeySecret);
  const mode = (process.env.PAYMENT_MODE || (isRazorpayEnabled ? 'razorpay' : 'manual')).trim().toLowerCase();

  return {
    mode,
    razorpayKeyId,
    razorpayKeySecret,
    razorpayWebhookSecret,
    isRazorpayEnabled,
    upiId: (process.env.STORE_UPI_ID || '').trim(),
    merchantName: (process.env.STORE_NAME || 'Akshar Mandir').trim(),
  };
}
