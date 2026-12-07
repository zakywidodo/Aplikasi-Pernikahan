import { z, registry, bearerAuth, ErrorResponseSchema } from '../../openapi/registry';

export const NotificationPreferencesSchema = z.object({
  dueReminderDays: z.number().int().min(0).max(30).default(3),
  partnerActivity: z.boolean().default(true),
  weeklySummary: z.boolean().default(false),
});

export const CreateWeddingSchema = registry.register(
  'CreateWeddingRequest',
  z.object({
    coupleName: z
      .string()
      .trim()
      .min(2, 'Nama pasangan minimal 2 karakter')
      .max(160)
      .openapi({ example: 'Raka & Nadia' }),
    partnerAName: z.string().trim().max(80).optional().openapi({ example: 'Raka' }),
    partnerBName: z.string().trim().max(80).optional().openapi({ example: 'Nadia' }),
    weddingDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
      .nullable()
      .optional()
      .openapi({ example: '2027-06-20' }),
    targetBudget: z
      .number()
      .int('Target budget harus bilangan bulat (Rupiah)')
      .min(0)
      .openapi({ example: 150000000 }),
    creatorLabel: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .default('Calon Pengantin 1')
      .openapi({ example: 'Calon Pengantin Pria' }),
    useDefaultCategories: z.boolean().default(true).openapi({ example: true }),
    useDefaultFundSources: z.boolean().default(true).openapi({ example: true }),
  }),
);

export const JoinWeddingSchema = registry.register(
  'JoinWeddingRequest',
  z.object({
    inviteCode: z
      .string()
      .trim()
      .min(4, 'Kode undangan tidak valid')
      .max(20)
      .openapi({ example: 'NKH-7K4M9P' }),
    partnerLabel: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .default('Calon Pengantin 2')
      .openapi({ example: 'Calon Pengantin Wanita' }),
  }),
);

export const UpdateWeddingSchema = registry.register(
  'UpdateWeddingRequest',
  z.object({
    coupleName: z.string().trim().min(2).max(160).optional(),
    partnerAName: z.string().trim().max(80).nullable().optional(),
    partnerBName: z.string().trim().max(80).nullable().optional(),
    weddingDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
      .nullable()
      .optional(),
    targetBudget: z.number().int().min(0).optional(),
    status: z.enum(['planning', 'completed', 'archived']).optional(),
    notificationPreferences: NotificationPreferencesSchema.partial().optional(),
    myLabel: z.string().trim().min(2).max(60).optional(),
  }),
);

export function registerWeddingsOpenApi() {
  registry.registerPath({
    method: 'post',
    path: '/api/weddings',
    tags: ['Weddings'],
    summary: 'Buat ruang pernikahan baru (Setup Awal + template kategori & sumber dana)',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      body: {
        required: true,
        content: { 'application/json': { schema: CreateWeddingSchema } },
      },
    },
    responses: {
      201: { description: 'Ruang pernikahan berhasil dibuat' },
      400: { description: 'Validasi gagal', content: { 'application/json': { schema: ErrorResponseSchema } } },
      409: { description: 'User sudah terhubung ke ruang pernikahan', content: { 'application/json': { schema: ErrorResponseSchema } } },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/weddings/join',
    tags: ['Weddings'],
    summary: 'Gabung ke ruang pernikahan pasangan menggunakan kode undangan (maks 2 akun)',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      body: {
        required: true,
        content: { 'application/json': { schema: JoinWeddingSchema } },
      },
    },
    responses: {
      200: { description: 'Berhasil terhubung ke ruang pernikahan pasangan' },
      404: { description: 'Kode undangan tidak ditemukan', content: { 'application/json': { schema: ErrorResponseSchema } } },
      409: { description: 'Ruang pernikahan sudah penuh (2 akun) atau user sudah tergabung', content: { 'application/json': { schema: ErrorResponseSchema } } },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/weddings/current',
    tags: ['Weddings'],
    summary: 'Ambil detail ruang pernikahan aktif, kode undangan, dan daftar pasangan',
    security: [{ [bearerAuth.name]: [] }],
    responses: {
      200: { description: 'Detail ruang pernikahan' },
      403: { description: 'Belum tergabung di ruang pernikahan', content: { 'application/json': { schema: ErrorResponseSchema } } },
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/weddings/current',
    tags: ['Weddings'],
    summary: 'Perbarui pengaturan pernikahan (tanggal, target budget, preferensi notifikasi, label)',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      body: {
        required: true,
        content: { 'application/json': { schema: UpdateWeddingSchema } },
      },
    },
    responses: {
      200: { description: 'Pengaturan pernikahan berhasil diperbarui' },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/weddings/current/regenerate-invite',
    tags: ['Weddings'],
    summary: 'Buat ulang kode undangan baru untuk ruang pernikahan',
    security: [{ [bearerAuth.name]: [] }],
    responses: {
      200: { description: 'Kode undangan baru berhasil dibuat' },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/weddings/dashboard',
    tags: ['Weddings'],
    summary: 'Dashboard ringkasan budget, countdown hari-H, cicilan terdekat, dan aktivitas pasangan',
    security: [{ [bearerAuth.name]: [] }],
    responses: {
      200: { description: 'Ringkasan dashboard pernikahan' },
    },
  });
}
