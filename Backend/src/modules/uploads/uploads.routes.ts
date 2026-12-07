import { Router } from 'express';
import { z, registry, bearerAuth, ErrorResponseSchema } from '../../openapi/registry';
import { authenticate, requireWeddingMember } from '../../middleware/auth';
import { toPublicUploadUrl, uploadReceiptMiddleware } from '../../middleware/upload';
import { badRequest } from '../../utils/errors';

export function registerUploadsOpenApi() {
  registry.registerPath({
    method: 'post',
    path: '/api/uploads/receipt',
    tags: ['Uploads'],
    summary: 'Upload lampiran bukti bayar (JPG, PNG, WebP, atau PDF maks 5MB)',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      body: {
        required: true,
        content: {
          'multipart/form-data': {
            schema: z.object({
              receipt: z.any().openapi({ type: 'string', format: 'binary' }),
            }),
          },
        },
      },
    },
    responses: {
      201: { description: 'File berhasil diunggah dan menghasilkan receiptUrl' },
      400: { description: 'File tidak valid', content: { 'application/json': { schema: ErrorResponseSchema } } },
    },
  });
}

export const uploadsRouter = Router();

uploadsRouter.use(authenticate, requireWeddingMember);

uploadsRouter.post('/receipt', uploadReceiptMiddleware.single('receipt'), (req, res, next) => {
  try {
    if (!req.file) {
      throw badRequest('File bukti bayar (field: receipt) wajib diunggah', undefined, 'FILE_REQUIRED');
    }
    res.status(201).json({
      success: true,
      data: {
        receiptUrl: toPublicUploadUrl(req.file.filename),
        filename: req.file.filename,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
      },
    });
  } catch (err) {
    next(err);
  }
});
