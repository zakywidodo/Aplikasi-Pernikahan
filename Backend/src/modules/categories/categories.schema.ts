import { z, registry, bearerAuth, ErrorResponseSchema, UuidParamSchema } from '../../openapi/registry';

export const CreateCategorySchema = registry.register(
  'CreateCategoryRequest',
  z.object({
    name: z.string().trim().min(1, 'Nama kategori wajib diisi').max(100).openapi({ example: 'Hiburan & MC' }),
    allocatedAmount: z
      .number()
      .int('Nominal alokasi harus bilangan bulat')
      .min(0)
      .default(0)
      .openapi({ example: 10000000 }),
    sortOrder: z.number().int().min(0).optional().openapi({ example: 9 }),
    icon: z.string().trim().max(50).default('wallet').openapi({ example: 'music' }),
    color: z.string().trim().max(30).nullable().optional().openapi({ example: '#7C3AED' }),
  }),
);

export const UpdateCategorySchema = registry.register(
  'UpdateCategoryRequest',
  z.object({
    name: z.string().trim().min(1).max(100).optional(),
    allocatedAmount: z.number().int().min(0).optional(),
    sortOrder: z.number().int().min(0).optional(),
    icon: z.string().trim().max(50).optional(),
    color: z.string().trim().max(30).nullable().optional(),
  }),
);

export function registerCategoriesOpenApi() {
  registry.registerPath({
    method: 'get',
    path: '/api/categories',
    tags: ['Categories'],
    summary: 'Daftar seluruh pos anggaran dengan progres pemakaian dan komitmen vendor',
    security: [{ [bearerAuth.name]: [] }],
    responses: {
      200: { description: 'Daftar kategori anggaran' },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/categories',
    tags: ['Categories'],
    summary: 'Tambah pos anggaran baru',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      body: { required: true, content: { 'application/json': { schema: CreateCategorySchema } } },
    },
    responses: {
      201: { description: 'Kategori berhasil dibuat' },
      400: { description: 'Validasi gagal', content: { 'application/json': { schema: ErrorResponseSchema } } },
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/categories/{id}',
    tags: ['Categories'],
    summary: 'Ubah detail atau alokasi pos anggaran',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      params: UuidParamSchema,
      body: { required: true, content: { 'application/json': { schema: UpdateCategorySchema } } },
    },
    responses: {
      200: { description: 'Kategori berhasil diperbarui' },
      404: { description: 'Kategori tidak ditemukan', content: { 'application/json': { schema: ErrorResponseSchema } } },
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/categories/{id}',
    tags: ['Categories'],
    summary: 'Hapus pos anggaran (tambahkan ?force=true jika masih memiliki vendor)',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      params: UuidParamSchema,
      query: z.object({
        force: z.enum(['true', 'false']).optional(),
      }),
    },
    responses: {
      200: { description: 'Kategori berhasil dihapus' },
      409: { description: 'Kategori masih memiliki vendor aktif', content: { 'application/json': { schema: ErrorResponseSchema } } },
    },
  });
}
