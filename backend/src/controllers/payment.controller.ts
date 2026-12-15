import { Request, Response } from 'express';
import crypto from 'crypto';
import prisma from '../config/prisma.js';
import { AuthRequest } from '../middleware/auth.js';
import { getPaymentConfig } from '../config/env.js';

async function getEffectiveUpiConfig() {
  const envCfg = getPaymentConfig();
  let upiId = envCfg.upiId;
  let merchantName = envCfg.merchantName;

  try {
    const setting = await prisma.storeSetting.findUnique({ where: { key: 'PAYMENT_CONFIG' } });
    if (setting?.value) {
      const parsed = JSON.parse(setting.value);
      if (parsed.upiId && !upiId) upiId = String(parsed.upiId).trim();
      if (parsed.merchantName) merchantName = String(parsed.merchantName).trim();
    }
  } catch {
    // Use env fallback
  }

  return {
    ...envCfg,
    upiId: upiId || 'aksharmandir@icici',
    merchantName: merchantName || 'Akshar Mandir',
  };
}

// GET /api/payments/config - Public: Get safe payment capabilities for checkout
export const getPublicPaymentConfig = async (_req: Request, res: Response): Promise<void> => {
  try {
    const cfg = await getEffectiveUpiConfig();
    res.json({
      success: true,
      data: {
        mode: cfg.mode,
        isRazorpayEnabled: cfg.isRazorpayEnabled,
        razorpayKeyId: cfg.isRazorpayEnabled ? cfg.razorpayKeyId : null,
        upiId: cfg.upiId,
        merchantName: cfg.merchantName,
        methods: {
          UPI: true,
          QR: true,
          CARD: cfg.isRazorpayEnabled,
          COD: true,
        },
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error loading payment configuration.' });
  }
};

// POST /api/payments/initiate - Initialize payment session (Razorpay order or UPI QR payload)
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

    const cfg = await getEffectiveUpiConfig();
    const methodUpper = String(paymentMethod).toUpperCase();
    const paymentId = `PAY-${methodUpper.slice(0, 3)}-${Date.now().toString().slice(-6)}`;

    // If Razorpay is configured and method is online (CARD, UPI, QR)
    if (cfg.isRazorpayEnabled && methodUpper !== 'COD') {
      const amountPaise = Math.round(numAmount * 100);
      const authHeader = Buffer.from(`${cfg.razorpayKeyId}:${cfg.razorpayKeySecret}`).toString('base64');

      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: paymentId,
        }),
      });

      const rzpData: any = await rzpRes.json().catch(() => null);
      if (!rzpRes.ok || !rzpData?.id) {
        res.status(502).json({
          success: false,
          message: rzpData?.error?.description || 'Failed to initialize Razorpay payment order.',
        });
        return;
      }

      res.json({
        success: true,
        data: {
          paymentId,
          gateway: 'razorpay',
          isLiveGateway: true,
          razorpayOrderId: rzpData.id,
          razorpayKeyId: cfg.razorpayKeyId,
          amount: numAmount,
          amountPaise,
          currency: 'INR',
        },
      });
      return;
    }

    // Without live gateway, raw card collection is blocked
    if (methodUpper === 'CARD') {
      res.status(400).json({
        success: false,
        message: 'Online Card payments require live Razorpay gateway keys. Please select UPI, QR, or Cash on Delivery.',
      });
      return;
    }

    const gatewayDetails: Record<string, any> = {
      mode: cfg.mode,
      gateway: 'manual',
      paymentId,
      amount: numAmount,
      currency: 'INR',
      timestamp: new Date().toISOString(),
    };

    if (methodUpper === 'UPI') {
      gatewayDetails.vpa = cfg.upiId;
      gatewayDetails.merchantName = cfg.merchantName;
      gatewayDetails.note = 'Akshar Mandir Order';
      gatewayDetails.upiUri = `upi://pay?pa=${encodeURIComponent(cfg.upiId)}&pn=${encodeURIComponent(cfg.merchantName)}&am=${numAmount}&cu=INR&tn=${encodeURIComponent(`Order_${paymentId}`)}`;
    } else if (methodUpper === 'QR' || methodUpper === 'QR CODE') {
      gatewayDetails.vpa = cfg.upiId;
      gatewayDetails.merchantName = cfg.merchantName;
      gatewayDetails.qrPayload = `upi://pay?pa=${encodeURIComponent(cfg.upiId)}&pn=${encodeURIComponent(cfg.merchantName)}&am=${numAmount}&cu=INR&tn=${encodeURIComponent(`Order_${paymentId}`)}`;
      gatewayDetails.expiresInSeconds = 600;
    } else if (methodUpper === 'COD') {
      gatewayDetails.isCod = true;
      gatewayDetails.pendingVerification = true;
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

    res.json({
      success: true,
      message: `Payment marked as ${status}.`,
      data: { payment: updatedPayment },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating payment status.' });
  }
};
