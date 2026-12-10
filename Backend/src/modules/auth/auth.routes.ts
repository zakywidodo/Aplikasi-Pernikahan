import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { toPublicAvatarUrl, uploadAvatarMiddleware } from '../../middleware/upload';
import { validateRequest } from '../../middleware/validate';
import {
  GoogleAuthSchema,
  LoginSchema,
  RegisterSchema,
  UpdatePasswordSchema,
  UpdateProfileSchema,
} from './auth.schema';
import {
  authenticateWithGoogle,
  getGoogleOAuthUrl,
  getUserProfile,
  handleGoogleOAuthCallback,
  loginUser,
  registerUser,
  updateUserPassword,
  updateUserProfile,
} from './auth.service';
import { badRequest } from '../../utils/errors';

export const authRouter = Router();

authRouter.post('/register', validateRequest({ body: RegisterSchema }), async (req, res, next) => {
  try {
    const data = await registerUser(req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', validateRequest({ body: LoginSchema }), async (req, res, next) => {
  try {
    const data = await loginUser(req.body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/google', validateRequest({ body: GoogleAuthSchema }), async (req, res, next) => {
  try {
    const data = await authenticateWithGoogle(req.body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/google/url', (_req, res) => {
  const data = getGoogleOAuthUrl();
  res.json({ success: true, data });
});

authRouter.get('/google/callback', async (req, res, next) => {
  try {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    if (!code) {
      throw badRequest('Query parameter code tidak ditemukan');
    }
    const data = await handleGoogleOAuthCallback(code);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/profile', authenticate, async (req, res, next) => {
  try {
    const data = await getUserProfile(req.authUser!.userId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

authRouter.patch(
  '/profile',
  authenticate,
  validateRequest({ body: UpdateProfileSchema }),
  async (req, res, next) => {
    try {
      const data = await updateUserProfile(req.authUser!.userId, req.body);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/profile/avatar',
  authenticate,
  uploadAvatarMiddleware.single('avatar'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        throw badRequest('File foto profil (field: avatar) wajib diunggah', undefined, 'FILE_REQUIRED');
      }
      const avatarUrl = toPublicAvatarUrl(req.file.filename);
      const data = await updateUserProfile(req.authUser!.userId, { avatarUrl });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.patch(
  '/password',
  authenticate,
  validateRequest({ body: UpdatePasswordSchema }),
  async (req, res, next) => {
    try {
      await updateUserPassword(req.authUser!.userId, req.body);
      res.json({ success: true, message: 'Password berhasil diperbarui' });
    } catch (err) {
      next(err);
    }
  },
);
