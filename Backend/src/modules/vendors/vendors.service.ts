import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '../../db';
import {
  budgetCategories,
  fundSources,
  transactions,
  users,
  vendorInstallments,
  vendors,
} from '../../db/schema';
import { badRequest, conflict, notFound } from '../../utils/errors';
import { diffDaysFromToday, getTodayDateString } from '../../utils/templates';

export async function listVendors(
  weddingId: string,
  filters: { categoryId?: string; status?: 'negotiating' | 'booked' | 'paid_off' | 'cancelled' },
) {
  const conditions = [eq(vendors.weddingId, weddingId)];
  if (filters.categoryId) conditions.push(eq(vendors.categoryId, filters.categoryId));
  if (filters.status) conditions.push(eq(vendors.status, filters.status));

  const [vendorRows, installmentRows] = await Promise.all([
    db
      .select({
        id: vendors.id,
        weddingId: vendors.weddingId,
        categoryId: vendors.categoryId,
        categoryName: budgetCategories.name,
        name: vendors.name,
        contactName: vendors.contactName,
        contactPhone: vendors.contactPhone,
        contractAmount: vendors.contractAmount,
        status: vendors.status,
        notes: vendors.notes,
        createdAt: vendors.createdAt,
        updatedAt: vendors.updatedAt,
      })
      .from(vendors)
      .innerJoin(budgetCategories, eq(vendors.categoryId, budgetCategories.id))
      .where(and(...conditions))
      .orderBy(asc(vendors.createdAt)),
    db
      .select()
      .from(vendorInstallments)
      .where(eq(vendorInstallments.weddingId, weddingId))
      .orderBy(asc(vendorInstallments.installmentOrder)),
  ]);

  const statsMap = new Map<
    string,
    { paidAmount: number; pendingAmount: number; totalCount: number; paidCount: number; nextDueDate: string | null }
  >();

  for (const inst of installmentRows) {
    const stat = statsMap.get(inst.vendorId) ?? {
      paidAmount: 0,
      pendingAmount: 0,
      totalCount: 0,
      paidCount: 0,
      nextDueDate: null,
    };
    stat.totalCount += 1;
    if (inst.status === 'paid') {
      stat.paidCount += 1;
      stat.paidAmount += Number(inst.actualAmount ?? inst.plannedAmount);
    } else {
      stat.pendingAmount += Number(inst.plannedAmount);
      if (inst.dueDate && (!stat.nextDueDate || inst.dueDate < stat.nextDueDate)) {
        stat.nextDueDate = inst.dueDate;
      }
    }
    statsMap.set(inst.vendorId, stat);
  }

  return vendorRows.map((v) => {
    const stat = statsMap.get(v.id) ?? {
      paidAmount: 0,
      pendingAmount: 0,
      totalCount: 0,
      paidCount: 0,
      nextDueDate: null,
    };
    const contractAmount = Number(v.contractAmount);
    return {
      ...v,
      contractAmount,
      paidAmount: stat.paidAmount,
      pendingAmount: stat.pendingAmount,
      remainingContract: Math.max(0, contractAmount - stat.paidAmount),
      installmentsCount: stat.totalCount,
      paidInstallmentsCount: stat.paidCount,
      nextDueDate: stat.nextDueDate,
    };
  });
}

