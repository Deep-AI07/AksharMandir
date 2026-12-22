import { Router } from 'express';
import {
  getPublicPaymentConfig,
  updateAdminPaymentConfig,
  initiatePayment,
  getAdminPayments,
  updateAdminPaymentStatus,
} from '../controllers/payment.controller.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

router.get('/config', getPublicPaymentConfig);
router.post('/initiate', initiatePayment);
router.post('/admin/config', requireAdmin, updateAdminPaymentConfig);
router.get('/admin/all', requireAdmin, getAdminPayments);
router.patch('/admin/:id/status', requireAdmin, updateAdminPaymentStatus);

export default router;
