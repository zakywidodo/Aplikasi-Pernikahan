import { z, registry, bearerAuth, ErrorResponseSchema, UuidParamSchema } from '../../openapi/registry';

export const InlineInstallmentInputSchema = z.object({
  title: z.string().trim().min(1).max(100).openapi({ example: 'Booking Fee' }),
  plannedAmount: z.number().int().positive().openapi({ example: 5000000 }),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
    .nullable()
    .optional()
    .openapi({ example: '2027-01-15' }),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const CreateVendorSchema = registry.register(
  'CreateVendorRequest',
  z.object({
    categoryId: z.string().uuid('categoryId harus UUID valid').openapi({
      example: '550e8400-e29b-41d4-a716-446655440000',
    }),
    name: z.string().trim().min(1, 'Nama vendor wajib diisi').max(160).openapi({ example: 'Rasa Nusantara Catering' }),
    contactName: z.string().trim().max(120).nullable().optional().openapi({ example: 'Ibu Sari' }),
    contactPhone: z.string().trim().max(40).nullable().optional().openapi({ example: '081234567890' }),
    contractAmount: z.number().int().min(0).default(0).openapi({ example: 50000000 }),
    status: z.enum(['negotiating', 'booked', 'paid_off', 'cancelled']).default('booked').openapi({ example: 'booked' }),
    notes: z.string().trim().max(1000).nullable().optional().openapi({ example: 'Paket 500 pax + pondokan' }),
    installments: z.array(InlineInstallmentInputSchema).optional().openapi({
      example: [
        { title: 'Booking Fee', plannedAmount: 5000000, dueDate: '2027-01-15' },
        { title: 'DP 1 (50%)', plannedAmount: 20000000, dueDate: '2027-03-01' },
        { title: 'Pelunasan', plannedAmount: 25000000, dueDate: '2027-06-01' },
      ],
    }),
  }),
);

export const UpdateVendorSchema = registry.register(
  'UpdateVendorRequest',
  z.object({
    categoryId: z.string().uuid().optional(),
    name: z.string().trim().min(1).max(160).optional(),
    contactName: z.string().trim().max(120).nullable().optional(),
    contactPhone: z.string().trim().max(40).nullable().optional(),
    contractAmount: z.number().int().min(0).optional(),
    status: z.enum(['negotiating', 'booked', 'paid_off', 'cancelled']).optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  }),
);

export const VendorListQuerySchema = z.object({
  categoryId: z.string().uuid().optional().openapi({ param: { name: 'categoryId', in: 'query' } }),
  status: z
    .enum(['negotiating', 'booked', 'paid_off', 'cancelled'])
    .optional()
    .openapi({ param: { name: 'status', in: 'query' } }),
});

export function registerVendorsOpenApi() {
  registry.registerPath({
    method: 'get',
    path: '/api/vendors',
    tags: ['Vendors'],
    summary: 'Daftar vendor beserta ringkasan nominal terbayar dan sisa cicilan',
    security: [{ [bearerAuth.name]: [] }],
    request: { query: VendorListQuerySchema },
    responses: { 200: { description: 'Daftar vendor' } },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/vendors/{id}',
    tags: ['Vendors'],
    summary: 'Detail vendor, termin pembayaran (cicilan), dan riwayat transaksi terkait',
    security: [{ [bearerAuth.name]: [] }],
    request: { params: UuidParamSchema },
    responses: {
      200: { description: 'Detail vendor' },
      404: { description: 'Vendor tidak ditemukan', content: { 'application/json': { schema: ErrorResponseSchema } } },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/vendors',
    tags: ['Vendors'],
    summary: 'Tambah vendor baru (opsional langsung pecah termin Booking Fee/DP/Pelunasan)',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      body: { required: true, content: { 'application/json': { schema: CreateVendorSchema } } },
    },
    responses: { 201: { description: 'Vendor berhasil dibuat' } },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/vendors/{id}',
    tags: ['Vendors'],
    summary: 'Perbarui data atau nilai kontrak vendor',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      params: UuidParamSchema,
      body: { required: true, content: { 'application/json': { schema: UpdateVendorSchema } } },
    },
    responses: { 200: { description: 'Vendor berhasil diperbarui' } },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/vendors/{id}',
    tags: ['Vendors'],
    summary: 'Hapus vendor (tambahkan ?force=true jika sudah memiliki transaksi lunas)',
    security: [{ [bearerAuth.name]: [] }],
    request: {
      params: UuidParamSchema,
      query: z.object({ force: z.enum(['true', 'false']).optional() }),
    },
    responses: { 200: { description: 'Vendor berhasil dihapus' } },
  });
}
