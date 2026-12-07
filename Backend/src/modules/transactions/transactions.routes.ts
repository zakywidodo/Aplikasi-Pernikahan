import { Router } from 'express';
import { authenticate, requireWeddingMember } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { toPublicUploadUrl, uploadReceiptMiddleware } from '../../middleware/upload';
import { UuidParamSchema } from '../../openapi/registry';
import {
  CreateTransactionSchema,
  SyncTransactionsSchema,
  TransactionListQuerySchema,
  UpdateTransactionSchema,
} from './transactions.schema';
import {
  createTransaction,
  deleteTransaction,
  listTransactions,
  syncOfflineTransactions,
  updateTransaction,
} from './transactions.service';

export const transactionsRouter = Router();

transactionsRouter.use(authenticate, requireWeddingMember);

transactionsRouter.get(
  '/',
  validateRequest({ query: TransactionListQuerySchema }),
  async (req, res, next) => {
    try {
      const q = req.query as unknown as {
        q?: string;
        fundSourceId?: string;
        categoryId?: string;
        vendorId?: string;
        type?: 'expense' | 'income';
        paymentStatus?: 'paid' | 'pending';
        startDate?: string;
        endDate?: string;
        page: number;
        limit: number;
      };
      const data = await listTransactions(req.weddingContext!.weddingId, q);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

transactionsRouter.post(
  '/',
  uploadReceiptMiddleware.single('receipt'),
  validateRequest({ body: CreateTransactionSchema }),
  async (req, res, next) => {
    try {
      const receiptUrl = req.file ? toPublicUploadUrl(req.file.filename) : req.body.receiptUrl;
      const result = await createTransaction(req.weddingContext!.weddingId, req.authUser!.userId, {
        ...req.body,
        receiptUrl,
      });
      res.status(result.deduplicated ? 200 : 201).json({
        success: true,
        data: result.transaction,
        deduplicated: result.deduplicated,
      });
    } catch (err) {
      next(err);
    }
  },
);

transactionsRouter.post(
  '/sync',
  validateRequest({ body: SyncTransactionsSchema }),
  async (req, res, next) => {
    try {
      const data = await syncOfflineTransactions(
        req.weddingContext!.weddingId,
        req.authUser!.userId,
        req.body.items,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

transactionsRouter.patch(
  '/:id',
  validateRequest({ params: UuidParamSchema, body: UpdateTransactionSchema }),
  async (req, res, next) => {
    try {
      const data = await updateTransaction(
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

transactionsRouter.delete(
  '/:id',
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      await deleteTransaction(req.weddingContext!.weddingId, req.params.id);
      res.json({ success: true, message: 'Transaksi berhasil dihapus' });
    } catch (err) {
      next(err);
    }
  },
);
