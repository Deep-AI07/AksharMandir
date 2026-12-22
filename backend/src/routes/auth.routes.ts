import { Router } from 'express';
import {
  register,
  login,
  adminLogin,
  logoutUser,
  getMe,
  updateProfile,
  changePassword,
  forgotPasswordSendCode,
  forgotPasswordReset,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/admin-login', adminLogin);
router.post('/logout', logoutUser);
router.get('/me', requireAuth, getMe);
router.put('/profile', requireAuth, updateProfile);
router.post('/change-password', requireAuth, changePassword);
router.post('/forgot-password/send-code', forgotPasswordSendCode);
router.post('/forgot-password/reset', forgotPasswordReset);

export default router;
