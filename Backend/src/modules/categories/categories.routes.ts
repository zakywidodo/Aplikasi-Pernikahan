import { Router } from 'express';
import { authenticate, requireWeddingMember } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { UuidParamSchema } from '../../openapi/registry';
import { CreateCategorySchema, UpdateCategorySchema } from './categories.schema';
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from './categories.service';

export const categoriesRouter = Router();

categoriesRouter.use(authenticate, requireWeddingMember);

categoriesRouter.get('/', async (req, res, next) => {
  try {
    const data = await listCategories(req.weddingContext!.weddingId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

categoriesRouter.post('/', validateRequest({ body: CreateCategorySchema }), async (req, res, next) => {
  try {
    const data = await createCategory(req.weddingContext!.weddingId, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

categoriesRouter.patch(
  '/:id',
  validateRequest({ params: UuidParamSchema, body: UpdateCategorySchema }),
  async (req, res, next) => {
    try {
      const data = await updateCategory(req.weddingContext!.weddingId, req.params.id, req.body);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

categoriesRouter.delete(
  '/:id',
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      const force = req.query.force === 'true';
      await deleteCategory(req.weddingContext!.weddingId, req.params.id, force);
      res.json({ success: true, message: 'Kategori anggaran berhasil dihapus' });
    } catch (err) {
      next(err);
    }
  },
);
