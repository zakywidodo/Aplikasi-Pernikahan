import { Router } from 'express';
import { authenticate, requireWeddingMember } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { CreateWeddingSchema, JoinWeddingSchema, UpdateWeddingSchema } from './weddings.schema';
import {
  createWedding,
  getCurrentWedding,
  getWeddingDashboard,
  joinWeddingByInviteCode,
  regenerateInviteCode,
  updateCurrentWedding,
} from './weddings.service';

export const weddingsRouter = Router();

weddingsRouter.use(authenticate);

weddingsRouter.post('/', validateRequest({ body: CreateWeddingSchema }), async (req, res, next) => {
  try {
    const data = await createWedding(req.authUser!, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

weddingsRouter.post('/join', validateRequest({ body: JoinWeddingSchema }), async (req, res, next) => {
  try {
    const data = await joinWeddingByInviteCode(req.authUser!, req.body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

weddingsRouter.get('/current', requireWeddingMember, async (req, res, next) => {
  try {
    const data = await getCurrentWedding(req.weddingContext!.weddingId, req.weddingContext!.memberId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

weddingsRouter.patch(
  '/current',
  requireWeddingMember,
  validateRequest({ body: UpdateWeddingSchema }),
  async (req, res, next) => {
    try {
      const data = await updateCurrentWedding(
        req.weddingContext!.weddingId,
        req.weddingContext!.memberId,
        req.body,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

weddingsRouter.post('/current/regenerate-invite', requireWeddingMember, async (req, res, next) => {
  try {
    const data = await regenerateInviteCode(req.weddingContext!.weddingId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

weddingsRouter.get('/dashboard', requireWeddingMember, async (req, res, next) => {
  try {
    const data = await getWeddingDashboard(
      req.weddingContext!.weddingId,
      req.weddingContext!.memberId,
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

weddingsRouter.get('/current/dashboard', requireWeddingMember, async (req, res, next) => {
  try {
    const data = await getWeddingDashboard(
      req.weddingContext!.weddingId,
      req.weddingContext!.memberId,
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});
