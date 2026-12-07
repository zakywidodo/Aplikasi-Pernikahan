import { Request, Response, NextFunction } from 'express';
import { and, eq } from 'drizzle-orm';
import { db } from '../db';
import { users, weddingMembers } from '../db/schema';
import { verifyAuthToken } from '../utils/jwt';
import { forbidden, unauthorized } from '../utils/errors';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  name: string;
  tokenWeddingId: string | null;
}

export interface WeddingContext {
  weddingId: string;
  memberId: string;
  role: 'creator' | 'partner';
  label: string;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
      weddingContext?: WeddingContext;
    }
  }
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(unauthorized('Token autentikasi tidak ditemukan', 'MISSING_TOKEN'));
      return;
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      next(unauthorized('Token autentikasi kosong', 'MISSING_TOKEN'));
      return;
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      next(unauthorized('Token tidak valid atau sudah kedaluwarsa', 'INVALID_TOKEN'));
      return;
    }

    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
      })
      .from(users)
      .where(eq(users.id, payload.userId))
      .limit(1);

    if (!user) {
      next(unauthorized('Akun pengguna tidak ditemukan', 'USER_NOT_FOUND'));
      return;
    }

    req.authUser = {
      userId: user.id,
      email: user.email,
      name: user.name,
      tokenWeddingId: payload.weddingId ?? null,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export async function requireWeddingMember(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser) {
      next(unauthorized());
      return;
    }

    const requestedWeddingIdHeader = req.headers['x-wedding-id'];
    const requestedWeddingId =
      typeof requestedWeddingIdHeader === 'string' && requestedWeddingIdHeader.trim()
        ? requestedWeddingIdHeader.trim()
        : req.authUser.tokenWeddingId;

    const conditions = [
      eq(weddingMembers.userId, req.authUser.userId),
      eq(weddingMembers.status, 'active'),
    ];

    if (requestedWeddingId) {
      conditions.push(eq(weddingMembers.weddingId, requestedWeddingId));
    }

    const [membership] = await db
      .select({
        memberId: weddingMembers.id,
        weddingId: weddingMembers.weddingId,
        role: weddingMembers.role,
        label: weddingMembers.label,
      })
      .from(weddingMembers)
      .where(and(...conditions))
      .limit(1);

    if (!membership) {
      next(
        forbidden(
          requestedWeddingId
            ? 'Anda bukan anggota aktif dari ruang pernikahan tersebut'
            : 'Anda belum terhubung ke ruang pernikahan. Buat ruang baru atau gabung via kode undangan.',
          'WEDDING_MEMBERSHIP_REQUIRED',
        ),
      );
      return;
    }

    req.weddingContext = {
      weddingId: membership.weddingId,
      memberId: membership.memberId,
      role: membership.role,
      label: membership.label,
    };

    next();
  } catch (err) {
    next(err);
  }
}
