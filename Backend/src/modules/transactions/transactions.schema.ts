import { z, registry, bearerAuth, ErrorResponseSchema, UuidParamSchema } from '../../openapi/registry';

export const CreateTransactionSchema = registry.register(
  'CreateTransactionRequest',
  z.object({
    type: z.enum(['expense', 'income']).openapi({ example: 'expense' }),
    amount: z.coerce
      .number()
      .int('Nominal harus bilangan bulat (Rupiah)')
      .positive('Nominal harus lebih dari 0')
      .openapi({ example: 1500000 }),
    title: z
      .string()
      .trim()
      .min(1, 'Keperluan / judul transaksi wajib diisi')
      .max(180)
      .openapi({ example: 'Beli bahan seserahan' }),
    fundSourceId: z.string().uuid('fundSourceId harus UUID valid'),
    categoryId: z.string().uuid().nullable().optional(),
    vendorId: z.string().uuid().nullable().optional(),
    paymentStatus: z.enum(['paid', 'pending']).default('paid').openapi({ example: 'paid' }),
    transactionDate: z.string().optional().openapi({ example: '2026-12-07T10:00:00.000Z' }),
    notes: z.string().trim().max(1000).nullable().optional(),
    receiptUrl: z.string().trim().nullable().optional(),
    clientOfflineId: z.string().trim().max(100).nullable().optional().openapi({
      example: 'offline-1733560000-abc123',
      description: 'ID unik dari IndexedDB client agar sinkronisasi offline bersifat idempotent',
    }),
  }),
);

export const UpdateTransactionSchema = registry.register(
  'UpdateTransactionRequest',
  z.object({
    type: z.enum(['expense', 'income']).optional(),
    amount: z.coerce.number().int().positive().optional(),
    title: z.string().trim().min(1).max(180).optional(),
    fundSourceId: z.string().uuid().optional(),
    categoryId: z.string().uuid().nullable().optional(),
    vendorId: z.string().uuid().nullable().optional(),
    paymentStatus: z.enum(['paid', 'pending']).optional(),
    transactionDate: z.string().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    receiptUrl: z.string().trim().nullable().optional(),
  }),
);

export const SyncTransactionsSchema = registry.register(
  'SyncTransactionsRequest',
  z.object({
    items: z.array(CreateTransactionSchema).min(1).max(100),
  }),
);

export const TransactionListQuerySchema = z.object({
  q: z.string().trim().optional().openapi({ param: { name: 'q', in: 'query' } }),
  fundSourceId: z.string().uuid().optional().openapi({ param: { name: 'fundSourceId', in: 'query' } }),
  categoryId: z.string().uuid().optional().openapi({ param: { name: 'categoryId', in: 'query' } }),
  vendorId: z.string().uuid().optional().openapi({ param: { name: 'vendorId', in: 'query' } }),
  type: z.enum(['expense', 'income']).optional().openapi({ param: { name: 'type', in: 'query' } }),
  paymentStatus: z
    .enum(['paid', 'pending'])
    .optional()
    .openapi({ param: { name: 'paymentStatus', in: 'query' } }),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .openapi({ param: { name: 'startDate', in: 'query' } }),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .openapi({ param: { name: 'endDate', in: 'query' } }),
  page: z.coerce.number().int().min(1).default(1).openapi({ param: { name: 'page', in: 'query' } }),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(20)
    .openapi({ param: { name: 'limit', in: 'query' } }),
});

export function registerTransactionsOpenApi() {
  registry.registerPath({
    method: 'get',
    path: '/api/transactions',
    tags: ['Transactions'],
    summary: 'Riwayat transaksi dengan pencarian teks, filter sumber dana/kategori/tanggal, dan paginasi',
    security: [{ [bearerAuth.name]: [] }],
    request: { query: TransactionListQuerySchema },
    responses: { 200: { description: 'Daftar transaksi dan ringkasan filter' } },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/transactions',
    tags: ['Transactions'],
    summary: 'Catat transaksi cepat (pengeluaran atau top-up dana masuk)',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      body: {
        required: true,
        content: {
          'application/json': { schema: CreateTransactionSchema },
          'multipart/form-data': {
            schema: CreateTransactionSchema.extend({
              receipt: z.any().optional().openapi({ type: 'string', format: 'binary' }),
            }),
          },
        },
      },
    },
    responses: {
      201: { description: 'Transaksi berhasil dicatat' },
      200: { description: 'Transaksi offline sudah tersinkron sebelumnya (idempotent)' },
      400: { description: 'Validasi gagal', content: { 'application/json': { schema: ErrorResponseSchema } } },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/transactions/sync',
    tags: ['Transactions'],
    summary: 'Sinkronisasi batch antrean transaksi offline (IndexedDB) saat kembali online',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      body: {
        required: true,
        content: { 'application/json': { schema: SyncTransactionsSchema } },
      },
    },
    responses: {
      200: { description: 'Hasil sinkronisasi batch offline' },
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/transactions/{id}',
    tags: ['Transactions'],
    summary: 'Edit transaksi dan sesuaikan saldo sumber dana secara atomik',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      params: UuidParamSchema,
      body: { required: true, content: { 'application/json': { schema: UpdateTransactionSchema } } },
    },
    responses: { 200: { description: 'Transaksi berhasil diperbarui' } },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/transactions/{id}',
    tags: ['Transactions'],
    summary: 'Hapus transaksi dan pulihkan saldo sumber dana (serta status termin jika terkait cicilan)',
    security: [{ [bearerAuth.name]: [] }],
    request: { params: UuidParamSchema },
    responses: { 200: { description: 'Transaksi berhasil dihapus' } },
  });
}
