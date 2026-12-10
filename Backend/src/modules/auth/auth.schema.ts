import { z, registry, bearerAuth, ErrorResponseSchema } from '../../openapi/registry';

export const RegisterSchema = registry.register(
  'RegisterRequest',
  z.object({
    name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120).openapi({ example: 'Raka Pratama' }),
    email: z.string().trim().email('Format email tidak valid').openapi({ example: 'raka@example.com' }),
    password: z
      .string()
      .min(6, 'Password minimal 6 karakter')
      .max(100)
      .openapi({ example: 'Rahasia123!' }),
  }),
);

export const LoginSchema = registry.register(
  'LoginRequest',
  z.object({
    email: z.string().trim().email('Format email tidak valid').openapi({ example: 'raka@example.com' }),
    password: z.string().min(1, 'Password wajib diisi').openapi({ example: 'Rahasia123!' }),
  }),
);

export const GoogleAuthSchema = registry.register(
  'GoogleAuthRequest',
  z.object({
    idToken: z
      .string()
      .optional()
      .openapi({
        example: 'dev-mock:nadia@example.com:Nadia Putri',
        description:
          'Google ID Token dari Google Sign-In. Di mode development tanpa GOOGLE_CLIENT_ID, dapat memakai format dev-mock:email:nama atau objek devUser.',
      }),
    devUser: z
      .object({
        email: z.string().trim().email(),
        name: z.string().trim().min(2).max(120),
        googleId: z.string().optional(),
        avatarUrl: z.string().url().optional(),
      })
      .optional(),
  }),
);

export const UpdateProfileSchema = registry.register(
  'UpdateProfileRequest',
  z.object({
    name: z.string().trim().min(2).max(120).optional().openapi({ example: 'Raka Pratama' }),
    avatarUrl: z
      .string()
      .trim()
      .min(1, 'URL avatar tidak boleh kosong')
      .nullable()
      .optional()
      .openapi({ example: null }),
  }),
);

export const UpdatePasswordSchema = registry.register(
  'UpdatePasswordRequest',
  z.object({
    currentPassword: z.string().optional().openapi({ example: 'Rahasia123!' }),
    newPassword: z.string().min(6, 'Password baru minimal 6 karakter').max(100).openapi({ example: 'Baru12345!' }),
  }),
);

export const AuthUserDtoSchema = registry.register(
  'AuthUser',
  z.object({
    id: z.string().uuid(),
    email: z.string().email(),
    name: z.string(),
    avatarUrl: z.string().nullable(),
    authProvider: z.enum(['local', 'google']),
    hasPassword: z.boolean(),
    createdAt: z.string(),
  }),
);

export const WeddingMembershipSummarySchema = registry.register(
  'WeddingMembershipSummary',
  z.object({
    weddingId: z.string().uuid(),
    coupleName: z.string(),
    inviteCode: z.string(),
    role: z.enum(['creator', 'partner']),
    label: z.string(),
  }),
);

export const AuthResponseSchema = registry.register(
  'AuthResponse',
  z.object({
    success: z.literal(true),
    data: z.object({
      token: z.string(),
      user: AuthUserDtoSchema,
      wedding: WeddingMembershipSummarySchema.nullable(),
    }),
  }),
);

export function registerAuthOpenApi() {
  registry.registerPath({
    method: 'post',
    path: '/api/auth/register',
    tags: ['Auth'],
    summary: 'Daftar akun baru dengan Email & Password',
    request: {
      body: {
        required: true,
        content: { 'application/json': { schema: RegisterSchema } },
      },
    },
    responses: {
      201: {
        description: 'Akun berhasil dibuat',
        content: { 'application/json': { schema: AuthResponseSchema } },
      },
      400: { description: 'Validasi gagal', content: { 'application/json': { schema: ErrorResponseSchema } } },
      409: { description: 'Email sudah terdaftar', content: { 'application/json': { schema: ErrorResponseSchema } } },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/auth/login',
    tags: ['Auth'],
    summary: 'Masuk dengan Email & Password',
    request: {
      body: {
        required: true,
        content: { 'application/json': { schema: LoginSchema } },
      },
    },
    responses: {
      200: {
        description: 'Login berhasil',
        content: { 'application/json': { schema: AuthResponseSchema } },
      },
      401: { description: 'Email atau password salah', content: { 'application/json': { schema: ErrorResponseSchema } } },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/auth/google',
    tags: ['Auth'],
    summary: 'Masuk atau daftar dengan Google OAuth (ID Token atau mode uji lokal)',
    request: {
      body: {
        required: true,
        content: { 'application/json': { schema: GoogleAuthSchema } },
      },
    },
    responses: {
      200: {
        description: 'Autentikasi Google berhasil',
        content: { 'application/json': { schema: AuthResponseSchema } },
      },
      400: { description: 'Token Google tidak valid', content: { 'application/json': { schema: ErrorResponseSchema } } },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/auth/google/url',
    tags: ['Auth'],
    summary: 'Dapatkan URL OAuth2 Google (jika GOOGLE_CLIENT_ID dikonfigurasi)',
    responses: {
      200: {
        description: 'URL redirect Google OAuth',
        content: {
          'application/json': {
            schema: z.object({
              success: z.literal(true),
              data: z.object({ url: z.string().nullable(), configured: z.boolean() }),
            }),
          },
        },
      },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/auth/profile',
    tags: ['Auth'],
    summary: 'Ambil profil pengguna dan ruang pernikahan aktif',
    security: [{ [bearerAuth.name]: [] }],
    responses: {
      200: {
        description: 'Profil akun pengguna',
        content: {
          'application/json': {
            schema: z.object({
              success: z.literal(true),
              data: z.object({
                user: AuthUserDtoSchema,
                wedding: WeddingMembershipSummarySchema.nullable(),
              }),
            }),
          },
        },
      },
      401: { description: 'Unauthorized', content: { 'application/json': { schema: ErrorResponseSchema } } },
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/auth/profile',
    tags: ['Auth'],
    summary: 'Perbarui nama atau avatar profil pribadi',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      body: {
        required: true,
        content: { 'application/json': { schema: UpdateProfileSchema } },
      },
    },
    responses: {
      200: {
        description: 'Profil berhasil diperbarui',
        content: {
          'application/json': {
            schema: z.object({
              success: z.literal(true),
              data: z.object({ user: AuthUserDtoSchema }),
            }),
          },
        },
      },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/auth/profile/avatar',
    tags: ['Auth'],
    summary: 'Upload foto profil pengguna (JPG, PNG, atau WebP maks 5MB)',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      body: {
        required: true,
        content: {
          'multipart/form-data': {
            schema: z.object({
              avatar: z.any().openapi({ type: 'string', format: 'binary' }),
            }),
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Foto profil berhasil diunggah',
        content: {
          'application/json': {
            schema: z.object({
              success: z.literal(true),
              data: z.object({ user: AuthUserDtoSchema }),
            }),
          },
        },
      },
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/auth/password',
    tags: ['Auth'],
    summary: 'Ubah atau atur password akun',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      body: {
        required: true,
        content: { 'application/json': { schema: UpdatePasswordSchema } },
      },
    },
    responses: {
      200: {
        description: 'Password berhasil diperbarui',
        content: {
          'application/json': {
            schema: z.object({
              success: z.literal(true),
              message: z.string(),
            }),
          },
        },
      },
    },
  });
}
