import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { inArray } from 'drizzle-orm';
import { createApp } from '../src/app';
import { checkDbHealth, db, pool } from '../src/db';
import { users, weddings } from '../src/db/schema';

const app = createApp();
const createdUserIds: string[] = [];
const createdWeddingIds: string[] = [];

describe('End-to-End API Flow (PostgreSQL)', () => {
  beforeAll(async () => {
    const ok = await checkDbHealth();
    expect(ok).toBe(true);
  });

  afterAll(async () => {
    if (createdWeddingIds.length > 0) {
      await db.delete(weddings).where(inArray(weddings.id, createdWeddingIds));
    }
    if (createdUserIds.length > 0) {
      await db.delete(users).where(inArray(users.id, createdUserIds));
    }
    await pool.end();
  });

  it('executes complete couple onboarding, 2-member cap, vendor installments, quick tx, offline sync, and reports', async () => {
    const suffix = Date.now();
    const creatorEmail = `creator.${suffix}@test.id`;
    const partnerEmail = `partner.${suffix}@test.id`;
    const thirdEmail = `third.${suffix}@test.id`;

    // 1. Register creator via Email
    const regCreator = await request(app).post('/api/auth/register').send({
      name: 'Raka E2E',
      email: creatorEmail,
      password: 'Password123!',
    });
    expect(regCreator.status).toBe(201);
    let creatorToken = regCreator.body.data.token as string;
    createdUserIds.push(regCreator.body.data.user.id);

    // 2. Authenticate partner via Google dev-mock
    const authPartner = await request(app).post('/api/auth/google').send({
      devUser: { email: partnerEmail, name: 'Nadia E2E' },
    });
    expect(authPartner.status).toBe(200);
    let partnerToken = authPartner.body.data.token as string;
    createdUserIds.push(authPartner.body.data.user.id);

    // 3. Register third user (must be blocked by max 2 member rule)
    const regThird = await request(app).post('/api/auth/register').send({
      name: 'Orang Ketiga',
      email: thirdEmail,
      password: 'Password123!',
    });
    expect(regThird.status).toBe(201);
    const thirdToken = regThird.body.data.token as string;
    createdUserIds.push(regThird.body.data.user.id);

    // 4. Create wedding space
    const createWed = await request(app)
      .post('/api/weddings')
      .set('Authorization', `Bearer ${creatorToken}`)
      .send({
        coupleName: 'Raka & Nadia E2E',
        weddingDate: '2027-08-15',
        targetBudget: 100000000,
        creatorLabel: 'Mempelai Pria',
        useDefaultCategories: true,
        useDefaultFundSources: true,
      });
    expect(createWed.status).toBe(201);
    const weddingId = createWed.body.data.wedding.id as string;
    const inviteCode = createWed.body.data.wedding.inviteCode as string;
    creatorToken = createWed.body.data.token;
    createdWeddingIds.push(weddingId);

    // 5. Partner joins via invite code
    const joinPartner = await request(app)
      .post('/api/weddings/join')
      .set('Authorization', `Bearer ${partnerToken}`)
      .send({
        inviteCode,
        partnerLabel: 'Mempelai Wanita',
      });
    expect(joinPartner.status).toBe(200);
    partnerToken = joinPartner.body.data.token;

    // 6. Third user cannot join (max 2 active members)
    const joinThird = await request(app)
      .post('/api/weddings/join')
      .set('Authorization', `Bearer ${thirdToken}`)
      .send({
        inviteCode,
        partnerLabel: 'Tamu',
      });
    expect(joinThird.status).toBe(409);
    expect(joinThird.body.error.code).toBe('WEDDING_MEMBERS_FULL');

    // 7. Fetch seeded categories & fund sources
    const catRes = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${creatorToken}`);
    expect(catRes.status).toBe(200);
    expect(catRes.body.data.length).toBe(8);
    const cateringCatId = catRes.body.data[0].id as string;

    const fsRes = await request(app)
      .get('/api/fund-sources')
      .set('Authorization', `Bearer ${partnerToken}`);
    expect(fsRes.status).toBe(200);
    expect(fsRes.body.data.length).toBe(4);
    const jointWalletId = fsRes.body.data[0].id as string;

    // 8. Top-up wallet (income)
    const topUpRes = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${creatorToken}`)
      .send({
        type: 'income',
        amount: 30000000,
        title: 'Setoran Tabungan Bersama',
        fundSourceId: jointWalletId,
        paymentStatus: 'paid',
      });
    expect(topUpRes.status).toBe(201);

    // 9. Create vendor with 2 installments
    const vendorRes = await request(app)
      .post('/api/vendors')
      .set('Authorization', `Bearer ${creatorToken}`)
      .send({
        categoryId: cateringCatId,
        name: 'Catering Test',
        contractAmount: 25000000,
        installments: [
          { title: 'DP 1', plannedAmount: 10000000, dueDate: '2027-01-10' },
          { title: 'Pelunasan', plannedAmount: 15000000, dueDate: '2027-07-10' },
        ],
      });
    expect(vendorRes.status).toBe(201);
    const dp1Id = vendorRes.body.data.installments[0].id as string;

    // 10. Pay DP 1 -> creates transaction & deducts wallet balance
    const payRes = await request(app)
      .post(`/api/installments/${dp1Id}/pay`)
      .set('Authorization', `Bearer ${partnerToken}`)
      .send({
        fundSourceId: jointWalletId,
        actualAmount: 10000000,
        notes: 'Bayar DP 1 via transfer',
      });
    expect(payRes.status).toBe(200);
    expect(payRes.body.data.installment.status).toBe('paid');
    expect(Number(payRes.body.data.fundSource.currentBalance)).toBe(20000000);

    // 11. Offline sync batch idempotency test
    const syncRes1 = await request(app)
      .post('/api/transactions/sync')
      .set('Authorization', `Bearer ${partnerToken}`)
      .send({
        items: [
          {
            type: 'expense',
            amount: 500000,
            title: 'Test Mahar Offline',
            fundSourceId: jointWalletId,
            categoryId: cateringCatId,
            paymentStatus: 'paid',
            clientOfflineId: `offline-${suffix}-1`,
          },
        ],
      });
    expect(syncRes1.status).toBe(200);
    expect(syncRes1.body.data.syncedCount).toBe(1);

    const syncRes2 = await request(app)
      .post('/api/transactions/sync')
      .set('Authorization', `Bearer ${partnerToken}`)
      .send({
        items: [
          {
            type: 'expense',
            amount: 500000,
            title: 'Test Mahar Offline',
            fundSourceId: jointWalletId,
            categoryId: cateringCatId,
            paymentStatus: 'paid',
            clientOfflineId: `offline-${suffix}-1`,
          },
        ],
      });
    expect(syncRes2.status).toBe(200);
    expect(syncRes2.body.data.duplicateCount).toBe(1);

    // 12. Dashboard & Report check
    const dashRes = await request(app)
      .get('/api/weddings/dashboard')
      .set('Authorization', `Bearer ${creatorToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.budgetSummary.totalPaidExpense).toBe(10500000);
    expect(dashRes.body.data.budgetSummary.totalPendingInstallments).toBe(15000000);
    expect(dashRes.body.data.budgetSummary.safeRemainingBudget).toBe(74500000);
    expect(dashRes.body.data.budgetSummary.totalWalletBalance).toBe(19500000);

    const reportRes = await request(app)
      .get('/api/reports/summary')
      .set('Authorization', `Bearer ${partnerToken}`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.data.whatsappText).toContain('Raka & Nadia E2E');
  });
});
