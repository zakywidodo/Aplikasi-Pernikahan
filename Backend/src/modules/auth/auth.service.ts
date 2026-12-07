import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { and, eq } from 'drizzle-orm';
import { OAuth2Client } from 'google-auth-library';
import { db } from '../../db';
import { users, weddingMembers, weddings, User } from '../../db/schema';
import { env } from '../../config/env';
import { signAuthToken } from '../../utils/jwt';
import { badRequest, conflict, notFound, unauthorized } from '../../utils/errors';

const googleClient = new OAuth2Client(
  env.GOOGLE_CLIENT_ID || undefined,
  env.GOOGLE_CLIENT_SECRET || undefined,
  env.GOOGLE_REDIRECT_URI || undefined,
);

function serializeUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    authProvider: user.authProvider,
    hasPassword: Boolean(user.passwordHash),
    createdAt: user.createdAt.toISOString(),
  };
}

export async function getActiveWeddingSummary(userId: string) {
  const [membership] = await db
    .select({
      weddingId: weddings.id,
      coupleName: weddings.coupleName,
      inviteCode: weddings.inviteCode,
      role: weddingMembers.role,
      label: weddingMembers.label,
    })
    .from(weddingMembers)
    .innerJoin(weddings, eq(weddingMembers.weddingId, weddings.id))
    .where(and(eq(weddingMembers.userId, userId), eq(weddingMembers.status, 'active')))
    .limit(1);

  return membership ?? null;
}

export async function registerUser(input: { name: string; email: string; password: string }) {
  const normalizedEmail = input.email.trim().toLowerCase();

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existing) {
    throw conflict('Email sudah terdaftar. Silakan masuk dengan akun Anda.', 'EMAIL_ALREADY_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const [created] = await db
    .insert(users)
    .values({
      name: input.name.trim(),
      email: normalizedEmail,
      authProvider: 'local',
      passwordHash,
    })
    .returning();

  const token = signAuthToken({
    userId: created.id,
    email: created.email,
    weddingId: null,
  });

  return {
    token,
    user: serializeUser(created),
    wedding: null,
  };
}

export async function loginUser(input: { email: string; password: string }) {
  const normalizedEmail = input.email.trim().toLowerCase();

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (!user) {
    throw unauthorized('Email atau password tidak sesuai', 'INVALID_CREDENTIALS');
  }

  if (!user.passwordHash) {
    throw badRequest(
      'Akun ini terdaftar menggunakan Google. Silakan masuk via Google atau atur password di Pengaturan Akun.',
      undefined,
      'PASSWORD_NOT_SET',
    );
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw unauthorized('Email atau password tidak sesuai', 'INVALID_CREDENTIALS');
  }

  const wedding = await getActiveWeddingSummary(user.id);
  const token = signAuthToken({
    userId: user.id,
    email: user.email,
    weddingId: wedding?.weddingId ?? null,
  });

  return {
    token,
    user: serializeUser(user),
    wedding,
  };
}

interface VerifiedGoogleProfile {
  googleId: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}

async function resolveGoogleProfile(input: {
  idToken?: string;
  devUser?: { email: string; name: string; googleId?: string; avatarUrl?: string };
}): Promise<VerifiedGoogleProfile> {
  if (input.idToken && !input.idToken.startsWith('dev-mock:') && env.GOOGLE_CLIENT_ID) {
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: input.idToken,
        audience: env.GOOGLE_CLIENT_ID,
      });
      const payload = ticket.getPayload();
      if (!payload || !payload.email || !payload.sub) {
        throw unauthorized('Payload token Google tidak lengkap', 'INVALID_GOOGLE_TOKEN');
      }
      return {
        googleId: payload.sub,
        email: payload.email.toLowerCase(),
        name: payload.name || payload.email.split('@')[0],
        avatarUrl: payload.picture ?? null,
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'AppError') throw err;
      throw unauthorized('Google ID Token tidak valid atau kedaluwarsa', 'INVALID_GOOGLE_TOKEN');
    }
  }

  if (!env.allowGoogleDevMock) {
    throw badRequest(
      'GOOGLE_CLIENT_ID belum dikonfigurasi dan mode uji lokal dinonaktifkan',
      undefined,
      'GOOGLE_OAUTH_NOT_CONFIGURED',
    );
  }

  if (input.devUser) {
    const email = input.devUser.email.trim().toLowerCase();
    const fallbackGoogleId =
      input.devUser.googleId?.trim() ||
      `dev-google-${crypto.createHash('sha256').update(email).digest('hex').slice(0, 16)}`;
    return {
      googleId: fallbackGoogleId,
      email,
      name: input.devUser.name.trim(),
      avatarUrl: input.devUser.avatarUrl ?? null,
    };
  }

  if (input.idToken && input.idToken.startsWith('dev-mock:')) {
    const parts = input.idToken.slice('dev-mock:'.length).split(':');
    const email = parts[0]?.trim().toLowerCase();
    const name = parts[1]?.trim() || email?.split('@')[0] || 'Pengguna Google';
    if (!email || !email.includes('@')) {
      throw badRequest(
        'Format dev-mock token harus dev-mock:email@example.com:Nama',
        undefined,
        'INVALID_DEV_MOCK_TOKEN',
      );
    }
    return {
      googleId: `dev-google-${crypto.createHash('sha256').update(email).digest('hex').slice(0, 16)}`,
      email,
      name,
      avatarUrl: null,
    };
  }

  throw badRequest(
    'Sertakan idToken Google atau devUser untuk autentikasi Google',
    undefined,
    'GOOGLE_TOKEN_REQUIRED',
  );
}

