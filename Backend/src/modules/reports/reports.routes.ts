import { Router } from 'express';
import { registry, bearerAuth } from '../../openapi/registry';
import { authenticate, requireWeddingMember } from '../../middleware/auth';
import { getWeddingDashboard } from '../weddings/weddings.service';
import { listFundSources } from '../fund-sources/fundSources.service';
import { listInstallments } from '../installments/installments.service';
import { formatRupiah } from '../../utils/templates';

export function registerReportsOpenApi() {
  registry.registerPath({
    method: 'get',
    path: '/api/reports/summary',
    tags: ['Reports'],
    summary: 'Rekapitulasi lengkap anggaran pernikahan dan teks laporan siap kirim ke WhatsApp',
    security: [{ [bearerAuth.name]: [] }],
    responses: {
      200: { description: 'Ringkasan laporan anggaran + whatsappText' },
    },
  });
}

export const reportsRouter = Router();

reportsRouter.use(authenticate, requireWeddingMember);

reportsRouter.get('/summary', async (req, res, next) => {
  try {
    const weddingId = req.weddingContext!.weddingId;
    const memberId = req.weddingContext!.memberId;

    const [dashboard, wallets, pendingInstallments] = await Promise.all([
      getWeddingDashboard(weddingId, memberId),
      listFundSources(weddingId),
      listInstallments(weddingId, { status: 'pending' }),
    ]);

    const s = dashboard.budgetSummary;
    const lines: string[] = [
      `*RINGKASAN ANGGARAN PERNIKAHAN*`,
      `Pasangan: *${dashboard.wedding.coupleName}*`,
      `Tanggal Acara: ${dashboard.wedding.weddingDate ?? 'Belum ditentukan'}${
        dashboard.countdownDays !== null ? ` (${dashboard.countdownDays} hari lagi)` : ''
      }`,
      ``,
      `*1. Ringkasan Keuangan*`,
      `- Target Budget: ${formatRupiah(s.targetBudget)}`,
      `- Sudah Terbayar: ${formatRupiah(s.totalPaidExpense)}`,
      `- Sisa Tagihan/Cicilan Vendor: ${formatRupiah(s.totalPendingInstallments)}`,
      `- Sisa Budget Aman: *${formatRupiah(s.safeRemainingBudget)}*`,
      `- Total Saldo Dompet: ${formatRupiah(s.totalWalletBalance)}`,
      ``,
      `*2. Saldo Sumber Dana*`,
      ...wallets.map(
        (w) =>
          `- ${w.name}: ${formatRupiah(w.currentBalance)} (Masuk: ${formatRupiah(
            w.totalIncome,
          )} | Keluar: ${formatRupiah(w.totalExpense)})`,
      ),
      ``,
      `*3. Rincian Pos Anggaran*`,
      ...dashboard.categoryProgress.map(
        (c) =>
          `- ${c.name}: Terbayar ${formatRupiah(c.paidAmount)} / Alokasi ${formatRupiah(
            c.allocatedAmount,
          )}`,
      ),
    ];

    if (pendingInstallments.length > 0) {
      lines.push(``);
      lines.push(`*4. Tagihan / Cicilan Terdekat*`);
      for (const inst of pendingInstallments.slice(0, 5)) {
        const dueLabel = inst.dueDate ? ` (JT: ${inst.dueDate})` : '';
        lines.push(
          `- ${inst.vendorName} - ${inst.title}: ${formatRupiah(inst.plannedAmount)}${dueLabel}`,
        );
      }
    }

    res.json({
      success: true,
      data: {
        generatedAt: new Date().toISOString(),
        wedding: dashboard.wedding,
        countdownDays: dashboard.countdownDays,
        members: dashboard.members,
        overview: dashboard.budgetSummary,
        categories: dashboard.categoryProgress,
        fundSources: wallets,
        upcomingInstallments: pendingInstallments.slice(0, 10),
        whatsappText: lines.join('\n'),
      },
    });
  } catch (err) {
    next(err);
  }
});
