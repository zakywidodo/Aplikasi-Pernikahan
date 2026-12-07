import { z } from 'zod';
import {
  OpenAPIRegistry,
  OpenApiGeneratorV3,
  extendZodWithOpenApi,
} from '@asteasolutions/zod-to-openapi';

extendZodWithOpenApi(z);

export { z };

export const registry = new OpenAPIRegistry();

export const bearerAuth = registry.registerComponent('securitySchemes', 'bearerAuth', {
  type: 'http',
  scheme: 'bearer',
  bearerFormat: 'JWT',
  description: 'Masukkan JWT access token hasil login/register (tanpa kata Bearer di UI Swagger)',
});

export const ErrorDetailSchema = z.object({
  path: z.string().openapi({ example: 'email' }),
  message: z.string().openapi({ example: 'Format email tidak valid' }),
});

export const ErrorResponseSchema = registry.register(
  'ErrorResponse',
  z.object({
    success: z.literal(false).openapi({ example: false }),
    error: z.object({
      code: z.string().openapi({ example: 'VALIDATION_ERROR' }),
      message: z.string().openapi({ example: 'Data input tidak valid' }),
      details: z.array(ErrorDetailSchema).optional(),
    }),
  }),
);

export const UuidParamSchema = z.object({
  id: z.string().uuid('ID harus berupa UUID valid').openapi({
    param: { name: 'id', in: 'path' },
    example: '550e8400-e29b-41d4-a716-446655440000',
  }),
});

export function buildOpenApiDocument(serverUrl = 'http://localhost:4000') {
  const generator = new OpenApiGeneratorV3(registry.definitions);
  return generator.generateDocument({
    openapi: '3.0.3',
    info: {
      title: 'Wedding Budget PWA API (Calon Pengantin)',
      version: '1.0.0',
      description:
        'REST API untuk mencatat, memantau, dan menyelaraskan anggaran pernikahan bagi pasangan calon pengantin (2 akun terhubung dalam 1 ruang wedding_id).',
    },
    servers: [
      {
        url: serverUrl,
        description: 'Local Development Server',
      },
    ],
    tags: [
      { name: 'Health', description: 'Status server dan koneksi database' },
      { name: 'Auth', description: 'Registrasi, Login Email/Google, Profil & Keamanan Akun' },
      { name: 'Weddings', description: 'Ruang pernikahan, kode undangan pasangan, dan dashboard ringkasan' },
      { name: 'Categories', description: 'Pos anggaran pernikahan' },
      { name: 'Vendors', description: 'Data vendor & nilai kesepakatan kontrak' },
      { name: 'Installments', description: 'Termin cicilan vendor, jatuh tempo, dan tandai lunas' },
      { name: 'FundSources', description: 'Kantong sumber dana (Tabungan Bersama, Pihak Pria/Wanita, Keluarga)' },
      { name: 'Transactions', description: 'Catat transaksi cepat, riwayat, filter, dan sinkronisasi offline' },
      { name: 'Reports', description: 'Rekapitulasi laporan budget & ekspor format WhatsApp' },
      { name: 'Uploads', description: 'Upload lampiran bukti bayar' },
    ],
  });
}
