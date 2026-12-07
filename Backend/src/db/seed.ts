import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { db, pool } from './index';
import { users } from './schema';
import { registerUser } from '../modules/auth/auth.service';
import { createWedding, joinWeddingByInviteCode } from '../modules/weddings/weddings.service';
import { listCategories } from '../modules/categories/categories.service';
import { listFundSources } from '../modules/fund-sources/fundSources.service';
import { createVendor } from '../modules/vendors/vendors.service';
import { payInstallment } from '../modules/installments/installments.service';
import { createTransaction } from '../modules/transactions/transactions.service';

async function seed() {
  console.log('[Seed] Memulai pengisian data demo Wedding Budget...');

  const [existingCreator] = await db
    .select()
    .from(users)
    .where(eq(users.email, 'raka@demo.id'))
    .limit(1);

  if (existingCreator) {
    console.log('[Seed] Data demo sudah tersedia (raka@demo.id). Lewati seeding.');
    return;
  }

  const creatorAuth = await registerUser({
    name: 'Raka Pratama',
    email: 'raka@demo.id',
    password: 'Password123!',
  });

  const partnerAuth = await registerUser({
    name: 'Nadia Putri',
    email: 'nadia@demo.id',
    password: 'Password123!',
  });

  const weddingRes = await createWedding(
    { userId: creatorAuth.user.id, email: creatorAuth.user.email },
    {
      coupleName: 'Raka & Nadia',
      partnerAName: 'Raka',
      partnerBName: 'Nadia',
      weddingDate: '2027-06-20',
      targetBudget: 150000000,
      creatorLabel: 'Calon Pengantin Pria',
      useDefaultCategories: true,
      useDefaultFundSources: true,
    },
  );

  await joinWeddingByInviteCode(
    { userId: partnerAuth.user.id, email: partnerAuth.user.email },
    {
      inviteCode: weddingRes.wedding.inviteCode,
      partnerLabel: 'Calon Pengantin Wanita',
    },
  );

  const weddingId = weddingRes.wedding.id;
  const categories = await listCategories(weddingId);
  const wallets = await listFundSources(weddingId);

  const jointWallet = wallets.find((w) => w.type === 'joint') ?? wallets[0];
  const groomWallet = wallets.find((w) => w.type === 'groom') ?? wallets[0];
  const brideWallet = wallets.find((w) => w.type === 'bride') ?? wallets[0];

  // Top-up awal ke dompet sumber dana
  await createTransaction(weddingId, creatorAuth.user.id, {
    type: 'income',
    amount: 45000000,
    title: 'Setoran Tabungan Bersama Q1',
    fundSourceId: jointWallet.id,
    paymentStatus: 'paid',
    notes: 'Tabungan bulanan bersama',
  });

  await createTransaction(weddingId, creatorAuth.user.id, {
    type: 'income',
    amount: 20000000,
    title: 'Dana Kontribusi Pihak Pria',
    fundSourceId: groomWallet.id,
    paymentStatus: 'paid',
  });

  await createTransaction(weddingId, partnerAuth.user.id, {
    type: 'income',
    amount: 20000000,
    title: 'Dana Kontribusi Pihak Wanita',
    fundSourceId: brideWallet.id,
    paymentStatus: 'paid',
  });

  const cateringCat = categories.find((c) => c.name === 'Katering') ?? categories[0];
  const venueCat = categories.find((c) => c.name === 'Venue') ?? categories[0];
  const seserahanCat = categories.find((c) => c.name.includes('Seserahan')) ?? categories[0];

  const cateringDetail = await createVendor(weddingId, {
    categoryId: cateringCat.id,
    name: 'Rasa Nusantara Catering',
    contactName: 'Ibu Sari',
    contactPhone: '081234567890',
    contractAmount: 50000000,
    status: 'booked',
    notes: 'Paket 500 pax + 4 pondokan',
    installments: [
      { title: 'Booking Fee', plannedAmount: 5000000, dueDate: '2026-12-10' },
      { title: 'DP 1 (40%)', plannedAmount: 20000000, dueDate: '2027-02-15' },
      { title: 'Pelunasan', plannedAmount: 25000000, dueDate: '2027-06-05' },
    ],
  });

  const venueDetail = await createVendor(weddingId, {
    categoryId: venueCat.id,
    name: 'Pendopo Agung Garden',
    contactName: 'Mas Dimas',
    contactPhone: '081398765432',
    contractAmount: 22000000,
    status: 'booked',
    installments: [
      { title: 'Booking Tanggal', plannedAmount: 5000000, dueDate: '2026-12-01' },
      { title: 'Pelunasan Gedung', plannedAmount: 17000000, dueDate: '2027-04-20' },
    ],
  });

  // Lunasi booking fee katering
  await payInstallment(weddingId, creatorAuth.user.id, cateringDetail.installments[0].id, {
    fundSourceId: jointWallet.id,
    actualAmount: 5000000,
    notes: 'Transfer BCA ke rekening vendor',
  });

  // Lunasi booking venue
  await payInstallment(weddingId, partnerAuth.user.id, venueDetail.installments[0].id, {
    fundSourceId: groomWallet.id,
    actualAmount: 5000000,
    notes: 'DP kunci tanggal acara',
  });

  // Catat pengeluaran cepat seserahan
  await createTransaction(weddingId, partnerAuth.user.id, {
    type: 'expense',
    amount: 2750000,
    title: 'Kotak & Perlengkapan Seserahan',
    fundSourceId: brideWallet.id,
    categoryId: seserahanCat.id,
    paymentStatus: 'paid',
  });

  console.log('[Seed] Selesai!');
  console.log('  Akun Creator : raka@demo.id / Password123!');
  console.log('  Akun Partner : nadia@demo.id / Password123!');
  console.log(`  Invite Code  : ${weddingRes.wedding.inviteCode}`);
}

seed()
  .catch((err) => {
    console.error('[Seed] Gagal:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
