import { Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../config/prisma.js';
import { AuthRequest } from '../middleware/auth.js';
import { mergeGuestCart } from './cart.controller.js';
import { mergeGuestWishlist } from './wishlist.controller.js';
import { isValidEmail, isValidPassword, isValidPhone, isNonEmptyString } from '../validators/index.js';
import { getJwtSecret, IS_PRODUCTION } from '../config/env.js';
import {
  isEmailDeliveryConfigured,
  normalizePhoneDigits,
  sendVerificationEmail,
  sendVerificationSms,
} from '../services/notification.service.js';

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const hashOtp = (code: string): string =>
  crypto.createHash('sha256').update(code.trim()).digest('hex');

const verifyOtpHash = (inputCode: string, expectedHash: string): boolean => {
  const actualBuf = Buffer.from(hashOtp(inputCode), 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
};

const generateNumericOtp = (): string => String(crypto.randomInt(100000, 1000000));

async function findUserByNormalizedPhone(rawPhone: string) {
  const targetDigits = normalizePhoneDigits(rawPhone);
  if (targetDigits.length < 10) return null;

  const candidates = await prisma.user.findMany({
    where: { phone: { not: null } },
  });

  const matches = candidates.filter((u) => {
    const uDigits = normalizePhoneDigits(u.phone || '');
    if (uDigits.length < 10) return false;
    return uDigits === targetDigits || uDigits.slice(-10) === targetDigits.slice(-10);
  });

  if (matches.length === 0) return null;
  matches.sort((a, b) => Number(b.isPhoneVerified) - Number(a.isPhoneVerified));
  return matches[0];
}

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

const generateToken = (user: { id: string; email: string; role: string; name: string }) => {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name },
    getJwtSecret(),
    { expiresIn: (JWT_EXPIRES_IN || '7d') as any }
  );
};

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, phone, preferredDeity } = req.body;

    if (!name || !email || !password) {
      res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
      return;
    }

    if (!isNonEmptyString(name, 2, 80)) {
      res.status(400).json({ success: false, message: 'Full name must be between 2 and 80 characters.' });
      return;
    }

    if (!isValidEmail(email)) {
      res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
      return;
    }

    const passwordValidation = isValidPassword(password);
    if (!passwordValidation.valid) {
      res.status(400).json({ success: false, message: passwordValidation.message });
      return;
    }

    if (phone && !isValidPhone(phone)) {
      res.status(400).json({ success: false, message: 'Please enter a valid contact phone number.' });
      return;
    }

    const cleanEmail = email.toLowerCase().trim();
    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existingUser) {
      res.status(409).json({ success: false, message: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
      data: {
        name: name.trim(),
        email: email.toLowerCase().trim(),
        passwordHash,
        phone: phone ? phone.trim() : null,
        preferredDeity: preferredDeity || null,
        role: 'CUSTOMER',
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isPhoneVerified: true,
        role: true,
        avatarUrl: true,
        preferredDeity: true,
        createdAt: true,
      }
    });

    // Merge guest cart and guest wishlist
    const sessionId = (req.headers['x-session-id'] as string) || req.body.sessionId;
    if (sessionId) {
      await mergeGuestCart(newUser.id, sessionId);
      await mergeGuestWishlist(newUser.id, sessionId);
    }

    // Auto-link past guest orders created with this email
    await prisma.order.updateMany({
      where: {
        userId: null,
        customerEmail: newUser.email.toLowerCase().trim()
      },
      data: {
        userId: newUser.id
      }
    }).catch(err => console.warn('Could not link past orders on register:', err));

    const token = generateToken(newUser);

    res.status(201).json({
      success: true,
      message: 'Account created successfully! Welcome to Akshar Mandir.',
      data: {
        user: newUser,
        token,
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error creating account.' });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ success: false, message: 'Email and password are required.' });
      return;
    }

    if (!isValidEmail(email)) {
      res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
      include: {
        addresses: true
      }
    });

    if (!user) {
      res.status(401).json({ success: false, message: 'Invalid email address or password.' });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      res.status(401).json({ success: false, message: 'Invalid email address or password.' });
      return;
    }

    // Merge guest cart and guest wishlist
    const sessionId = (req.headers['x-session-id'] as string) || req.body.sessionId;
    if (sessionId) {
      await mergeGuestCart(user.id, sessionId);
      await mergeGuestWishlist(user.id, sessionId);
    }

    // Auto-link past guest orders created with this email
    await prisma.order.updateMany({
      where: {
        userId: null,
        customerEmail: user.email.toLowerCase().trim()
      },
      data: {
        userId: user.id
      }
    }).catch(err => console.warn('Could not link past orders on login:', err));

    const token = generateToken(user);

    const { passwordHash, ...userWithoutPassword } = user;

    res.json({
      success: true,
      message: 'Logged in successfully.',
      data: {
        user: userWithoutPassword,
        token,
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error logging in.' });
  }
};

export const adminLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ success: false, message: 'Admin email and password are required.' });
      return;
    }

    if (!isValidEmail(email)) {
      res.status(400).json({ success: false, message: 'Please enter a valid administrator email.' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user || user.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Access denied: Invalid administrator credentials.' });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      res.status(401).json({ success: false, message: 'Invalid administrator credentials.' });
      return;
    }

    const token = generateToken(user);
    const { passwordHash, ...userWithoutPassword } = user;

    res.json({
      success: true,
      message: 'Admin authorization successful.',
      data: {
        user: userWithoutPassword,
        token,
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error logging into admin panel.' });
  }
};

export const getMe = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isPhoneVerified: true,
        role: true,
        avatarUrl: true,
        preferredDeity: true,
        addresses: true,
        createdAt: true,
      }
    });

    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    res.json({
      success: true,
      data: { user }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching user profile.' });
  }
};

