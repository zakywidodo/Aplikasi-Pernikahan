import { and, desc, eq, gte, ilike, lte, or, sql } from 'drizzle-orm';
import { db } from '../../db';
import {
  budgetCategories,
  fundSources,
  transactions,
  users,
  vendorInstallments,
  vendors,
  weddingMembers,
} from '../../db/schema';
import { badRequest, notFound } from '../../utils/errors';

function computeBalanceDelta(
  type: 'expense' | 'income',
  amount: number,
  paymentStatus: 'paid' | 'pending',
): number {
  if (paymentStatus !== 'paid') return 0;
  return type === 'income' ? amount : -amount;
}

export interface TransactionFilters {
  q?: string;
  fundSourceId?: string;
  categoryId?: string;
  vendorId?: string;
  type?: 'expense' | 'income';
  paymentStatus?: 'paid' | 'pending';
  startDate?: string;
  endDate?: string;
  page: number;
  limit: number;
}

export async function listTransactions(weddingId: string, filters: TransactionFilters) {
  const conditions = [eq(transactions.weddingId, weddingId)];

  if (filters.fundSourceId) conditions.push(eq(transactions.fundSourceId, filters.fundSourceId));
  if (filters.categoryId) conditions.push(eq(transactions.categoryId, filters.categoryId));
  if (filters.vendorId) conditions.push(eq(transactions.vendorId, filters.vendorId));
  if (filters.type) conditions.push(eq(transactions.type, filters.type));
  if (filters.paymentStatus) conditions.push(eq(transactions.paymentStatus, filters.paymentStatus));
  if (filters.startDate) {
    conditions.push(gte(transactions.transactionDate, new Date(`${filters.startDate}T00:00:00.000Z`)));
  }
  if (filters.endDate) {
    conditions.push(lte(transactions.transactionDate, new Date(`${filters.endDate}T23:59:59.999Z`)));
  }
  if (filters.q) {
    const pattern = `%${filters.q}%`;
    const searchExpr = or(ilike(transactions.title, pattern), ilike(transactions.notes, pattern));
    if (searchExpr) conditions.push(searchExpr);
  }

  const whereClause = and(...conditions);
  const offset = (filters.page - 1) * filters.limit;

  const [rows, countAndSumRows, membersRows] = await Promise.all([
    db
      .select({
        id: transactions.id,
        weddingId: transactions.weddingId,
        categoryId: transactions.categoryId,
        categoryName: budgetCategories.name,
        vendorId: transactions.vendorId,
        vendorName: vendors.name,
        installmentId: transactions.installmentId,
        fundSourceId: transactions.fundSourceId,
        fundSourceName: fundSources.name,
        type: transactions.type,
        amount: transactions.amount,
        title: transactions.title,
        notes: transactions.notes,
        paymentStatus: transactions.paymentStatus,
        transactionDate: transactions.transactionDate,
        receiptUrl: transactions.receiptUrl,
        clientOfflineId: transactions.clientOfflineId,
        createdBy: transactions.createdBy,
        creatorName: users.name,
        createdAt: transactions.createdAt,
        updatedAt: transactions.updatedAt,
      })
      .from(transactions)
      .innerJoin(fundSources, eq(transactions.fundSourceId, fundSources.id))
      .innerJoin(users, eq(transactions.createdBy, users.id))
      .leftJoin(budgetCategories, eq(transactions.categoryId, budgetCategories.id))
      .leftJoin(vendors, eq(transactions.vendorId, vendors.id))
      .where(whereClause)
      .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt))
      .limit(filters.limit)
      .offset(offset),
    db
      .select({
        totalCount: sql<number>`COUNT(*)::int`,
        totalExpense: sql<number>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'expense' THEN ${transactions.amount} ELSE 0 END), 0)::bigint`,
        totalIncome: sql<number>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'income' THEN ${transactions.amount} ELSE 0 END), 0)::bigint`,
      })
      .from(transactions)
      .where(whereClause),
    db
      .select({
        userId: weddingMembers.userId,
        label: weddingMembers.label,
      })
      .from(weddingMembers)
      .where(eq(weddingMembers.weddingId, weddingId)),
  ]);

  const memberLabelMap = new Map(membersRows.map((m) => [m.userId, m.label]));
  const total = countAndSumRows[0]?.totalCount ?? 0;

  return {
    items: rows.map((row) => ({
      ...row,
      amount: Number(row.amount),
      creatorLabel: memberLabelMap.get(row.createdBy) ?? 'Pasangan',
    })),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.limit)),
    },
    summary: {
      totalExpense: Number(countAndSumRows[0]?.totalExpense ?? 0),
      totalIncome: Number(countAndSumRows[0]?.totalIncome ?? 0),
    },
  };
}