export async function authenticateWithGoogle(input: {
  idToken?: string;
  devUser?: { email: string; name: string; googleId?: string; avatarUrl?: string };
}) {
  const profile = await resolveGoogleProfile(input);

  let [user] = await db
    .select()
    .from(users)
    .where(eq(users.googleId, profile.googleId))
    .limit(1);

  if (!user) {
    const [existingByEmail] = await db
      .select()
      .from(users)
      .where(eq(users.email, profile.email))
      .limit(1);

    if (existingByEmail) {
      const [updated] = await db
        .update(users)
        .set({
          googleId: profile.googleId,
          avatarUrl: existingByEmail.avatarUrl ?? profile.avatarUrl,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existingByEmail.id))
        .returning();
      user = updated;
    } else {
      const [created] = await db
        .insert(users)
        .values({
          email: profile.email,
          name: profile.name,
          avatarUrl: profile.avatarUrl,
          authProvider: 'google',
          googleId: profile.googleId,
        })
        .returning();
      user = created;
    }
  }

  const wedding = await getActiveWeddingSummary(user.id);
  const token = signAuthToken({
    userId: user.id,
    email: user.email,
    weddingId: wedding?.weddingId ?? null,
  });

  return {
    token,
    user: serializeUser(user),
    wedding,
  };
}

export function getGoogleOAuthUrl() {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return { configured: false, url: null };
  }
  const url = googleClient.generateAuthUrl({
    access_type: 'offline',
    scope: ['openid', 'email', 'profile'],
    prompt: 'select_account',
  });
  return { configured: true, url };
}

export async function handleGoogleOAuthCallback(code: string) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw badRequest('Google OAuth2 belum dikonfigurasi di .env', undefined, 'GOOGLE_OAUTH_NOT_CONFIGURED');
  }
  const { tokens } = await googleClient.getToken(code);
  if (!tokens.id_token) {
    throw badRequest('Google tidak mengembalikan id_token', undefined, 'INVALID_GOOGLE_RESPONSE');
  }
  return authenticateWithGoogle({ idToken: tokens.id_token });
}

export async function getUserProfile(userId: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) {
    throw notFound('Pengguna tidak ditemukan', 'USER_NOT_FOUND');
  }
  const wedding = await getActiveWeddingSummary(user.id);
  return {
    user: serializeUser(user),
    wedding,
  };
}

export async function updateUserProfile(
  userId: string,
  input: { name?: string; avatarUrl?: string | null },
) {
  const updates: Partial<typeof users.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.avatarUrl !== undefined) updates.avatarUrl = input.avatarUrl;

  const [updated] = await db
    .update(users)
    .set(updates)
    .where(eq(users.id, userId))
    .returning();

  if (!updated) {
    throw notFound('Pengguna tidak ditemukan', 'USER_NOT_FOUND');
  }
  return { user: serializeUser(updated) };
}

export async function updateUserPassword(
  userId: string,
  input: { currentPassword?: string; newPassword: string },
) {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) {
    throw notFound('Pengguna tidak ditemukan', 'USER_NOT_FOUND');
  }

  if (user.passwordHash) {
    if (!input.currentPassword) {
      throw badRequest('Password saat ini wajib diisi', undefined, 'CURRENT_PASSWORD_REQUIRED');
    }
    const matches = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!matches) {
      throw unauthorized('Password saat ini tidak sesuai', 'INVALID_CURRENT_PASSWORD');
    }
  }

  const passwordHash = await bcrypt.hash(input.newPassword, 10);
  await db
    .update(users)
    .set({ passwordHash, updatedAt: new Date() })
    .where(eq(users.id, userId));
}
