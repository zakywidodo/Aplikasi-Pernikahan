import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from '../../db';
import {
  budgetCategories,
  fundSources,
  transactions,
  vendorInstallments,
  vendors,
} from '../../db/schema';
import { badRequest, conflict, notFound } from '../../utils/errors';
import { diffDaysFromToday, getTodayDateString } from '../../utils/templates';

export async function listInstallments(
  weddingId: string,
  filters: { vendorId?: string; status?: 'pending' | 'overdue' | 'paid' },
) {
  const conditions = [eq(vendorInstallments.weddingId, weddingId)];
  if (filters.vendorId) conditions.push(eq(vendorInstallments.vendorId, filters.vendorId));
  if (filters.status === 'paid') conditions.push(eq(vendorInstallments.status, 'paid'));
  if (filters.status === 'pending' || filters.status === 'overdue') {
    conditions.push(eq(vendorInstallments.status, 'pending'));
  }

  const rows = await db
    .select({
      id: vendorInstallments.id,
      weddingId: vendorInstallments.weddingId,
      vendorId: vendorInstallments.vendorId,
      vendorName: vendors.name,
      categoryId: vendors.categoryId,
      categoryName: budgetCategories.name,
      title: vendorInstallments.title,
      installmentOrder: vendorInstallments.installmentOrder,
      plannedAmount: vendorInstallments.plannedAmount,
      actualAmount: vendorInstallments.actualAmount,
      dueDate: vendorInstallments.dueDate,
      paidAt: vendorInstallments.paidAt,
      status: vendorInstallments.status,
      fundSourceId: vendorInstallments.fundSourceId,
      fundSourceName: fundSources.name,
      receiptUrl: vendorInstallments.receiptUrl,
      notes: vendorInstallments.notes,
      createdAt: vendorInstallments.createdAt,
    })
    .from(vendorInstallments)
    .innerJoin(vendors, eq(vendorInstallments.vendorId, vendors.id))
    .innerJoin(budgetCategories, eq(vendors.categoryId, budgetCategories.id))
    .leftJoin(fundSources, eq(vendorInstallments.fundSourceId, fundSources.id))
    .where(and(...conditions))
    .orderBy(asc(vendorInstallments.dueDate), asc(vendorInstallments.installmentOrder));

  const todayStr = getTodayDateString();

  const mapped = rows.map((row) => {
    const isOverdue = Boolean(row.status === 'pending' && row.dueDate && row.dueDate < todayStr);
    const effectiveStatus =
      row.status === 'paid' ? ('paid' as const) : isOverdue ? ('overdue' as const) : ('pending' as const);
    return {
      ...row,
      plannedAmount: Number(row.plannedAmount),
      actualAmount: row.actualAmount !== null ? Number(row.actualAmount) : null,
      effectiveStatus,
      isOverdue,
      daysUntilDue: row.status === 'pending' ? diffDaysFromToday(row.dueDate) : null,
    };
  });

  if (filters.status === 'overdue') {
    return mapped.filter((m) => m.effectiveStatus === 'overdue');
  }
  if (filters.status === 'pending') {
    return mapped.filter((m) => m.status === 'pending');
  }

  return mapped;
}

export async function createInstallment(
  weddingId: string,
  input: {
    vendorId: string;
    title: string;
    installmentOrder?: number;
    plannedAmount: number;
    dueDate?: string | null;
    notes?: string | null;
  },
) {
  const [vendor] = await db
    .select({ id: vendors.id })
    .from(vendors)
    .where(and(eq(vendors.id, input.vendorId), eq(vendors.weddingId, weddingId)))
    .limit(1);

  if (!vendor) {
    throw badRequest('Vendor tidak ditemukan di ruang pernikahan ini', undefined, 'VENDOR_NOT_FOUND');
  }

  let order = input.installmentOrder;
  if (order === undefined) {
    const [maxRow] = await db
      .select({ maxOrder: sql<number>`COALESCE(MAX(${vendorInstallments.installmentOrder}), 0)` })
      .from(vendorInstallments)
      .where(eq(vendorInstallments.vendorId, input.vendorId));
    order = Number(maxRow?.maxOrder ?? 0) + 1;
  }

  const [created] = await db
    .insert(vendorInstallments)
    .values({
      weddingId,
      vendorId: input.vendorId,
      title: input.title.trim(),
      installmentOrder: order,
      plannedAmount: input.plannedAmount,
      dueDate: input.dueDate ?? null,
      notes: input.notes?.trim() || null,
      status: 'pending',
    })
    .returning();

  return created;
}

export async function updateInstallment(
  weddingId: string,
  installmentId: string,
  input: {
    title?: string;
    installmentOrder?: number;
    plannedAmount?: number;
    dueDate?: string | null;
    receiptUrl?: string | null;
    notes?: string | null;
  },
) {
  const [existing] = await db
    .select()
    .from(vendorInstallments)
    .where(and(eq(vendorInstallments.id, installmentId), eq(vendorInstallments.weddingId, weddingId)))
    .limit(1);

  if (!existing) {
    throw notFound('Termin cicilan tidak ditemukan', 'INSTALLMENT_NOT_FOUND');
  }

  if (existing.status === 'paid' && input.plannedAmount !== undefined) {
    throw conflict(
      'Termin sudah berstatus lunas. Edit nominal melalui transaksi terkait jika perlu perubahan.',
      'INSTALLMENT_ALREADY_PAID',
    );
  }

  const updates: Partial<typeof vendorInstallments.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (input.title !== undefined) updates.title = input.title.trim();
  if (input.installmentOrder !== undefined) updates.installmentOrder = input.installmentOrder;
  if (input.plannedAmount !== undefined) updates.plannedAmount = input.plannedAmount;
  if (input.dueDate !== undefined) updates.dueDate = input.dueDate;
  if (input.receiptUrl !== undefined) updates.receiptUrl = input.receiptUrl;
  if (input.notes !== undefined) updates.notes = input.notes?.trim() || null;

  const [updated] = await db
    .update(vendorInstallments)
    .set(updates)
    .where(eq(vendorInstallments.id, installmentId))
    .returning();

  return updated;
}

