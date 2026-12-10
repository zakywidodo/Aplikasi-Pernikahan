import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { env } from '../config/env';
import { badRequest } from '../utils/errors';

const RECEIPT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const AVATAR_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function createDiskUploader(
  subDir: string,
  prefix: string,
  allowedMimes: Set<string>,
  allowedExtensions: string[],
  invalidTypeMessage: string,
) {
  const targetDir = path.join(env.resolvedUploadDir, subDir);
  fs.mkdirSync(targetDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, targetDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      const safeExt = allowedExtensions.includes(ext) ? ext : '.jpg';
      const uniqueName = `${prefix}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}${safeExt}`;
      cb(null, uniqueName);
    },
  });

  return multer({
    storage,
    limits: {
      fileSize: env.maxUploadBytes,
    },
    fileFilter: (_req, file, cb) => {
      if (!allowedMimes.has(file.mimetype)) {
        cb(badRequest(invalidTypeMessage, undefined, 'INVALID_FILE_TYPE'));
        return;
      }
      cb(null, true);
    },
  });
}

export const uploadReceiptMiddleware = createDiskUploader(
  'receipts',
  'receipt',
  RECEIPT_MIME_TYPES,
  ['.jpg', '.jpeg', '.png', '.webp', '.pdf'],
  'Format bukti bayar harus JPG, PNG, WebP, atau PDF',
);

export const uploadAvatarMiddleware = createDiskUploader(
  'avatars',
  'avatar',
  AVATAR_MIME_TYPES,
  ['.jpg', '.jpeg', '.png', '.webp'],
  'Format foto profil harus JPG, PNG, atau WebP',
);

export function toPublicUploadUrl(filename: string): string {
  return `/uploads/receipts/${filename}`;
}

export function toPublicAvatarUrl(filename: string): string {
  return `/uploads/avatars/${filename}`;
}
