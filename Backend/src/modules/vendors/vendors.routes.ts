import { Router } from 'express';
import { authenticate, requireWeddingMember } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { UuidParamSchema } from '../../openapi/registry';
import { CreateVendorSchema, UpdateVendorSchema, VendorListQuerySchema } from './vendors.schema';
import {
  createVendor,
  deleteVendor,
  getVendorDetail,
  listVendors,
  updateVendor,
} from './vendors.service';
import { CreateInstallmentBodyOnlySchema } from '../installments/installments.schema';
import { createInstallment } from '../installments/installments.service';

export const vendorsRouter = Router();

vendorsRouter.use(authenticate, requireWeddingMember);

vendorsRouter.get('/', validateRequest({ query: VendorListQuerySchema }), async (req, res, next) => {
  try {
    const data = await listVendors(req.weddingContext!.weddingId, {
      categoryId: req.query.categoryId as string | undefined,
      status: req.query.status as 'negotiating' | 'booked' | 'paid_off' | 'cancelled' | undefined,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

vendorsRouter.get('/:id', validateRequest({ params: UuidParamSchema }), async (req, res, next) => {
  try {
    const data = await getVendorDetail(req.weddingContext!.weddingId, req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

vendorsRouter.post('/', validateRequest({ body: CreateVendorSchema }), async (req, res, next) => {
  try {
    const data = await createVendor(req.weddingContext!.weddingId, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

vendorsRouter.post(
  '/:id/installments',
  validateRequest({ params: UuidParamSchema, body: CreateInstallmentBodyOnlySchema }),
  async (req, res, next) => {
    try {
      const data = await createInstallment(req.weddingContext!.weddingId, {
        ...req.body,
        vendorId: req.params.id,
      });
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

vendorsRouter.patch(
  '/:id',
  validateRequest({ params: UuidParamSchema, body: UpdateVendorSchema }),
  async (req, res, next) => {
    try {
      const data = await updateVendor(req.weddingContext!.weddingId, req.params.id, req.body);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

vendorsRouter.delete('/:id', validateRequest({ params: UuidParamSchema }), async (req, res, next) => {
  try {
    const force = req.query.force === 'true';
    await deleteVendor(req.weddingContext!.weddingId, req.params.id, force);
    res.json({ success: true, message: 'Vendor berhasil dihapus' });
  } catch (err) {
    next(err);
  }
});
