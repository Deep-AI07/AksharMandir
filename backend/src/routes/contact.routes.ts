import { Router } from 'express';
import {
  submitInquiry,
  subscribeNewsletter,
  getAdminInquiries,
  updateAdminInquiryStatus,
} from '../controllers/contact.controller.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

router.post('/', submitInquiry);
router.post('/subscribe', subscribeNewsletter);

router.get('/admin/all', requireAdmin, getAdminInquiries);
router.patch('/admin/:id', requireAdmin, updateAdminInquiryStatus);

export default router;
