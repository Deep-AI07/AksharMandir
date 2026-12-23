import { Request, Response } from 'express';
import prisma from '../config/prisma.js';
import { isValidEmail, isValidPhone, isNonEmptyString } from '../validators/index.js';
import { realtimeService } from '../services/realtime.service.js';

// POST /api/contact - Public: Submit customer inquiry
export const submitInquiry = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, phone, message } = req.body;

    if (!name || !phone || !message) {
      res.status(400).json({ success: false, message: 'Name, phone number, and message are required.' });
      return;
    }

    if (!isNonEmptyString(name, 2, 100)) {
      res.status(400).json({ success: false, message: 'Name must be between 2 and 100 characters.' });
      return;
    }

    if (!isValidPhone(phone)) {
      res.status(400).json({ success: false, message: 'Please provide a valid phone or WhatsApp number.' });
      return;
    }

    const cleanEmail = email ? String(email).trim().toLowerCase() : '';
    if (cleanEmail && !isValidEmail(cleanEmail)) {
      res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
      return;
    }

    if (!isNonEmptyString(message, 5, 2000)) {
      res.status(400).json({ success: false, message: 'Message must be between 5 and 2000 characters.' });
      return;
    }

    const inquiry = await prisma.contactInquiry.create({
      data: {
        type: 'INQUIRY',
        name: name.trim(),
        email: cleanEmail || 'not-provided@inquiry.local',
        phone: phone.trim(),
        message: message.trim(),
        status: 'NEW',
      },
    });

    realtimeService.notifyChange('inquiries', 'dashboard');

    res.status(201).json({
      success: true,
      message: 'Your inquiry has been received! Our mandir specialist will contact you within 24 hours.',
      data: { id: inquiry.id },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to submit inquiry.' });
  }
};

// POST /api/contact/subscribe - Public: Newsletter subscription
export const subscribeNewsletter = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body;
    if (!email || !isValidEmail(email)) {
      res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
      return;
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const existing = await prisma.contactInquiry.findFirst({
      where: { type: 'NEWSLETTER', email: cleanEmail },
    });

    if (!existing) {
      await prisma.contactInquiry.create({
        data: {
          type: 'NEWSLETTER',
          email: cleanEmail,
          status: 'RESOLVED',
        },
      });
      realtimeService.notifyChange('inquiries');
    }

    res.status(201).json({
      success: true,
      message: 'Thank you for subscribing to our Tradition journal!',
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Subscription failed.' });
  }
};

// GET /api/contact/admin/all - Admin: List inquiries & subscribers
export const getAdminInquiries = async (req: Request, res: Response): Promise<void> => {
  try {
    const { type, status } = req.query;
    const where: any = {};
    if (type && type !== 'All') where.type = String(type);
    if (status && status !== 'All') where.status = String(status);

    const inquiries = await prisma.contactInquiry.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: { inquiries } });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching inquiries.' });
  }
};

// PATCH /api/contact/admin/:id - Admin: Update inquiry status
export const updateAdminInquiryStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = req.body;
    const validStatuses = ['NEW', 'CONTACTED', 'RESOLVED'];

    if (status && !validStatuses.includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid inquiry status.' });
      return;
    }

    const updated = await prisma.contactInquiry.update({
      where: { id },
      data: {
        status: status || undefined,
        adminNotes: adminNotes !== undefined ? String(adminNotes) : undefined,
      },
    });

    realtimeService.notifyChange('inquiries', 'dashboard');

    res.json({ success: true, message: 'Inquiry updated.', data: { inquiry: updated } });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating inquiry.' });
  }
};