export const updateProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const { name, email, phone, preferredDeity, avatarUrl } = req.body;

    if (name !== undefined && !isNonEmptyString(name, 2, 80)) {
      res.status(400).json({ success: false, message: 'Full name must be between 2 and 80 characters.' });
      return;
    }

    let cleanEmail: string | undefined = undefined;
    if (email !== undefined && email.trim()) {
      if (!isValidEmail(email)) {
        res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
        return;
      }
      cleanEmail = email.trim().toLowerCase();
      // Check if another user with same email exists
      const existingUser = await prisma.user.findFirst({
        where: {
          email: cleanEmail,
          NOT: { id: req.user.id }
        }
      });
      if (existingUser) {
        res.status(400).json({ success: false, message: 'This email is already in use by another account.' });
        return;
      }
    }

    if (phone !== undefined && phone.trim() !== '' && !isValidPhone(phone)) {
      res.status(400).json({ success: false, message: 'Please provide a valid contact phone number.' });
      return;
    }

    const currentUser = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { phone: true, isPhoneVerified: true },
    });

    const nextPhone = phone !== undefined ? (phone.trim() || null) : undefined;
    const phoneChanged =
      nextPhone !== undefined &&
      normalizePhoneDigits(nextPhone || '') !== normalizePhoneDigits(currentUser?.phone || '');

    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        name: name !== undefined ? name.trim() : undefined,
        email: cleanEmail !== undefined ? cleanEmail : undefined,
        phone: nextPhone,
        ...(phoneChanged ? { isPhoneVerified: false } : {}),
        preferredDeity: preferredDeity !== undefined ? preferredDeity.trim() : undefined,
        avatarUrl: avatarUrl !== undefined ? avatarUrl : undefined,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isPhoneVerified: true,
        role: true,
        avatarUrl: true,
        preferredDeity: true,
        addresses: true,
        createdAt: true,
      }
    });

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      data: { user: updatedUser }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating profile.' });
  }
};

export const changePassword = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      res.status(400).json({ success: false, message: 'Current and new password are required.' });
      return;
    }

    const passwordValidation = isValidPassword(newPassword);
    if (!passwordValidation.valid) {
      res.status(400).json({ success: false, message: passwordValidation.message });
      return;
    }

    if (currentPassword === newPassword) {
      res.status(400).json({ success: false, message: 'New password must be different from current password.' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
    });

    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      res.status(400).json({ success: false, message: 'Current password does not match.' });
      return;
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: req.user.id },
      data: { passwordHash: newPasswordHash }
    });

    res.json({
      success: true,
      message: 'Password changed successfully.'
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error changing password.' });
  }
};

// POST /api/auth/logout - Stateless sign-out acknowledgement (preserves all customer & DB data)
export const logoutUser = async (_req: Request, res: Response): Promise<void> => {
  res.json({
    success: true,
    message: 'Signed out cleanly. Your customer profile, orders, cart, and wishlist remain saved.',
  });
};

