import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { getOpenApiDocument } from '../src/openapi/setup';
import { signAuthToken, verifyAuthToken } from '../src/utils/jwt';
import {
  DEFAULT_CATEGORY_TEMPLATES,
  DEFAULT_FUND_SOURCES,
  diffDaysFromToday,
  formatRupiah,
  generateInviteCode,
} from '../src/utils/templates';

const app = createApp();

describe('OpenAPI & Swagger Documentation', () => {
  it('generates all core PRD paths and security schemes', () => {
    const doc = getOpenApiDocument();
    expect(doc.openapi).toBe('3.0.3');
    expect(doc.components?.securitySchemes?.bearerAuth).toBeDefined();

    const expectedPaths = [
      '/api/health',
      '/api/auth/register',
      '/api/auth/login',
      '/api/auth/google',
      '/api/auth/profile',
      '/api/weddings',
      '/api/weddings/join',
      '/api/weddings/current',
      '/api/weddings/dashboard',
      '/api/categories',
      '/api/vendors',
      '/api/installments',
      '/api/installments/{id}/pay',
      '/api/fund-sources',
      '/api/transactions',
      '/api/transactions/sync',
      '/api/reports/summary',
      '/api/uploads/receipt',
    ];

    for (const p of expectedPaths) {
      expect(doc.paths[p], `Missing OpenAPI path: ${p}`).toBeDefined();
    }
  });

  it('serves /api-docs.json and /api-docs UI', async () => {
    const jsonRes = await request(app).get('/api-docs.json');
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.body.info.title).toContain('Wedding Budget');

    const uiRes = await request(app).get('/api-docs/');
    expect(uiRes.status).toBe(200);
    expect(uiRes.text).toContain('swagger-ui');
  });
});

describe('Templates & Utility Helpers', () => {
  it('default category percentages sum to 100%', () => {
    const sum = DEFAULT_CATEGORY_TEMPLATES.reduce((acc, item) => acc + item.percentage, 0);
    expect(sum).toBe(100);
  });

  it('provides the 4 standard Indonesian wedding fund sources', () => {
    expect(DEFAULT_FUND_SOURCES.map((f) => f.name)).toEqual([
      'Tabungan Bersama',
      'Pihak Pria',
      'Pihak Wanita',
      'Keluarga',
    ]);
  });

  it('generates formatted invite codes and signs/verifies JWT tokens', () => {
    const code = generateInviteCode();
    expect(code).toMatch(/^NKH-[A-Z2-9]{6}$/);

    const token = signAuthToken({
      userId: '550e8400-e29b-41d4-a716-446655440000',
      email: 'raka@example.com',
      weddingId: '660e8400-e29b-41d4-a716-446655440001',
    });
    const decoded = verifyAuthToken(token);
    expect(decoded.userId).toBe('550e8400-e29b-41d4-a716-446655440000');
    expect(decoded.weddingId).toBe('660e8400-e29b-41d4-a716-446655440001');
  });

  it('formats Rupiah and computes date countdown', () => {
    expect(formatRupiah(1500000)).toContain('1.500.000');
    const today = new Date().toISOString().slice(0, 10);
    expect(diffDaysFromToday(today)).toBe(0);
    expect(diffDaysFromToday(null)).toBeNull();
  });
});

describe('HTTP Validation & Auth Guards', () => {
  it('returns 400 VALIDATION_ERROR for invalid register payload', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'bukan-email',
      password: '123',
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 401 MISSING_TOKEN on protected endpoints without Authorization header', async () => {
    const res = await request(app).get('/api/weddings/dashboard');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('MISSING_TOKEN');
  });

  it('returns 401 INVALID_TOKEN for malformed JWT', async () => {
    const res = await request(app)
      .get('/api/auth/profile')
      .set('Authorization', 'Bearer token-palsu');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  it('returns 404 ROUTE_NOT_FOUND for unknown API paths', async () => {
    const res = await request(app).get('/api/tidak-ada');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});
