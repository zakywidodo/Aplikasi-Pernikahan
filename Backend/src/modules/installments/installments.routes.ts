import { Router } from 'express';
import { authenticate, requireWeddingMember } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { toPublicUploadUrl, uploadReceiptMiddleware } from '../../middleware/upload';
import { UuidParamSchema } from '../../openapi/registry';
import { badRequest } from '../../utils/errors';
import {
  CreateInstallmentSchema,
  InstallmentQuerySchema,
  PayInstallmentSchema,
  UpdateInstallmentSchema,
} from './installments.schema';
import {
  attachInstallmentReceipt,
  createInstallment,
  deleteInstallment,
  listInstallments,
  payInstallment,
  updateInstallment,
} from './installments.service';

export const installmentsRouter = Router();

installmentsRouter.use(authenticate, requireWeddingMember);

installmentsRouter.get(
  '/',
  validateRequest({ query: InstallmentQuerySchema }),
  async (req, res, next) => {
    try {
      const data = await listInstallments(req.weddingContext!.weddingId, {
        vendorId: req.query.vendorId as string | undefined,
        status: req.query.status as 'pending' | 'overdue' | 'paid' | undefined,
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

installmentsRouter.post(
  '/',
  validateRequest({ body: CreateInstallmentSchema }),
  async (req, res, next) => {
    try {
      const data = await createInstallment(req.weddingContext!.weddingId, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

installmentsRouter.patch(
  '/:id',
  validateRequest({ params: UuidParamSchema, body: UpdateInstallmentSchema }),
  async (req, res, next) => {
    try {
      const data = await updateInstallment(
        req.weddingContext!.weddingId,
        req.params.id,
        req.body,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

installmentsRouter.delete(
  '/:id',
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      await deleteInstallment(req.weddingContext!.weddingId, req.params.id);
      res.json({ success: true, message: 'Termin cicilan berhasil dihapus' });
    } catch (err) {
      next(err);
    }
  },
);

installmentsRouter.post(
  '/:id/pay',
  uploadReceiptMiddleware.single('receipt'),
  validateRequest({ params: UuidParamSchema, body: PayInstallmentSchema }),
  async (req, res, next) => {
    try {
      const receiptUrl = req.file ? toPublicUploadUrl(req.file.filename) : req.body.receiptUrl;
      const data = await payInstallment(
        req.weddingContext!.weddingId,
        req.authUser!.userId,
        req.params.id,
        {
          ...req.body,
          receiptUrl,
        },
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

installmentsRouter.post(
  '/:id/receipt',
  validateRequest({ params: UuidParamSchema }),
  uploadReceiptMiddleware.single('receipt'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        throw badRequest('File bukti bayar (field: receipt) wajib diunggah', undefined, 'FILE_REQUIRED');
      }
      const receiptUrl = toPublicUploadUrl(req.file.filename);
      const data = await attachInstallmentReceipt(
        req.weddingContext!.weddingId,
        req.params.id,
        receiptUrl,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);
