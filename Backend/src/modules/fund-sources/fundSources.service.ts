import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from '../../db';
import { fundSources, transactions } from '../../db/schema';
import { conflict, notFound } from '../../utils/errors';

export async function listFundSources(weddingId: string) {
  const [wallets, txStats] = await Promise.all([
    db
      .select()
      .from(fundSources)
      .where(eq(fundSources.weddingId, weddingId))
      .orderBy(asc(fundSources.createdAt)),
    db
      .select({
        fundSourceId: transactions.fundSourceId,
        type: transactions.type,
        paymentStatus: transactions.paymentStatus,
        total: sql<number>`COALESCE(SUM(${transactions.amount}), 0)::bigint`,
        txCount: sql<number>`COUNT(*)::int`,
      })
      .from(transactions)
      .where(eq(transactions.weddingId, weddingId))
      .groupBy(transactions.fundSourceId, transactions.type, transactions.paymentStatus),
  ]);

  const statsMap = new Map<
    string,
    { totalIncome: number; totalExpense: number; pendingExpense: number; transactionCount: number }
  >();

  for (const row of txStats) {
    const stat = statsMap.get(row.fundSourceId) ?? {
      totalIncome: 0,
      totalExpense: 0,
      pendingExpense: 0,
      transactionCount: 0,
    };
    const amount = Number(row.total) || 0;
    stat.transactionCount += row.txCount;

    if (row.type === 'income' && row.paymentStatus === 'paid') {
      stat.totalIncome += amount;
    } else if (row.type === 'expense') {
      if (row.paymentStatus === 'paid') stat.totalExpense += amount;
      else stat.pendingExpense += amount;
    }
    statsMap.set(row.fundSourceId, stat);
  }

  return wallets.map((w) => {
    const stat = statsMap.get(w.id) ?? {
      totalIncome: 0,
      totalExpense: 0,
      pendingExpense: 0,
      transactionCount: 0,
    };
    return {
      ...w,
      initialBalance: Number(w.initialBalance),
      currentBalance: Number(w.currentBalance),
      totalIncome: Number(w.initialBalance) + stat.totalIncome,
      totalTopUp: stat.totalIncome,
      totalExpense: stat.totalExpense,
      pendingExpense: stat.pendingExpense,
      transactionCount: stat.transactionCount,
    };
  });
}

export async function createFundSource(
  weddingId: string,
  input: {
    name: string;
    type: 'joint' | 'groom' | 'bride' | 'family' | 'other';
    initialBalance: number;
    notes?: string | null;
  },
) {
  const [created] = await db
    .insert(fundSources)
    .values({
      weddingId,
      name: input.name.trim(),
      type: input.type,
      initialBalance: input.initialBalance,
      currentBalance: input.initialBalance,
      notes: input.notes?.trim() || null,
    })
    .returning();

  return created;
}

export async function updateFundSource(
  weddingId: string,
  fundSourceId: string,
  input: {
    name?: string;
    type?: 'joint' | 'groom' | 'bride' | 'family' | 'other';
    initialBalance?: number;
    notes?: string | null;
  },
) {
  return db.transaction(async (tx) => {
    const locked = await tx
      .select()
      .from(fundSources)
      .where(and(eq(fundSources.id, fundSourceId), eq(fundSources.weddingId, weddingId)))
      .for('update');

    const existing = locked[0];
    if (!existing) {
      throw notFound('Sumber dana tidak ditemukan', 'FUND_SOURCE_NOT_FOUND');
    }

    const updates: Partial<typeof fundSources.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.name !== undefined) updates.name = input.name.trim();
    if (input.type !== undefined) updates.type = input.type;
    if (input.notes !== undefined) updates.notes = input.notes?.trim() || null;

    if (input.initialBalance !== undefined) {
      const delta = input.initialBalance - Number(existing.initialBalance);
      updates.initialBalance = input.initialBalance;
      updates.currentBalance = Number(existing.currentBalance) + delta;
    }

    const [updated] = await tx
      .update(fundSources)
      .set(updates)
      .where(eq(fundSources.id, fundSourceId))
      .returning();

    return updated;
  });
}

export async function deleteFundSource(weddingId: string, fundSourceId: string) {
  const [existing] = await db
    .select()
    .from(fundSources)
    .where(and(eq(fundSources.id, fundSourceId), eq(fundSources.weddingId, weddingId)))
    .limit(1);

  if (!existing) {
    throw notFound('Sumber dana tidak ditemukan', 'FUND_SOURCE_NOT_FOUND');
  }

  const [txCountRow] = await db
    .select({ count: sql<number>`COUNT(*)::int` })
    .from(transactions)
    .where(and(eq(transactions.fundSourceId, fundSourceId), eq(transactions.weddingId, weddingId)));

  if ((txCountRow?.count ?? 0) > 0) {
    throw conflict(
      'Sumber dana masih memiliki riwayat transaksi sehingga tidak dapat dihapus',
      'FUND_SOURCE_HAS_TRANSACTIONS',
    );
  }

  await db
    .delete(fundSources)
    .where(and(eq(fundSources.id, fundSourceId), eq(fundSources.weddingId, weddingId)));
}