export async function getVendorDetail(weddingId: string, vendorId: string) {
  const [vendor] = await db
    .select({
      id: vendors.id,
      weddingId: vendors.weddingId,
      categoryId: vendors.categoryId,
      categoryName: budgetCategories.name,
      name: vendors.name,
      contactName: vendors.contactName,
      contactPhone: vendors.contactPhone,
      contractAmount: vendors.contractAmount,
      status: vendors.status,
      notes: vendors.notes,
      createdAt: vendors.createdAt,
      updatedAt: vendors.updatedAt,
    })
    .from(vendors)
    .innerJoin(budgetCategories, eq(vendors.categoryId, budgetCategories.id))
    .where(and(eq(vendors.id, vendorId), eq(vendors.weddingId, weddingId)))
    .limit(1);

  if (!vendor) {
    throw notFound('Vendor tidak ditemukan', 'VENDOR_NOT_FOUND');
  }

  const todayStr = getTodayDateString();
  const [installmentsRows, txRows] = await Promise.all([
    db
      .select({
        id: vendorInstallments.id,
        weddingId: vendorInstallments.weddingId,
        vendorId: vendorInstallments.vendorId,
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
      .leftJoin(fundSources, eq(vendorInstallments.fundSourceId, fundSources.id))
      .where(and(eq(vendorInstallments.vendorId, vendorId), eq(vendorInstallments.weddingId, weddingId)))
      .orderBy(asc(vendorInstallments.installmentOrder), asc(vendorInstallments.createdAt)),
    db
      .select({
        id: transactions.id,
        title: transactions.title,
        amount: transactions.amount,
        type: transactions.type,
        paymentStatus: transactions.paymentStatus,
        transactionDate: transactions.transactionDate,
        fundSourceId: transactions.fundSourceId,
        fundSourceName: fundSources.name,
        receiptUrl: transactions.receiptUrl,
        createdByName: users.name,
      })
      .from(transactions)
      .innerJoin(fundSources, eq(transactions.fundSourceId, fundSources.id))
      .innerJoin(users, eq(transactions.createdBy, users.id))
      .where(and(eq(transactions.vendorId, vendorId), eq(transactions.weddingId, weddingId)))
      .orderBy(desc(transactions.transactionDate)),
  ]);

  let paidAmount = 0;
  let pendingAmount = 0;
  const enrichedInstallments = installmentsRows.map((inst) => {
    const plannedAmount = Number(inst.plannedAmount);
    const actualAmount = inst.actualAmount !== null ? Number(inst.actualAmount) : null;
    if (inst.status === 'paid') {
      paidAmount += actualAmount ?? plannedAmount;
    } else {
      pendingAmount += plannedAmount;
    }
    const isOverdue = Boolean(inst.status === 'pending' && inst.dueDate && inst.dueDate < todayStr);
    return {
      ...inst,
      plannedAmount,
      actualAmount,
      effectiveStatus: inst.status === 'paid' ? ('paid' as const) : isOverdue ? ('overdue' as const) : ('pending' as const),
      isOverdue,
      daysUntilDue: inst.status === 'pending' ? diffDaysFromToday(inst.dueDate) : null,
    };
  });

  const contractAmount = Number(vendor.contractAmount);

  return {
    vendor: {
      ...vendor,
      contractAmount,
      paidAmount,
      pendingAmount,
      remainingContract: Math.max(0, contractAmount - paidAmount),
    },
    installments: enrichedInstallments,
    transactions: txRows.map((t) => ({ ...t, amount: Number(t.amount) })),
  };
}

export async function createVendor(
  weddingId: string,
  input: {
    categoryId: string;
    name: string;
    contactName?: string | null;
    contactPhone?: string | null;
    contractAmount: number;
    status: 'negotiating' | 'booked' | 'paid_off' | 'cancelled';
    notes?: string | null;
    installments?: Array<{
      title: string;
      plannedAmount: number;
      dueDate?: string | null;
      notes?: string | null;
    }>;
  },
) {
  const [category] = await db
    .select({ id: budgetCategories.id })
    .from(budgetCategories)
    .where(and(eq(budgetCategories.id, input.categoryId), eq(budgetCategories.weddingId, weddingId)))
    .limit(1);

  if (!category) {
    throw badRequest('Kategori anggaran tidak ditemukan di ruang pernikahan ini', undefined, 'CATEGORY_NOT_FOUND');
  }

  const createdVendorId = await db.transaction(async (tx) => {
    const [vendor] = await tx
      .insert(vendors)
      .values({
        weddingId,
        categoryId: input.categoryId,
        name: input.name.trim(),
        contactName: input.contactName?.trim() || null,
        contactPhone: input.contactPhone?.trim() || null,
        contractAmount: input.contractAmount,
        status: input.status,
        notes: input.notes?.trim() || null,
      })
      .returning();

    if (input.installments && input.installments.length > 0) {
      await tx.insert(vendorInstallments).values(
        input.installments.map((inst, idx) => ({
          weddingId,
          vendorId: vendor.id,
          title: inst.title.trim(),
          installmentOrder: idx + 1,
          plannedAmount: inst.plannedAmount,
          dueDate: inst.dueDate ?? null,
          notes: inst.notes?.trim() || null,
          status: 'pending' as const,
        })),
      );
    }

    return vendor.id;
  });

  return getVendorDetail(weddingId, createdVendorId);
}

export async function updateVendor(
  weddingId: string,
  vendorId: string,
  input: {
    categoryId?: string;
    name?: string;
    contactName?: string | null;
    contactPhone?: string | null;
    contractAmount?: number;
    status?: 'negotiating' | 'booked' | 'paid_off' | 'cancelled';
    notes?: string | null;
  },
) {
  if (input.categoryId) {
    const [cat] = await db
      .select({ id: budgetCategories.id })
      .from(budgetCategories)
      .where(and(eq(budgetCategories.id, input.categoryId), eq(budgetCategories.weddingId, weddingId)))
      .limit(1);

    if (!cat) {
      throw badRequest('Kategori anggaran tidak ditemukan', undefined, 'CATEGORY_NOT_FOUND');
    }
  }

  const updates: Partial<typeof vendors.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (input.categoryId !== undefined) updates.categoryId = input.categoryId;
  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.contactName !== undefined) updates.contactName = input.contactName?.trim() || null;
  if (input.contactPhone !== undefined) updates.contactPhone = input.contactPhone?.trim() || null;
  if (input.contractAmount !== undefined) updates.contractAmount = input.contractAmount;
  if (input.status !== undefined) updates.status = input.status;
  if (input.notes !== undefined) updates.notes = input.notes?.trim() || null;

  const [updated] = await db
    .update(vendors)
    .set(updates)
    .where(and(eq(vendors.id, vendorId), eq(vendors.weddingId, weddingId)))
    .returning();

  if (!updated) {
    throw notFound('Vendor tidak ditemukan', 'VENDOR_NOT_FOUND');
  }

  return getVendorDetail(weddingId, updated.id);
}

export async function deleteVendor(weddingId: string, vendorId: string, force = false) {
  const [existing] = await db
    .select()
    .from(vendors)
    .where(and(eq(vendors.id, vendorId), eq(vendors.weddingId, weddingId)))
    .limit(1);

  if (!existing) {
    throw notFound('Vendor tidak ditemukan', 'VENDOR_NOT_FOUND');
  }

  if (!force) {
    const [paidInst] = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(vendorInstallments)
      .where(
        and(
          eq(vendorInstallments.vendorId, vendorId),
          eq(vendorInstallments.weddingId, weddingId),
          eq(vendorInstallments.status, 'paid'),
        ),
      );

    if ((paidInst?.count ?? 0) > 0) {
      throw conflict(
        'Vendor memiliki termin yang sudah dibayar. Gunakan ?force=true jika tetap ingin menghapus vendor.',
        'VENDOR_HAS_PAID_INSTALLMENTS',
      );
    }
  }

  await db.delete(vendors).where(and(eq(vendors.id, vendorId), eq(vendors.weddingId, weddingId)));
}