// POST /api/auth/phone/send-verification - Authenticated user requests OTP to verify mobile number
export const sendPhoneVerification = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const dbUser = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!dbUser) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    const rawPhone = typeof req.body.phone === 'string' && req.body.phone.trim() !== ''
      ? req.body.phone.trim()
      : (dbUser.phone || '').trim();

    if (!rawPhone || !isValidPhone(rawPhone)) {
      res.status(400).json({ success: false, message: 'Please provide a valid mobile number first.' });
      return;
    }

    const phoneChanged = normalizePhoneDigits(rawPhone) !== normalizePhoneDigits(dbUser.phone || '');
    if (phoneChanged || !dbUser.phone) {
      await prisma.user.update({
        where: { id: dbUser.id },
        data: { phone: rawPhone, isPhoneVerified: false },
      });
    }

    const code = generateNumericOtp();
    const targetDigits = normalizePhoneDigits(rawPhone);

    await prisma.verificationCode.updateMany({
      where: { userId: dbUser.id, purpose: 'VERIFY_PHONE', consumedAt: null },
      data: { consumedAt: new Date() },
    });

    const record = await prisma.verificationCode.create({
      data: {
        userId: dbUser.id,
        channel: 'PHONE',
        purpose: 'VERIFY_PHONE',
        target: targetDigits,
        codeHash: hashOtp(code),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    });

    const delivery = await sendVerificationSms(rawPhone, code, 'VERIFY_PHONE');
    if (!delivery.delivered) {
      await prisma.verificationCode.delete({ where: { id: record.id } }).catch(() => {});
      res.status(503).json({
        success: false,
        message: delivery.reason || 'Unable to send SMS verification code.',
      });
      return;
    }

    res.json({
      success: true,
      message:
        delivery.mode === 'dev'
          ? 'Verification code generated (check server console in dev mode).'
          : `Verification code sent via SMS to ${rawPhone}.`,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error sending mobile verification code.' });
  }
};

// POST /api/auth/phone/verify - Authenticated user confirms 6-digit OTP to mark phone verified
export const verifyPhoneCode = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const code = String(req.body.code || '').trim();
    if (!/^\d{6}$/.test(code)) {
      res.status(400).json({ success: false, message: 'Please enter a valid 6-digit verification code.' });
      return;
    }

    const record = await prisma.verificationCode.findFirst({
      where: {
        userId: req.user.id,
        channel: 'PHONE',
        purpose: 'VERIFY_PHONE',
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      res.status(400).json({ success: false, message: 'Verification code expired or not found. Request a new code.' });
      return;
    }

    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      await prisma.verificationCode.update({
        where: { id: record.id },
        data: { consumedAt: new Date() },
      });
      res.status(400).json({ success: false, message: 'Too many invalid attempts. Please request a new code.' });
      return;
    }

    if (!verifyOtpHash(code, record.codeHash)) {
      await prisma.verificationCode.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      res.status(400).json({ success: false, message: 'Incorrect verification code.' });
      return;
    }

    const [, updatedUser] = await prisma.$transaction([
      prisma.verificationCode.update({
        where: { id: record.id },
        data: { consumedAt: new Date() },
      }),
      prisma.user.update({
        where: { id: req.user.id },
        data: { isPhoneVerified: true },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          isPhoneVerified: true,
          role: true,
          avatarUrl: true,
          preferredDeity: true,
          addresses: true,
          createdAt: true,
        },
      }),
    ]);

    res.json({
      success: true,
      message: 'Mobile number verified successfully!',
      data: { user: updatedUser },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error verifying mobile number.' });
  }
};

// POST /api/auth/forgot-password/send-code - Send password reset OTP to email OR verified mobile
export const forgotPasswordSendCode = async (req: Request, res: Response): Promise<void> => {
  try {
    const channel = String(req.body.channel || 'EMAIL').toUpperCase();
    const identifier = String(req.body.identifier || '').trim();

    if (channel !== 'EMAIL' && channel !== 'PHONE') {
      res.status(400).json({ success: false, message: 'Channel must be EMAIL or PHONE.' });
      return;
    }

    if (!identifier) {
      res.status(400).json({ success: false, message: 'Please provide your email address or mobile number.' });
      return;
    }

    if (channel === 'PHONE') {
      if (!isValidPhone(identifier)) {
        res.status(400).json({ success: false, message: 'Please enter a valid mobile number.' });
        return;
      }

      const user = await findUserByNormalizedPhone(identifier);
      if (!user || !user.phone) {
        res.status(400).json({
          success: false,
          message: 'No account found with that mobile number. Please verify your number or use Email verification.',
        });
        return;
      }

      if (!user.isPhoneVerified) {
        res.status(400).json({
          success: false,
          message: 'Verification code can only be sent to a verified mobile number. Please use Email verification or verify your mobile in Account Settings.',
        });
        return;
      }

      const code = generateNumericOtp();
      await prisma.verificationCode.updateMany({
        where: { userId: user.id, purpose: 'PASSWORD_RESET', consumedAt: null },
        data: { consumedAt: new Date() },
      });

      const record = await prisma.verificationCode.create({
        data: {
          userId: user.id,
          channel: 'PHONE',
          purpose: 'PASSWORD_RESET',
          target: normalizePhoneDigits(user.phone),
          codeHash: hashOtp(code),
          expiresAt: new Date(Date.now() + OTP_TTL_MS),
        },
      });

      const delivery = await sendVerificationSms(user.phone, code, 'PASSWORD_RESET');
      if (!delivery.delivered) {
        await prisma.verificationCode.delete({ where: { id: record.id } }).catch(() => {});
        res.status(503).json({
          success: false,
          message: delivery.reason || 'Unable to send SMS verification code.',
        });
        return;
      }

      res.json({
        success: true,
        message:
          delivery.mode === 'dev'
            ? 'Password reset code generated for your verified mobile (check server console in dev mode).'
            : 'Verification code sent to your verified mobile number.',
      });
      return;
    }

    // EMAIL channel
    if (!isValidEmail(identifier)) {
      res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
      return;
    }

    if (IS_PRODUCTION && !isEmailDeliveryConfigured()) {
      res.status(503).json({
        success: false,
        message:
          'Email service not configured on Render yet. Add SMTP_USER & SMTP_PASS (Gmail App Password), BREVO_API_KEY, or RESEND_API_KEY in Render Environment.',
      });
      return;
    }

    const cleanEmail = identifier.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });

    if (user) {
      const code = generateNumericOtp();
      await prisma.verificationCode.updateMany({
        where: { userId: user.id, purpose: 'PASSWORD_RESET', consumedAt: null },
        data: { consumedAt: new Date() },
      });

      const record = await prisma.verificationCode.create({
        data: {
          userId: user.id,
          channel: 'EMAIL',
          purpose: 'PASSWORD_RESET',
          target: cleanEmail,
          codeHash: hashOtp(code),
          expiresAt: new Date(Date.now() + OTP_TTL_MS),
        },
      });

      const delivery = await sendVerificationEmail(user.email, user.name, code, 'PASSWORD_RESET');
      if (!delivery.delivered) {
        await prisma.verificationCode.delete({ where: { id: record.id } }).catch(() => {});
        res.status(503).json({
          success: false,
          message: delivery.reason || 'Unable to send verification email.',
        });
        return;
      }
    }

    res.json({
      success: true,
      message: 'If an account matches that email address, a 6-digit verification code has been sent.',
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error sending password reset code.' });
  }
};

// POST /api/auth/forgot-password/reset - Verify OTP and reset user password
export const forgotPasswordReset = async (req: Request, res: Response): Promise<void> => {
  try {
    const channel = String(req.body.channel || 'EMAIL').toUpperCase();
    const identifier = String(req.body.identifier || '').trim();
    const code = String(req.body.code || '').trim();
    const newPassword = String(req.body.newPassword || '');

    if (channel !== 'EMAIL' && channel !== 'PHONE') {
      res.status(400).json({ success: false, message: 'Channel must be EMAIL or PHONE.' });
      return;
    }

    if (!identifier || !/^\d{6}$/.test(code)) {
      res.status(400).json({ success: false, message: 'Valid identifier and 6-digit verification code are required.' });
      return;
    }

    const passwordValidation = isValidPassword(newPassword);
    if (!passwordValidation.valid) {
      res.status(400).json({ success: false, message: passwordValidation.message });
      return;
    }

    const user =
      channel === 'EMAIL'
        ? await prisma.user.findUnique({ where: { email: identifier.toLowerCase() } })
        : await findUserByNormalizedPhone(identifier);

    if (!user || (channel === 'PHONE' && !user.isPhoneVerified)) {
      res.status(400).json({ success: false, message: 'Invalid or expired verification code.' });
      return;
    }

    const record = await prisma.verificationCode.findFirst({
      where: {
        userId: user.id,
        channel,
        purpose: 'PASSWORD_RESET',
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      res.status(400).json({ success: false, message: 'Verification code expired or not found. Request a new code.' });
      return;
    }

    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      await prisma.verificationCode.update({
        where: { id: record.id },
        data: { consumedAt: new Date() },
      });
      res.status(400).json({ success: false, message: 'Too many invalid attempts. Please request a new code.' });
      return;
    }

    if (!verifyOtpHash(code, record.codeHash)) {
      await prisma.verificationCode.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      res.status(400).json({ success: false, message: 'Invalid verification code.' });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      prisma.verificationCode.updateMany({
        where: { userId: user.id, purpose: 'PASSWORD_RESET', consumedAt: null },
        data: { consumedAt: new Date() },
      }),
    ]);

    res.json({
      success: true,
      message: 'Password has been reset successfully. You can now sign in with your new password.',
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error resetting password.' });
  }
};