export interface CreateTransactionInput {
  type: 'expense' | 'income';
  amount: number;
  title: string;
  fundSourceId: string;
  categoryId?: string | null;
  vendorId?: string | null;
  paymentStatus: 'paid' | 'pending';
  transactionDate?: string;
  notes?: string | null;
  receiptUrl?: string | null;
  clientOfflineId?: string | null;
}

export async function createTransaction(
  weddingId: string,
  userId: string,
  input: CreateTransactionInput,
) {
  return db.transaction(async (tx) => {
    if (input.clientOfflineId) {
      const [existingOffline] = await tx
        .select()
        .from(transactions)
        .where(
          and(
            eq(transactions.weddingId, weddingId),
            eq(transactions.clientOfflineId, input.clientOfflineId),
          ),
        )
        .limit(1);

      if (existingOffline) {
        return { transaction: existingOffline, deduplicated: true };
      }
    }

    const lockedWallet = await tx
      .select()
      .from(fundSources)
      .where(and(eq(fundSources.id, input.fundSourceId), eq(fundSources.weddingId, weddingId)))
      .for('update');

    const wallet = lockedWallet[0];
    if (!wallet) {
      throw badRequest(
        'Sumber dana tidak ditemukan di ruang pernikahan ini',
        undefined,
        'FUND_SOURCE_NOT_FOUND',
      );
    }

    if (input.categoryId) {
      const [cat] = await tx
        .select({ id: budgetCategories.id })
        .from(budgetCategories)
        .where(
          and(eq(budgetCategories.id, input.categoryId), eq(budgetCategories.weddingId, weddingId)),
        )
        .limit(1);
      if (!cat) {
        throw badRequest('Kategori anggaran tidak ditemukan', undefined, 'CATEGORY_NOT_FOUND');
      }
    }

    if (input.vendorId) {
      const [vendor] = await tx
        .select({ id: vendors.id })
        .from(vendors)
        .where(and(eq(vendors.id, input.vendorId), eq(vendors.weddingId, weddingId)))
        .limit(1);
      if (!vendor) {
        throw badRequest('Vendor tidak ditemukan', undefined, 'VENDOR_NOT_FOUND');
      }
    }

    const txDate = input.transactionDate ? new Date(input.transactionDate) : new Date();
    if (Number.isNaN(txDate.getTime())) {
      throw badRequest('Format tanggal transaksi tidak valid', undefined, 'INVALID_DATE');
    }

    const [created] = await tx
      .insert(transactions)
      .values({
        weddingId,
        categoryId: input.categoryId ?? null,
        vendorId: input.vendorId ?? null,
        fundSourceId: wallet.id,
        type: input.type,
        amount: input.amount,
        title: input.title.trim(),
        notes: input.notes?.trim() || null,
        paymentStatus: input.paymentStatus,
        transactionDate: txDate,
        receiptUrl: input.receiptUrl ?? null,
        clientOfflineId: input.clientOfflineId ?? null,
        createdBy: userId,
      })
      .returning();

    const delta = computeBalanceDelta(input.type, input.amount, input.paymentStatus);
    if (delta !== 0) {
      await tx
        .update(fundSources)
        .set({
          currentBalance: Number(wallet.currentBalance) + delta,
          updatedAt: new Date(),
        })
        .where(eq(fundSources.id, wallet.id));
    }

    return { transaction: created, deduplicated: false };
  });
}

