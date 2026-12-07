import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { checkDbHealth } from './db';
import { errorHandler } from './middleware/errorHandler';
import { getOpenApiDocument } from './openapi/setup';
import { authRouter } from './modules/auth/auth.routes';
import { weddingsRouter } from './modules/weddings/weddings.routes';
import { categoriesRouter } from './modules/categories/categories.routes';
import { vendorsRouter } from './modules/vendors/vendors.routes';
import { installmentsRouter } from './modules/installments/installments.routes';
import { fundSourcesRouter } from './modules/fund-sources/fundSources.routes';
import { transactionsRouter } from './modules/transactions/transactions.routes';
import { reportsRouter } from './modules/reports/reports.routes';
import { uploadsRouter } from './modules/uploads/uploads.routes';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: allowedOrigins.length > 0 ? allowedOrigins : true,
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/uploads', express.static(env.resolvedUploadDir));

  app.get('/api/health', async (_req, res) => {
    try {
      await checkDbHealth();
      res.json({
        success: true,
        status: 'ok',
        database: 'connected',
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      res.status(503).json({
        success: false,
        status: 'degraded',
        database: 'disconnected',
        message: err instanceof Error ? err.message : 'Database connection error',
      });
    }
  });

  const openApiDoc = getOpenApiDocument(`http://localhost:${env.PORT}`);
  app.get('/api-docs.json', (_req, res) => {
    res.json(openApiDoc);
  });
  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(openApiDoc, {
      customSiteTitle: 'Wedding Budget PWA - API Docs',
      swaggerOptions: {
        persistAuthorization: true,
      },
    }),
  );

  app.use('/api/auth', authRouter);
  app.use('/api/weddings', weddingsRouter);
  app.use('/api/categories', categoriesRouter);
  app.use('/api/vendors', vendorsRouter);
  app.use('/api/installments', installmentsRouter);
  app.use('/api/fund-sources', fundSourcesRouter);
  app.use('/api/transactions', transactionsRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/uploads', uploadsRouter);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Endpoint tidak ditemukan',
      },
    });
  });

  app.use(errorHandler);

  return app;
}
