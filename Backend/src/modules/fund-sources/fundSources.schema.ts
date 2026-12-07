import { z, registry, bearerAuth, ErrorResponseSchema, UuidParamSchema } from '../../openapi/registry';

export const CreateFundSourceSchema = registry.register(
  'CreateFundSourceRequest',
  z.object({
    name: z.string().trim().min(1, 'Nama sumber dana wajib diisi').max(100).openapi({ example: 'Rekening Mandiri Bersama' }),
    type: z.enum(['joint', 'groom', 'bride', 'family', 'other']).default('other').openapi({ example: 'joint' }),
    initialBalance: z.number().int().min(0).default(0).openapi({ example: 25000000 }),
    notes: z.string().trim().max(500).nullable().optional().openapi({ example: 'Tabungan khusus DP vendor' }),
  }),
);

export const UpdateFundSourceSchema = registry.register(
  'UpdateFundSourceRequest',
  z.object({
    name: z.string().trim().min(1).max(100).optional(),
    type: z.enum(['joint', 'groom', 'bride', 'family', 'other']).optional(),
    initialBalance: z.number().int().min(0).optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  }),
);

export function registerFundSourcesOpenApi() {
  registry.registerPath({
    method: 'get',
    path: '/api/fund-sources',
    tags: ['FundSources'],
    summary: 'Daftar kantong sumber dana beserta total dana masuk, pengeluaran, dan saldo saat ini',
    security: [{ [bearerAuth.name]: [] }],
    responses: {
      200: { description: 'Daftar sumber dana' },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/fund-sources',
    tags: ['FundSources'],
    summary: 'Tambah kantong sumber dana baru',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      body: { required: true, content: { 'application/json': { schema: CreateFundSourceSchema } } },
    },
    responses: {
      201: { description: 'Sumber dana berhasil dibuat' },
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/fund-sources/{id}',
    tags: ['FundSources'],
    summary: 'Perbarui informasi atau saldo awal sumber dana',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      params: UuidParamSchema,
      body: { required: true, content: { 'application/json': { schema: UpdateFundSourceSchema } } },
    },
    responses: {
      200: { description: 'Sumber dana berhasil diperbarui' },
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/fund-sources/{id}',
    tags: ['FundSources'],
    summary: 'Hapus kantong sumber dana (jika belum memiliki riwayat transaksi)',
    security: [{ [bearerAuth.name]: [] }],
    request: { params: UuidParamSchema },
    responses: {
      200: { description: 'Sumber dana berhasil dihapus' },
      409: { description: 'Masih ada transaksi terkait', content: { 'application/json': { schema: ErrorResponseSchema } } },
    },
  });
}
