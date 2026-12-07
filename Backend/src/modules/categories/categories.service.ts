import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from '../../db';
import { budgetCategories, transactions, vendorInstallments, vendors } from '../../db/schema';
import { conflict, notFound } from '../../utils/errors';

export async function listCategories(weddingId: string) {
  const [categoriesRows, vendorsRows, pendingInstRows, paidTxRows] = await Promise.all([
    db
      .select()
      .from(budgetCategories)
      .where(eq(budgetCategories.weddingId, weddingId))
      .orderBy(asc(budgetCategories.sortOrder), asc(budgetCategories.createdAt)),
    db.select().from(vendors).where(eq(vendors.weddingId, weddingId)),
    db
      .select({
        categoryId: vendors.categoryId,
        totalPending: sql<number>`COALESCE(SUM(${vendorInstallments.plannedAmount}), 0)::bigint`,
      })
      .from(vendorInstallments)
      .innerJoin(vendors, eq(vendorInstallments.vendorId, vendors.id))
      .where(and(eq(vendorInstallments.weddingId, weddingId), eq(vendorInstallments.status, 'pending')))
      .groupBy(vendors.categoryId),
    db
      .select({
        categoryId: transactions.categoryId,
        totalPaid: sql<number>`COALESCE(SUM(${transactions.amount}), 0)::bigint`,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.weddingId, weddingId),
          eq(transactions.type, 'expense'),
          eq(transactions.paymentStatus, 'paid'),
        ),
      )
      .groupBy(transactions.categoryId),
  ]);

  const paidMap = new Map<string, number>();
  for (const row of paidTxRows) {
    if (row.categoryId) paidMap.set(row.categoryId, Number(row.totalPaid) || 0);
  }

  const pendingMap = new Map<string, number>();
  for (const row of pendingInstRows) {
    pendingMap.set(row.categoryId, Number(row.totalPending) || 0);
  }

  const vendorStatsMap = new Map<string, { count: number; totalContract: number }>();
  for (const v of vendorsRows) {
    if (v.status === 'cancelled') continue;
    const prev = vendorStatsMap.get(v.categoryId) ?? { count: 0, totalContract: 0 };
    vendorStatsMap.set(v.categoryId, {
      count: prev.count + 1,
      totalContract: prev.totalContract + Number(v.contractAmount),
    });
  }

  return categoriesRows.map((cat) => {
    const allocatedAmount = Number(cat.allocatedAmount);
    const paidAmount = paidMap.get(cat.id) ?? 0;
    const pendingInstallments = pendingMap.get(cat.id) ?? 0;
    const vStat = vendorStatsMap.get(cat.id) ?? { count: 0, totalContract: 0 };
    return {
      ...cat,
      allocatedAmount,
      paidAmount,
      pendingInstallments,
      vendorCount: vStat.count,
      vendorContracts: vStat.totalContract,
      remainingAllocation: allocatedAmount - paidAmount - pendingInstallments,
    };
  });
}

export async function createCategory(
  weddingId: string,
  input: {
    name: string;
    allocatedAmount: number;
    sortOrder?: number;
    icon: string;
    color?: string | null;
  },
) {
  let sortOrder = input.sortOrder;
  if (sortOrder === undefined) {
    const [maxRow] = await db
      .select({ maxOrder: sql<number>`COALESCE(MAX(${budgetCategories.sortOrder}), 0)` })
      .from(budgetCategories)
      .where(eq(budgetCategories.weddingId, weddingId));
    sortOrder = Number(maxRow?.maxOrder ?? 0) + 1;
  }

  const [created] = await db
    .insert(budgetCategories)
    .values({
      weddingId,
      name: input.name.trim(),
      allocatedAmount: input.allocatedAmount,
      sortOrder,
      icon: input.icon,
      color: input.color ?? null,
      isDefault: false,
    })
    .returning();

  return created;
}

export async function updateCategory(
  weddingId: string,
  categoryId: string,
  input: {
    name?: string;
    allocatedAmount?: number;
    sortOrder?: number;
    icon?: string;
    color?: string | null;
  },
) {
  const updates: Partial<typeof budgetCategories.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.allocatedAmount !== undefined) updates.allocatedAmount = input.allocatedAmount;
  if (input.sortOrder !== undefined) updates.sortOrder = input.sortOrder;
  if (input.icon !== undefined) updates.icon = input.icon;
  if (input.color !== undefined) updates.color = input.color;

  const [updated] = await db
    .update(budgetCategories)
    .set(updates)
    .where(and(eq(budgetCategories.id, categoryId), eq(budgetCategories.weddingId, weddingId)))
    .returning();

  if (!updated) {
    throw notFound('Kategori anggaran tidak ditemukan', 'CATEGORY_NOT_FOUND');
  }

  return updated;
}

export async function deleteCategory(weddingId: string, categoryId: string, force = false) {
  const [existing] = await db
    .select()
    .from(budgetCategories)
    .where(and(eq(budgetCategories.id, categoryId), eq(budgetCategories.weddingId, weddingId)))
    .limit(1);

  if (!existing) {
    throw notFound('Kategori anggaran tidak ditemukan', 'CATEGORY_NOT_FOUND');
  }

  if (!force) {
    const [vendorCountRow] = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(vendors)
      .where(and(eq(vendors.categoryId, categoryId), eq(vendors.weddingId, weddingId)));

    if ((vendorCountRow?.count ?? 0) > 0) {
      throw conflict(
        'Kategori masih memiliki vendor terdaftar. Pindahkan vendor atau gunakan ?force=true untuk menghapus.',
        'CATEGORY_HAS_VENDORS',
      );
    }
  }

  await db
    .delete(budgetCategories)
    .where(and(eq(budgetCategories.id, categoryId), eq(budgetCategories.weddingId, weddingId)));
}
