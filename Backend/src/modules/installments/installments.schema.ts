import { z, registry, bearerAuth, ErrorResponseSchema, UuidParamSchema } from '../../openapi/registry';

export const CreateInstallmentBodyOnlySchema = registry.register(
  'CreateVendorInstallmentRequest',
  z.object({
    title: z.string().trim().min(1, 'Judul termin wajib diisi').max(100).openapi({ example: 'DP 1' }),
    installmentOrder: z.number().int().min(1).optional().openapi({ example: 2 }),
    plannedAmount: z.number().int().positive('Nominal termin harus lebih dari 0').openapi({ example: 15000000 }),
    dueDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal jatuh tempo harus YYYY-MM-DD')
      .nullable()
      .optional()
      .openapi({ example: '2027-03-15' }),
    notes: z.string().trim().max(500).nullable().optional(),
  }),
);

export const CreateInstallmentSchema = registry.register(
  'CreateInstallmentRequest',
  CreateInstallmentBodyOnlySchema.extend({
    vendorId: z.string().uuid('vendorId harus UUID valid'),
  }),
);

export const UpdateInstallmentSchema = registry.register(
  'UpdateInstallmentRequest',
  z.object({
    title: z.string().trim().min(1).max(100).optional(),
    installmentOrder: z.number().int().min(1).optional(),
    plannedAmount: z.number().int().positive().optional(),
    dueDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
      .nullable()
      .optional(),
    receiptUrl: z.string().trim().nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  }),
);

export const PayInstallmentSchema = registry.register(
  'PayInstallmentRequest',
  z.object({
    fundSourceId: z.string().uuid('fundSourceId harus UUID valid'),
    actualAmount: z.coerce
      .number()
      .int('Nominal aktual harus bilangan bulat')
      .positive('Nominal aktual harus lebih dari 0')
      .optional()
      .openapi({ example: 15000000 }),
    paidAt: z
      .string()
      .optional()
      .openapi({ example: '2027-03-10T10:30:00.000Z' }),
    receiptUrl: z.string().trim().nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  }),
);

export const InstallmentQuerySchema = z.object({
  vendorId: z.string().uuid().optional().openapi({ param: { name: 'vendorId', in: 'query' } }),
  status: z
    .enum(['pending', 'overdue', 'paid'])
    .optional()
    .openapi({ param: { name: 'status', in: 'query' } }),
});

export function registerInstallmentsOpenApi() {
  registry.registerPath({
    method: 'get',
    path: '/api/installments',
    tags: ['Installments'],
    summary: 'Daftar seluruh termin cicilan vendor (bisa filter pending / overdue / paid)',
    security: [{ [bearerAuth.name]: [] }],
    request: { query: InstallmentQuerySchema },
    responses: { 200: { description: 'Daftar termin cicilan' } },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/installments',
    tags: ['Installments'],
    summary: 'Tambah termin pembayaran baru untuk vendor tertentu',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      body: { required: true, content: { 'application/json': { schema: CreateInstallmentSchema } } },
    },
    responses: { 201: { description: 'Termin cicilan berhasil dibuat' } },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/vendors/{id}/installments',
    tags: ['Installments'],
    summary: 'Tambah termin pembayaran baru di bawah vendor {id}',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      params: UuidParamSchema,
      body: {
        required: true,
        content: { 'application/json': { schema: CreateInstallmentBodyOnlySchema } },
      },
    },
    responses: { 201: { description: 'Termin cicilan berhasil dibuat' } },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/installments/{id}',
    tags: ['Installments'],
    summary: 'Ubah rincian termin cicilan',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      params: UuidParamSchema,
      body: { required: true, content: { 'application/json': { schema: UpdateInstallmentSchema } } },
    },
    responses: { 200: { description: 'Termin berhasil diperbarui' } },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/installments/{id}',
    tags: ['Installments'],
    summary: 'Hapus termin cicilan yang belum dibayar',
    security: [{ [bearerAuth.name]: [] }],
    request: { params: UuidParamSchema },
    responses: { 200: { description: 'Termin berhasil dihapus' } },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/installments/{id}/pay',
    tags: ['Installments'],
    summary: 'Tandai lunas / bayar cicilan (JSON atau multipart/form-data dengan lampiran bukti bayar)',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      params: UuidParamSchema,
      body: {
        required: true,
        content: {
          'application/json': { schema: PayInstallmentSchema },
          'multipart/form-data': {
            schema: PayInstallmentSchema.extend({
              receipt: z.any().optional().openapi({ type: 'string', format: 'binary' }),
            }),
          },
        },
      },
    },
    responses: {
      200: { description: 'Cicilan ditandai lunas, transaksi dibuat, dan saldo sumber dana diperbarui' },
      409: { description: 'Cicilan sudah berstatus lunas', content: { 'application/json': { schema: ErrorResponseSchema } } },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/installments/{id}/receipt',
    tags: ['Installments'],
    summary: 'Upload atau ganti lampiran bukti bayar untuk termin cicilan',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      params: UuidParamSchema,
      body: {
        required: true,
        content: {
          'multipart/form-data': {
            schema: z.object({
              receipt: z.any().openapi({ type: 'string', format: 'binary' }),
            }),
          },
        },
      },
    },
    responses: {
      200: { description: 'Bukti bayar berhasil diunggah' },
    },
  });
}
