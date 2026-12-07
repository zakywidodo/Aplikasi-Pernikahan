import { Router } from 'express';
import { authenticate, requireWeddingMember } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { UuidParamSchema } from '../../openapi/registry';
import { CreateFundSourceSchema, UpdateFundSourceSchema } from './fundSources.schema';
import {
  createFundSource,
  deleteFundSource,
  listFundSources,
  updateFundSource,
} from './fundSources.service';

export const fundSourcesRouter = Router();

fundSourcesRouter.use(authenticate, requireWeddingMember);

fundSourcesRouter.get('/', async (req, res, next) => {
  try {
    const data = await listFundSources(req.weddingContext!.weddingId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

fundSourcesRouter.post(
  '/',
  validateRequest({ body: CreateFundSourceSchema }),
  async (req, res, next) => {
    try {
      const data = await createFundSource(req.weddingContext!.weddingId, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

fundSourcesRouter.patch(
  '/:id',
  validateRequest({ params: UuidParamSchema, body: UpdateFundSourceSchema }),
  async (req, res, next) => {
    try {
      const data = await updateFundSource(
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

fundSourcesRouter.delete(
  '/:id',
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      await deleteFundSource(req.weddingContext!.weddingId, req.params.id);
      res.json({ success: true, message: 'Sumber dana berhasil dihapus' });
    } catch (err) {
      next(err);
    }
  },
);
