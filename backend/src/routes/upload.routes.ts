import { Router, Response } from 'express';
import fs from 'fs';
import crypto from 'crypto';
import prisma from '../config/prisma.js';
import { upload, verifyImageMagicBytes } from '../middleware/upload.js';
import { AuthRequest, optionalAuth, requireAdmin } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/security.js';

const router = Router();

const uploadRateLimiter = createRateLimiter(25, 10 * 60 * 1000, {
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

async function uploadToCloudinaryIfConfigured(filePath: string, mimeType: string): Promise<string | null> {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();

  if (!cloudName || !apiKey || !apiSecret) return null;

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'aksharmandir';
  const signaturePayload = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(signaturePayload).digest('hex');

  const fileBuffer = fs.readFileSync(filePath);
  const dataUri = `data:${mimeType};base64,${fileBuffer.toString('base64')}`;

  const body = new URLSearchParams({
    file: dataUri,
    api_key: apiKey,
    timestamp: String(timestamp),
    folder,
    signature,
  });

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body,
  });

  const data: any = await res.json().catch(() => null);
  if (!res.ok || !data?.secure_url) {
    throw new Error(data?.error?.message || 'Cloudinary upload failed.');
  }

  return data.secure_url as string;
}

async function persistUploadedFile(file: Express.Multer.File): Promise<string> {
  // 1. Prefer Cloudinary if configured
  const cloudinaryUrl = await uploadToCloudinaryIfConfigured(file.path, file.mimetype);
  if (cloudinaryUrl) {
    fs.unlink(file.path, () => {});
    return cloudinaryUrl;
  }

  // 2. Otherwise persist bytes in Prisma UploadedAsset so images survive ephemeral-disk restarts
  const bytes = fs.readFileSync(file.path);
  await prisma.uploadedAsset.upsert({
    where: { filename: file.filename },
    update: {
      mimeType: file.mimetype,
      data: bytes.toString('base64'),
      size: file.size,
    },
    create: {
      filename: file.filename,
      mimeType: file.mimetype,
      data: bytes.toString('base64'),
      size: file.size,
    },
  });

  return `/uploads/${file.filename}`;
}

// POST /api/upload/image - Upload a single image (authenticated user or active guest session)
router.post(
  '/image',
  uploadRateLimiter,
  optionalAuth,
  requireUploaderSession,
  upload.single('image'),
  async (req: AuthRequest, res: Response): Promise<void> => {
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

      const fileUrl = await persistUploadedFile(req.file);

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
router.post('/multiple', requireAdmin, upload.array('images', 10), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      res.status(400).json({ success: false, message: 'No images uploaded.' });
      return;
    }

    const uploadedUrls: string[] = [];
    for (const file of files) {
      if (verifyImageMagicBytes(file.path)) {
        const url = await persistUploadedFile(file);
        uploadedUrls.push(url);
      } else {
        fs.unlink(file.path, () => {});
      }
    }

    if (uploadedUrls.length === 0) {
      res.status(400).json({
        success: false,
        message: 'No valid JPG, PNG, or WEBP images were uploaded.',
      });
      return;
    }

    res.json({
      success: true,
      message: `${uploadedUrls.length} images uploaded successfully.`,
      data: {
        urls: uploadedUrls,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error uploading images.' });
  }
});

export default router;
