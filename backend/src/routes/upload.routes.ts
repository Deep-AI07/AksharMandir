import { Router, Response } from 'express';
import fs from 'fs';
import { upload, verifyImageMagicBytes } from '../middleware/upload.js';
import { AuthRequest, optionalAuth, requireAdmin } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/security.js';

const router = Router();

const uploadRateLimiter = createRateLimiter(15, 10 * 60 * 1000, {
  methods: ['POST'],
  message: 'Too many image uploads. Please wait a few minutes and try again.',
});

// Require either authenticated user or valid guest session token
const requireUploaderSession = (req: AuthRequest, res: Response, next: () => void): void => {
  const sessionId = (req.headers['x-session-id'] as string) || '';
  if (req.user || sessionId.trim().length >= 8) {
    next();
    return;
  }
  res.status(401).json({
    success: false,
    message: 'Authentication or active session required to upload images.',
  });
};

// POST /api/upload/image - Upload a single image (authenticated user or active guest session)
router.post(
  '/image',
  uploadRateLimiter,
  optionalAuth,
  requireUploaderSession,
  upload.single('image'),
  (req: AuthRequest, res: Response): void => {
    try {
      if (!req.file) {
        res.status(400).json({ success: false, message: 'No image file uploaded.' });
        return;
      }

      if (!verifyImageMagicBytes(req.file.path)) {
        fs.unlink(req.file.path, () => {});
        res.status(400).json({
          success: false,
          message: 'Invalid image file signature. Only authentic JPG, PNG, or WEBP images are allowed.',
        });
        return;
      }

      const fileUrl = `/uploads/${req.file.filename}`;

      res.json({
        success: true,
        message: 'Image uploaded successfully.',
        data: {
          url: fileUrl,
          filename: req.file.filename,
          mimetype: req.file.mimetype,
          size: req.file.size,
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message || 'Error uploading image.' });
    }
  }
);

// POST /api/upload/multiple - Upload multiple images (admin only)
router.post('/multiple', requireAdmin, upload.array('images', 10), (req: AuthRequest, res: Response): void => {
  try {
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      res.status(400).json({ success: false, message: 'No images uploaded.' });
      return;
    }

    const validFiles: Express.Multer.File[] = [];
    for (const file of files) {
      if (verifyImageMagicBytes(file.path)) {
        validFiles.push(file);
      } else {
        fs.unlink(file.path, () => {});
      }
    }

    if (validFiles.length === 0) {
      res.status(400).json({
        success: false,
        message: 'No valid JPG, PNG, or WEBP images were uploaded.',
      });
      return;
    }

    const uploadedUrls = validFiles.map((f) => `/uploads/${f.filename}`);

    res.json({
      success: true,
      message: `${validFiles.length} images uploaded successfully.`,
      data: {
        urls: uploadedUrls,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error uploading images.' });
  }
});

export default router;
