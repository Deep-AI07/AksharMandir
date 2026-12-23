import { Request, Response } from 'express';
import crypto from 'crypto';
import prisma from '../config/prisma.js';
import { AuthRequest } from '../middleware/auth.js';
import { getPaymentConfig } from '../config/env.js';
import { realtimeService } from '../services/realtime.service.js';

export async function getEffectivePaymentConfig() {
  const envCfg = getPaymentConfig();
  let upiId = envCfg.upiId;
  let merchantName = envCfg.merchantName;
  let enableOnlineUpiQr = false;
  let enableCOD = true;
  let qrImageUrl = '';

  try {
    const setting = await prisma.storeSetting.findUnique({ where: { key: 'PAYMENT_CONFIG' } });
    if (setting?.value) {
      const parsed = JSON.parse(setting.value);
      if (typeof parsed.upiId === 'string' && parsed.upiId.trim() !== '') {
        upiId = parsed.upiId.trim();
      }
      if (typeof parsed.merchantName === 'string' && parsed.merchantName.trim() !== '') {
        merchantName = parsed.merchantName.trim();
      }
      if (typeof parsed.qrImageUrl === 'string') {
        qrImageUrl = parsed.qrImageUrl.trim();
      }
      if (typeof parsed.enableOnlineUpiQr === 'boolean') {
        enableOnlineUpiQr = parsed.enableOnlineUpiQr;
      } else if (typeof parsed.enableUPI === 'boolean' || typeof parsed.enableQR === 'boolean') {
        enableOnlineUpiQr = Boolean(parsed.enableUPI || parsed.enableQR);
      }
      if (typeof parsed.enableCOD === 'boolean') {
        enableCOD = parsed.enableCOD;
      }
    }
  } catch {
    // Use defaults
  }

  return {
    ...envCfg,
    upiId: upiId || 'aksharmandir@icici',
    merchantName: merchantName || 'Akshar Mandir',
    qrImageUrl,
    enableCOD,
    enableOnlineUpiQr,
  };
}

