import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { env } from '../config/env';
import { badRequest } from '../utils/errors';

const receiptsDir = path.join(env.resolvedUploadDir, 'receipts');
fs.mkdirSync(receiptsDir, { recursive: true });

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, receiptsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'].includes(ext) ? ext : '.bin';
    const uniqueName = `receipt-${Date.now()}-${crypto.randomUUID().slice(0, 8)}${safeExt}`;
    cb(null, uniqueName);
  },
});

export const uploadReceiptMiddleware = multer({
  storage,
  limits: {
    fileSize: env.maxUploadBytes,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(badRequest('Format bukti bayar harus JPG, PNG, WebP, atau PDF', undefined, 'INVALID_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

export function toPublicUploadUrl(filename: string): string {
  return `/uploads/receipts/${filename}`;
}
