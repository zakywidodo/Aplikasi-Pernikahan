import { z, registry, buildOpenApiDocument } from './registry';
import { registerAuthOpenApi } from '../modules/auth/auth.schema';
import { registerWeddingsOpenApi } from '../modules/weddings/weddings.schema';
import { registerCategoriesOpenApi } from '../modules/categories/categories.schema';
import { registerVendorsOpenApi } from '../modules/vendors/vendors.schema';
import { registerInstallmentsOpenApi } from '../modules/installments/installments.schema';
import { registerFundSourcesOpenApi } from '../modules/fund-sources/fundSources.schema';
import { registerTransactionsOpenApi } from '../modules/transactions/transactions.schema';
import { registerReportsOpenApi } from '../modules/reports/reports.routes';
import { registerUploadsOpenApi } from '../modules/uploads/uploads.routes';

let cachedDocument: ReturnType<typeof buildOpenApiDocument> | null = null;

export function getOpenApiDocument(serverUrl?: string) {
  if (cachedDocument) return cachedDocument;

  registry.registerPath({
    method: 'get',
    path: '/api/health',
    tags: ['Health'],
    summary: 'Cek status server dan koneksi PostgreSQL',
    responses: {
      200: {
        description: 'Server sehat dan terhubung ke database',
        content: {
          'application/json': {
            schema: z.object({
              success: z.literal(true),
              status: z.string().openapi({ example: 'ok' }),
              database: z.string().openapi({ example: 'connected' }),
              timestamp: z.string(),
            }),
          },
        },
      },
    },
  });

  registerAuthOpenApi();
  registerWeddingsOpenApi();
  registerCategoriesOpenApi();
  registerVendorsOpenApi();
  registerInstallmentsOpenApi();
  registerFundSourcesOpenApi();
  registerTransactionsOpenApi();
  registerReportsOpenApi();
  registerUploadsOpenApi();

  cachedDocument = buildOpenApiDocument(serverUrl);
  return cachedDocument;
}