// GET /api/payments/config - Public: Get payment methods & UPI/QR config for checkout
export const getPublicPaymentConfig = async (_req: Request, res: Response): Promise<void> => {
  try {
    const cfg = await getEffectivePaymentConfig();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      data: {
        mode: cfg.mode,
        isRazorpayEnabled: false,
        razorpayKeyId: null,
        upiId: cfg.upiId,
        qrImageUrl: cfg.qrImageUrl,
        merchantName: cfg.merchantName,
        enableCOD: cfg.enableCOD,
        enableOnlineUpiQr: cfg.enableOnlineUpiQr,
        methods: {
          COD: cfg.enableCOD,
          UPI_QR: cfg.enableOnlineUpiQr,
          UPI: cfg.enableOnlineUpiQr,
          QR: cfg.enableOnlineUpiQr,
          CARD: false,
        },
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error loading payment configuration.' });
  }
};

// POST /api/payments/admin/config - Admin: Update COD / UPI / QR code settings
export const updateAdminPaymentConfig = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { enableOnlineUpiQr, upiId, qrImageUrl, merchantName } = req.body;
    const current = await getEffectivePaymentConfig();

    const nextConfig = {
      enableCOD: true,
      enableOnlineUpiQr:
        typeof enableOnlineUpiQr === 'boolean' ? enableOnlineUpiQr : current.enableOnlineUpiQr,
      enableUPI:
        typeof enableOnlineUpiQr === 'boolean' ? enableOnlineUpiQr : current.enableOnlineUpiQr,
      enableQR:
        typeof enableOnlineUpiQr === 'boolean' ? enableOnlineUpiQr : current.enableOnlineUpiQr,
      enableCard: false,
      upiId: typeof upiId === 'string' ? upiId.trim() : current.upiId,
      qrImageUrl: typeof qrImageUrl === 'string' ? qrImageUrl.trim() : current.qrImageUrl,
      merchantName:
        typeof merchantName === 'string' && merchantName.trim()
          ? merchantName.trim()
          : current.merchantName,
      codExtraCharge: 0,
    };

    if (nextConfig.enableOnlineUpiQr && !nextConfig.upiId && !nextConfig.qrImageUrl) {
      res.status(400).json({
        success: false,
        message: 'Please provide a UPI ID or upload a QR Code photo before enabling UPI / QR payment.',
      });
      return;
    }

    await prisma.storeSetting.upsert({
      where: { key: 'PAYMENT_CONFIG' },
      update: {
        value: JSON.stringify(nextConfig),
        isPublic: true,
      },
      create: {
        key: 'PAYMENT_CONFIG',
        value: JSON.stringify(nextConfig),
        description: 'Accepted Payment Methods and UPI/QR Config',
        isPublic: true,
      },
    });

    realtimeService.notifyChange('settings', 'payments');

    res.json({
      success: true,
      message: 'Payment settings updated successfully.',
      data: nextConfig,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating payment settings.' });
  }
};

// POST /api/payments/initiate - Initialize payment details (COD or Admin-enabled UPI/QR)
export const initiatePayment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { amount, paymentMethod } = req.body;

    if (!amount || !paymentMethod) {
      res.status(400).json({ success: false, message: 'Amount and payment method are required.' });
      return;
    }

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      res.status(400).json({ success: false, message: 'Amount must be a positive number.' });
      return;
    }

    const cfg = await getEffectivePaymentConfig();
    const methodUpper = String(paymentMethod).toUpperCase();

    if (methodUpper === 'CARD') {
      res.status(400).json({
        success: false,
        message: 'Card payments are disabled. Only Cash on Delivery or UPI / QR payment is accepted.',
      });
      return;
    }

    if (methodUpper !== 'COD' && !cfg.enableOnlineUpiQr) {
      res.status(400).json({
        success: false,
        message: 'UPI / QR payment is currently disabled. Please choose Cash on Delivery.',
      });
      return;
    }

    const paymentId = `PAY-${methodUpper.slice(0, 3)}-${Date.now().toString().slice(-6)}`;

    const gatewayDetails: Record<string, any> = {
      mode: cfg.mode,
      gateway: 'manual',
      paymentId,
      amount: numAmount,
      currency: 'INR',
      timestamp: new Date().toISOString(),
    };

    if (methodUpper === 'COD') {
      gatewayDetails.isCod = true;
      gatewayDetails.pendingVerification = true;
    } else {
      gatewayDetails.vpa = cfg.upiId;
      gatewayDetails.qrImageUrl = cfg.qrImageUrl;
      gatewayDetails.merchantName = cfg.merchantName;
      gatewayDetails.upiUri = `upi://pay?pa=${encodeURIComponent(cfg.upiId)}&pn=${encodeURIComponent(cfg.merchantName)}&am=${numAmount}&cu=INR&tn=${encodeURIComponent(`Order_${paymentId}`)}`;
    }

    res.json({
      success: true,
      data: {
        paymentId,
        gateway: 'manual',
        isLiveGateway: false,
        gatewayDetails,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error initiating payment.' });
  }
};

// Verify Razorpay HMAC signature using timing-safe comparison
export function verifyRazorpaySignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string,
  secret: string
): boolean {
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature || !secret) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(razorpaySignature, 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

// GET /api/payments/admin/all - Admin: List all payments with filter & search
export const getAdminPayments = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { paymentMethod, method, status, search, page = '1', limit = '20' } = req.query;

    const pageNumber = Math.max(1, parseInt(page as string, 10) || 1);
    const pageSize = Math.max(1, parseInt(limit as string, 10) || 20);
    const skip = (pageNumber - 1) * pageSize;

    const where: any = {};

    const effectiveMethod = (paymentMethod || method) as string | undefined;
    if (effectiveMethod && effectiveMethod !== 'All') where.paymentMethod = effectiveMethod;
    if (status && status !== 'All') where.status = status as string;

    if (search && (search as string).trim() !== '') {
      const q = (search as string).trim();
      where.OR = [
        { paymentId: { contains: q } },
        { transactionRef: { contains: q } },
        { order: { orderNumber: { contains: q } } },
        { order: { customerName: { contains: q } } },
        { order: { customerEmail: { contains: q } } },
      ];
    }

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              customerName: true,
              customerEmail: true,
              customerPhone: true,
              total: true,
            },
          },
        },
      }),
      prisma.payment.count({ where }),
    ]);

    res.json({
      success: true,
      data: {
        payments,
        pagination: {
          total,
          page: pageNumber,
          limit: pageSize,
          totalPages: Math.ceil(total / pageSize),
        },
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching payments.' });
  }
};

// PATCH /api/payments/admin/:id/status - Admin: Verify/update a payment status and sync order
export const updateAdminPaymentStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status, transactionRef } = req.body;
    const validStatuses = ['PENDING', 'SUCCESS', 'FAILED', 'CANCELLED', 'REFUNDED'];

    if (!status || !validStatuses.includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid payment status value.' });
      return;
    }

    const existing = await prisma.payment.findUnique({ where: { id }, include: { order: true } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Payment record not found.' });
      return;
    }

    const updatedPayment = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.update({
        where: { id },
        data: {
          status,
          transactionRef: transactionRef !== undefined ? String(transactionRef).trim() : undefined,
        },
      });

      const orderUpdate: Record<string, any> = { paymentStatus: status };
      if (status === 'SUCCESS' && existing.order.orderStatus === 'PENDING') {
        orderUpdate.orderStatus = 'CONFIRMED';
      } else if ((status === 'FAILED' || status === 'CANCELLED') && existing.order.orderStatus === 'PENDING') {
        orderUpdate.orderStatus = 'CANCELLED';
      }

      await tx.order.update({
        where: { id: existing.orderId },
        data: orderUpdate,
      });

      return payment;
    });

    realtimeService.notifyChange('payments', 'orders', 'dashboard');

    res.json({
      success: true,
      message: `Payment marked as ${status}.`,
      data: { payment: updatedPayment },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating payment status.' });
  }
};