export async function syncOfflineTransactions(
  weddingId: string,
  userId: string,
  items: CreateTransactionInput[],
) {
  const results: Array<{
    clientOfflineId: string | null;
    status: 'synced' | 'duplicate' | 'failed';
    transactionId?: string;
    error?: string;
  }> = [];

  let syncedCount = 0;
  let duplicateCount = 0;
  let failedCount = 0;

  for (const item of items) {
    try {
      const res = await createTransaction(weddingId, userId, item);
      if (res.deduplicated) {
        duplicateCount += 1;
        results.push({
          clientOfflineId: item.clientOfflineId ?? null,
          status: 'duplicate',
          transactionId: res.transaction.id,
        });
      } else {
        syncedCount += 1;
        results.push({
          clientOfflineId: item.clientOfflineId ?? null,
          status: 'synced',
          transactionId: res.transaction.id,
        });
      }
    } catch (err) {
      failedCount += 1;
      results.push({
        clientOfflineId: item.clientOfflineId ?? null,
        status: 'failed',
        error: err instanceof Error ? err.message : 'Gagal menyinkronkan item',
      });
    }
  }

  return {
    syncedCount,
    duplicateCount,
    failedCount,
    results,
  };
}

export async function updateTransaction(
  weddingId: string,
  transactionId: string,
  input: {
    type?: 'expense' | 'income';
    amount?: number;
    title?: string;
    fundSourceId?: string;
    categoryId?: string | null;
    vendorId?: string | null;
    paymentStatus?: 'paid' | 'pending';
    transactionDate?: string;
    notes?: string | null;
    receiptUrl?: string | null;
  },
) {
  return db.transaction(async (tx) => {
    const lockedTx = await tx
      .select()
      .from(transactions)
      .where(and(eq(transactions.id, transactionId), eq(transactions.weddingId, weddingId)))
      .for('update');

    const existing = lockedTx[0];
    if (!existing) {
      throw notFound('Transaksi tidak ditemukan', 'TRANSACTION_NOT_FOUND');
    }

    const nextType = input.type ?? existing.type;
    const nextAmount = input.amount ?? Number(existing.amount);
    const nextFundSourceId = input.fundSourceId ?? existing.fundSourceId;
    const nextPaymentStatus = input.paymentStatus ?? existing.paymentStatus;

    if (input.categoryId) {
      const [cat] = await tx
        .select({ id: budgetCategories.id })
        .from(budgetCategories)
        .where(
          and(eq(budgetCategories.id, input.categoryId), eq(budgetCategories.weddingId, weddingId)),
        )
        .limit(1);
      if (!cat) throw badRequest('Kategori anggaran tidak ditemukan', undefined, 'CATEGORY_NOT_FOUND');
    }

    if (input.vendorId) {
      const [vendor] = await tx
        .select({ id: vendors.id })
        .from(vendors)
        .where(and(eq(vendors.id, input.vendorId), eq(vendors.weddingId, weddingId)))
        .limit(1);
      if (!vendor) throw badRequest('Vendor tidak ditemukan', undefined, 'VENDOR_NOT_FOUND');
    }

    const [oldWallet] = await tx
      .select()
      .from(fundSources)
      .where(eq(fundSources.id, existing.fundSourceId))
      .for('update');

    const oldDelta = computeBalanceDelta(
      existing.type,
      Number(existing.amount),
      existing.paymentStatus,
    );
    if (oldWallet && oldDelta !== 0) {
      await tx
        .update(fundSources)
        .set({
          currentBalance: Number(oldWallet.currentBalance) - oldDelta,
          updatedAt: new Date(),
        })
        .where(eq(fundSources.id, oldWallet.id));
    }

    const [newWallet] = await tx
      .select()
      .from(fundSources)
      .where(and(eq(fundSources.id, nextFundSourceId), eq(fundSources.weddingId, weddingId)))
      .for('update');

    if (!newWallet) {
      throw badRequest('Sumber dana baru tidak ditemukan', undefined, 'FUND_SOURCE_NOT_FOUND');
    }

    const newDelta = computeBalanceDelta(nextType, nextAmount, nextPaymentStatus);
    if (newDelta !== 0) {
      await tx
        .update(fundSources)
        .set({
          currentBalance: Number(newWallet.currentBalance) + newDelta,
          updatedAt: new Date(),
        })
        .where(eq(fundSources.id, newWallet.id));
    }

    let nextTxDate = existing.transactionDate;
    if (input.transactionDate !== undefined) {
      const parsed = new Date(input.transactionDate);
      if (Number.isNaN(parsed.getTime())) {
        throw badRequest('Format tanggal transaksi tidak valid', undefined, 'INVALID_DATE');
      }
      nextTxDate = parsed;
    }

    const [updated] = await tx
      .update(transactions)
      .set({
        type: nextType,
        amount: nextAmount,
        title: input.title !== undefined ? input.title.trim() : existing.title,
        fundSourceId: nextFundSourceId,
        categoryId: input.categoryId !== undefined ? input.categoryId : existing.categoryId,
        vendorId: input.vendorId !== undefined ? input.vendorId : existing.vendorId,
        paymentStatus: nextPaymentStatus,
        transactionDate: nextTxDate,
        notes: input.notes !== undefined ? input.notes?.trim() || null : existing.notes,
        receiptUrl: input.receiptUrl !== undefined ? input.receiptUrl : existing.receiptUrl,
        updatedAt: new Date(),
      })
      .where(eq(transactions.id, existing.id))
      .returning();

    if (existing.installmentId && nextPaymentStatus === 'paid') {
      await tx
        .update(vendorInstallments)
        .set({
          actualAmount: nextAmount,
          fundSourceId: nextFundSourceId,
          receiptUrl: updated.receiptUrl,
          paidAt: nextTxDate,
          updatedAt: new Date(),
        })
        .where(eq(vendorInstallments.id, existing.installmentId));
    }

    return updated;
  });
}