export async function deleteInstallment(weddingId: string, installmentId: string) {
  const [existing] = await db
    .select()
    .from(vendorInstallments)
    .where(and(eq(vendorInstallments.id, installmentId), eq(vendorInstallments.weddingId, weddingId)))
    .limit(1);

  if (!existing) {
    throw notFound('Termin cicilan tidak ditemukan', 'INSTALLMENT_NOT_FOUND');
  }

  if (existing.status === 'paid') {
    throw conflict(
      'Termin sudah lunas tidak dapat dihapus langsung. Hapus transaksi pembayaran terkait untuk membatalkan pelunasan.',
      'INSTALLMENT_ALREADY_PAID',
    );
  }

  await db
    .delete(vendorInstallments)
    .where(and(eq(vendorInstallments.id, installmentId), eq(vendorInstallments.weddingId, weddingId)));
}

export async function payInstallment(
  weddingId: string,
  userId: string,
  installmentId: string,
  input: {
    fundSourceId: string;
    actualAmount?: number;
    paidAt?: string;
    receiptUrl?: string | null;
    notes?: string | null;
  },
) {
  return db.transaction(async (tx) => {
    const lockedInstRows = await tx
      .select()
      .from(vendorInstallments)
      .where(and(eq(vendorInstallments.id, installmentId), eq(vendorInstallments.weddingId, weddingId)))
      .for('update');

    const installment = lockedInstRows[0];
    if (!installment) {
      throw notFound('Termin cicilan tidak ditemukan', 'INSTALLMENT_NOT_FOUND');
    }

    if (installment.status === 'paid') {
      throw conflict('Termin cicilan ini sudah ditandai lunas', 'INSTALLMENT_ALREADY_PAID');
    }

    const lockedWalletRows = await tx
      .select()
      .from(fundSources)
      .where(and(eq(fundSources.id, input.fundSourceId), eq(fundSources.weddingId, weddingId)))
      .for('update');

    const wallet = lockedWalletRows[0];
    if (!wallet) {
      throw badRequest('Sumber dana tidak ditemukan di ruang pernikahan ini', undefined, 'FUND_SOURCE_NOT_FOUND');
    }

    const [vendor] = await tx
      .select()
      .from(vendors)
      .where(eq(vendors.id, installment.vendorId))
      .limit(1);

    if (!vendor) {
      throw notFound('Vendor terkait tidak ditemukan', 'VENDOR_NOT_FOUND');
    }

    const actualAmount = input.actualAmount ?? Number(installment.plannedAmount);
    const paidAtDate = input.paidAt ? new Date(input.paidAt) : new Date();
    if (Number.isNaN(paidAtDate.getTime())) {
      throw badRequest('Format tanggal pembayaran tidak valid', undefined, 'INVALID_DATE');
    }

    const receiptUrl = input.receiptUrl ?? installment.receiptUrl ?? null;
    const notes = input.notes?.trim() || installment.notes || null;

    const [updatedInstallment] = await tx
      .update(vendorInstallments)
      .set({
        status: 'paid',
        actualAmount,
        paidAt: paidAtDate,
        fundSourceId: wallet.id,
        receiptUrl,
        notes,
        updatedAt: new Date(),
      })
      .where(eq(vendorInstallments.id, installmentId))
      .returning();

    const [createdTransaction] = await tx
      .insert(transactions)
      .values({
        weddingId,
        categoryId: vendor.categoryId,
        vendorId: vendor.id,
        installmentId: installment.id,
        fundSourceId: wallet.id,
        type: 'expense',
        amount: actualAmount,
        title: `${vendor.name} - ${installment.title}`,
        notes,
        paymentStatus: 'paid',
        transactionDate: paidAtDate,
        receiptUrl,
        createdBy: userId,
      })
      .returning();

    const [updatedWallet] = await tx
      .update(fundSources)
      .set({
        currentBalance: Number(wallet.currentBalance) - actualAmount,
        updatedAt: new Date(),
      })
      .where(eq(fundSources.id, wallet.id))
      .returning();

    const [remainingPending] = await tx
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(vendorInstallments)
      .where(
        and(
          eq(vendorInstallments.vendorId, vendor.id),
          eq(vendorInstallments.status, 'pending'),
        ),
      );

    if ((remainingPending?.count ?? 0) === 0 && vendor.status !== 'cancelled') {
      await tx
        .update(vendors)
        .set({ status: 'paid_off', updatedAt: new Date() })
        .where(eq(vendors.id, vendor.id));
    }

    return {
      installment: updatedInstallment,
      transaction: createdTransaction,
      fundSource: updatedWallet,
    };
  });
}

export async function attachInstallmentReceipt(
  weddingId: string,
  installmentId: string,
  receiptUrl: string,
) {
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(vendorInstallments)
      .set({ receiptUrl, updatedAt: new Date() })
      .where(and(eq(vendorInstallments.id, installmentId), eq(vendorInstallments.weddingId, weddingId)))
      .returning();

    if (!updated) {
      throw notFound('Termin cicilan tidak ditemukan', 'INSTALLMENT_NOT_FOUND');
    }

    await tx
      .update(transactions)
      .set({ receiptUrl, updatedAt: new Date() })
      .where(
        and(
          eq(transactions.installmentId, installmentId),
          eq(transactions.weddingId, weddingId),
        ),
      );

    return updated;
  });
}