export async function deleteTransaction(weddingId: string, transactionId: string) {
  await db.transaction(async (tx) => {
    const lockedTx = await tx
      .select()
      .from(transactions)
      .where(and(eq(transactions.id, transactionId), eq(transactions.weddingId, weddingId)))
      .for('update');

    const existing = lockedTx[0];
    if (!existing) {
      throw notFound('Transaksi tidak ditemukan', 'TRANSACTION_NOT_FOUND');
    }

    const delta = computeBalanceDelta(
      existing.type,
      Number(existing.amount),
      existing.paymentStatus,
    );
    if (delta !== 0) {
      const [wallet] = await tx
        .select()
        .from(fundSources)
        .where(eq(fundSources.id, existing.fundSourceId))
        .for('update');

      if (wallet) {
        await tx
          .update(fundSources)
          .set({
            currentBalance: Number(wallet.currentBalance) - delta,
            updatedAt: new Date(),
          })
          .where(eq(fundSources.id, wallet.id));
      }
    }

    if (existing.installmentId) {
      const [revertedInst] = await tx
        .update(vendorInstallments)
        .set({
          status: 'pending',
          actualAmount: null,
          paidAt: null,
          fundSourceId: null,
          updatedAt: new Date(),
        })
        .where(eq(vendorInstallments.id, existing.installmentId))
        .returning();

      if (revertedInst && existing.vendorId) {
        await tx
          .update(vendors)
          .set({ status: 'booked', updatedAt: new Date() })
          .where(and(eq(vendors.id, existing.vendorId), eq(vendors.status, 'paid_off')));
      }
    }

    await tx
      .delete(transactions)
      .where(and(eq(transactions.id, existing.id), eq(transactions.weddingId, weddingId)));
  });
}
