import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '../../db';
import {
  budgetCategories,
  fundSources,
  transactions,
  users,
  vendorInstallments,
  vendors,
  weddingMembers,
  weddings,
} from '../../db/schema';
import { conflict, notFound } from '../../utils/errors';
import { signAuthToken } from '../../utils/jwt';
import {
  DEFAULT_CATEGORY_TEMPLATES,
  DEFAULT_FUND_SOURCES,
  diffDaysFromToday,
  generateInviteCode,
  getTodayDateString,
} from '../../utils/templates';

async function generateUniqueInviteCode(tx: Parameters<Parameters<typeof db.transaction>[0]>[0]): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generateInviteCode();
    const [existing] = await tx
      .select({ id: weddings.id })
      .from(weddings)
      .where(eq(weddings.inviteCode, code))
      .limit(1);
    if (!existing) return code;
  }
  return generateInviteCode(8);
}

export async function createWedding(
  user: { userId: string; email: string },
  input: {
    coupleName: string;
    partnerAName?: string;
    partnerBName?: string;
    weddingDate?: string | null;
    targetBudget: number;
    creatorLabel: string;
    useDefaultCategories: boolean;
    useDefaultFundSources: boolean;
  },
) {
  const [existingMembership] = await db
    .select({ id: weddingMembers.id, weddingId: weddingMembers.weddingId })
    .from(weddingMembers)
    .where(and(eq(weddingMembers.userId, user.userId), eq(weddingMembers.status, 'active')))
    .limit(1);

  if (existingMembership) {
    throw conflict(
      'Akun Anda sudah terhubung ke ruang pernikahan aktif',
      'ALREADY_IN_WEDDING',
    );
  }

  const result = await db.transaction(async (tx) => {
    const inviteCode = await generateUniqueInviteCode(tx);

    const [wedding] = await tx
      .insert(weddings)
      .values({
        coupleName: input.coupleName.trim(),
        partnerAName: input.partnerAName?.trim() || null,
        partnerBName: input.partnerBName?.trim() || null,
        weddingDate: input.weddingDate ?? null,
        targetBudget: input.targetBudget,
        inviteCode,
        createdBy: user.userId,
      })
      .returning();

    const [membership] = await tx
      .insert(weddingMembers)
      .values({
        weddingId: wedding.id,
        userId: user.userId,
        role: 'creator',
        label: input.creatorLabel.trim(),
        status: 'active',
      })
      .returning();

    if (input.useDefaultCategories) {
      await tx.insert(budgetCategories).values(
        DEFAULT_CATEGORY_TEMPLATES.map((tpl, idx) => ({
          weddingId: wedding.id,
          name: tpl.name,
          allocatedAmount:
            input.targetBudget > 0 ? Math.round((input.targetBudget * tpl.percentage) / 100) : 0,
          sortOrder: idx + 1,
          icon: tpl.icon,
          color: tpl.color,
          isDefault: true,
        })),
      );
    }

    if (input.useDefaultFundSources) {
      await tx.insert(fundSources).values(
        DEFAULT_FUND_SOURCES.map((fs) => ({
          weddingId: wedding.id,
          name: fs.name,
          type: fs.type,
          initialBalance: 0,
          currentBalance: 0,
          notes: fs.notes,
        })),
      );
    }

    return { wedding, membership };
  });

  const token = signAuthToken({
    userId: user.userId,
    email: user.email,
    weddingId: result.wedding.id,
  });

  return {
    ...result,
    token,
  };
}

export async function joinWeddingByInviteCode(
  user: { userId: string; email: string },
  input: { inviteCode: string; partnerLabel: string },
) {
  const normalizedCode = input.inviteCode.trim().toUpperCase();

  const [existingMembership] = await db
    .select({ id: weddingMembers.id, weddingId: weddingMembers.weddingId })
    .from(weddingMembers)
    .where(and(eq(weddingMembers.userId, user.userId), eq(weddingMembers.status, 'active')))
    .limit(1);

  if (existingMembership) {
    throw conflict(
      'Akun Anda sudah terhubung ke ruang pernikahan aktif',
      'ALREADY_IN_WEDDING',
    );
  }

  const result = await db.transaction(async (tx) => {
    const lockedRows = await tx
      .select()
      .from(weddings)
      .where(eq(weddings.inviteCode, normalizedCode))
      .for('update');

    const wedding = lockedRows[0];
    if (!wedding) {
      throw notFound('Kode undangan tidak ditemukan', 'INVALID_INVITE_CODE');
    }

    const activeMembers = await tx
      .select({ id: weddingMembers.id, userId: weddingMembers.userId })
      .from(weddingMembers)
      .where(and(eq(weddingMembers.weddingId, wedding.id), eq(weddingMembers.status, 'active')));

    if (activeMembers.some((m) => m.userId === user.userId)) {
      throw conflict('Anda sudah menjadi anggota ruang pernikahan ini', 'ALREADY_A_MEMBER');
    }

    if (activeMembers.length >= 2) {
      throw conflict(
        'Ruang pernikahan sudah penuh (maksimal 2 akun pasangan aktif)',
        'WEDDING_MEMBERS_FULL',
      );
    }

    const [membership] = await tx
      .insert(weddingMembers)
      .values({
        weddingId: wedding.id,
        userId: user.userId,
        role: 'partner',
        label: input.partnerLabel.trim(),
        status: 'active',
      })
      .returning();

    return { wedding, membership };
  });

  const token = signAuthToken({
    userId: user.userId,
    email: user.email,
    weddingId: result.wedding.id,
  });

  return {
    ...result,
    token,
  };
}

export async function getWeddingMembersList(weddingId: string) {
  return db
    .select({
      id: weddingMembers.id,
      userId: weddingMembers.userId,
      name: users.name,
      email: users.email,
      avatarUrl: users.avatarUrl,
      role: weddingMembers.role,
      label: weddingMembers.label,
      joinedAt: weddingMembers.joinedAt,
    })
    .from(weddingMembers)
    .innerJoin(users, eq(weddingMembers.userId, users.id))
    .where(and(eq(weddingMembers.weddingId, weddingId), eq(weddingMembers.status, 'active')))
    .orderBy(asc(weddingMembers.joinedAt));
}

export async function getCurrentWedding(weddingId: string, myMemberId: string) {
  const [wedding] = await db.select().from(weddings).where(eq(weddings.id, weddingId)).limit(1);
  if (!wedding) {
    throw notFound('Ruang pernikahan tidak ditemukan', 'WEDDING_NOT_FOUND');
  }

  const members = await getWeddingMembersList(weddingId);
  const myMembership = members.find((m) => m.id === myMemberId) ?? null;

  return {
    wedding,
    countdownDays: diffDaysFromToday(wedding.weddingDate),
    isPartnerConnected: members.length >= 2,
    myMembership,
    members,
  };
}

export async function updateCurrentWedding(
  weddingId: string,
  memberId: string,
  input: {
    coupleName?: string;
    partnerAName?: string | null;
    partnerBName?: string | null;
    weddingDate?: string | null;
    targetBudget?: number;
    status?: 'planning' | 'completed' | 'archived';
    notificationPreferences?: {
      dueReminderDays?: number;
      partnerActivity?: boolean;
      weeklySummary?: boolean;
    };
    myLabel?: string;
  },
) {
  const [existing] = await db.select().from(weddings).where(eq(weddings.id, weddingId)).limit(1);
  if (!existing) {
    throw notFound('Ruang pernikahan tidak ditemukan', 'WEDDING_NOT_FOUND');
  }

  await db.transaction(async (tx) => {
    const updates: Partial<typeof weddings.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (input.coupleName !== undefined) updates.coupleName = input.coupleName.trim();
    if (input.partnerAName !== undefined) updates.partnerAName = input.partnerAName?.trim() || null;
    if (input.partnerBName !== undefined) updates.partnerBName = input.partnerBName?.trim() || null;
    if (input.weddingDate !== undefined) updates.weddingDate = input.weddingDate;
    if (input.targetBudget !== undefined) updates.targetBudget = input.targetBudget;
    if (input.status !== undefined) updates.status = input.status;
    if (input.notificationPreferences !== undefined) {
      updates.notificationPreferences = {
        ...existing.notificationPreferences,
        ...input.notificationPreferences,
      };
    }

    await tx.update(weddings).set(updates).where(eq(weddings.id, weddingId));

    if (input.myLabel !== undefined) {
      await tx
        .update(weddingMembers)
        .set({ label: input.myLabel.trim() })
        .where(eq(weddingMembers.id, memberId));
    }
  });

  return getCurrentWedding(weddingId, memberId);
}

export async function regenerateInviteCode(weddingId: string) {
  const inviteCode = await db.transaction(async (tx) => {
    const newCode = await generateUniqueInviteCode(tx);
    await tx
      .update(weddings)
      .set({ inviteCode: newCode, updatedAt: new Date() })
      .where(eq(weddings.id, weddingId));
    return newCode;
  });

  return { inviteCode };
}

export async function getWeddingDashboard(weddingId: string, myMemberId: string) {
  const current = await getCurrentWedding(weddingId, myMemberId);
  const todayStr = getTodayDateString();

  const [
    categoriesRows,
    vendorsRows,
    installmentsRows,
    fundSourcesRows,
    txAggRows,
    recentTxRows,
  ] = await Promise.all([
    db
      .select()
      .from(budgetCategories)
      .where(eq(budgetCategories.weddingId, weddingId))
      .orderBy(asc(budgetCategories.sortOrder), asc(budgetCategories.createdAt)),
    db.select().from(vendors).where(eq(vendors.weddingId, weddingId)),
    db
      .select({
        id: vendorInstallments.id,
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
      })
      .from(vendorInstallments)
      .innerJoin(vendors, eq(vendorInstallments.vendorId, vendors.id))
      .innerJoin(budgetCategories, eq(vendors.categoryId, budgetCategories.id))
      .where(eq(vendorInstallments.weddingId, weddingId))
      .orderBy(asc(vendorInstallments.dueDate), asc(vendorInstallments.installmentOrder)),
    db.select().from(fundSources).where(eq(fundSources.weddingId, weddingId)),
    db
      .select({
        categoryId: transactions.categoryId,
        type: transactions.type,
        paymentStatus: transactions.paymentStatus,
        hasInstallment: sql<boolean>`(${transactions.installmentId} IS NOT NULL)`,
        total: sql<number>`COALESCE(SUM(${transactions.amount}), 0)::bigint`,
      })
      .from(transactions)
      .where(eq(transactions.weddingId, weddingId))
      .groupBy(
        transactions.categoryId,
        transactions.type,
        transactions.paymentStatus,
        sql`(${transactions.installmentId} IS NOT NULL)`,
      ),
    db
      .select({
        id: transactions.id,
        type: transactions.type,
        amount: transactions.amount,
        title: transactions.title,
        paymentStatus: transactions.paymentStatus,
        transactionDate: transactions.transactionDate,
        categoryId: transactions.categoryId,
        categoryName: budgetCategories.name,
        vendorId: transactions.vendorId,
        vendorName: vendors.name,
        fundSourceId: transactions.fundSourceId,
        fundSourceName: fundSources.name,
        createdBy: transactions.createdBy,
        creatorName: users.name,
      })
      .from(transactions)
      .innerJoin(fundSources, eq(transactions.fundSourceId, fundSources.id))
      .innerJoin(users, eq(transactions.createdBy, users.id))
      .leftJoin(budgetCategories, eq(transactions.categoryId, budgetCategories.id))
      .leftJoin(vendors, eq(transactions.vendorId, vendors.id))
      .where(eq(transactions.weddingId, weddingId))
      .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt))
      .limit(10),
  ]);

  let totalPaidExpense = 0;
  let totalPendingDirectExpense = 0;
  let totalIncomeTransactions = 0;
  const paidByCategory = new Map<string, number>();

  for (const row of txAggRows) {
    const amount = Number(row.total) || 0;
    if (row.type === 'expense') {
      if (row.paymentStatus === 'paid') {
        totalPaidExpense += amount;
        if (row.categoryId) {
          paidByCategory.set(row.categoryId, (paidByCategory.get(row.categoryId) ?? 0) + amount);
        }
      } else if (!row.hasInstallment) {
        totalPendingDirectExpense += amount;
      }
    } else if (row.type === 'income' && row.paymentStatus === 'paid') {
      totalIncomeTransactions += amount;
    }
  }

  const totalAllocated = categoriesRows.reduce((sum, c) => sum + Number(c.allocatedAmount), 0);
  const totalVendorContracts = vendorsRows
    .filter((v) => v.status !== 'cancelled')
    .reduce((sum, v) => sum + Number(v.contractAmount), 0);

  let totalPendingInstallments = 0;
  let totalVendorPaidInstallments = 0;
  const pendingByCategory = new Map<string, number>();

  const upcomingInstallments = [];
  for (const inst of installmentsRows) {
    if (inst.status === 'paid') {
      totalVendorPaidInstallments += Number(inst.actualAmount ?? inst.plannedAmount);
    } else {
      const planned = Number(inst.plannedAmount);
      totalPendingInstallments += planned;
      pendingByCategory.set(inst.categoryId, (pendingByCategory.get(inst.categoryId) ?? 0) + planned);

      const isOverdue = Boolean(inst.dueDate && inst.dueDate < todayStr);
      upcomingInstallments.push({
        ...inst,
        effectiveStatus: isOverdue ? ('overdue' as const) : ('pending' as const),
        isOverdue,
        daysUntilDue: diffDaysFromToday(inst.dueDate),
      });
    }
  }

  const totalInitialBalance = fundSourcesRows.reduce((sum, fs) => sum + Number(fs.initialBalance), 0);
  const totalWalletBalance = fundSourcesRows.reduce((sum, fs) => sum + Number(fs.currentBalance), 0);
  const totalCommitted = totalPaidExpense + totalPendingInstallments + totalPendingDirectExpense;
  const targetBudget = Number(current.wedding.targetBudget);

  const memberLabelByUserId = new Map(current.members.map((m) => [m.userId, m.label]));

  const contractsByCategory = new Map<string, number>();
  for (const v of vendorsRows) {
    if (v.status === 'cancelled') continue;
    contractsByCategory.set(
      v.categoryId,
      (contractsByCategory.get(v.categoryId) ?? 0) + Number(v.contractAmount),
    );
  }

  const categoryProgress = categoriesRows.map((cat) => {
    const allocatedAmount = Number(cat.allocatedAmount);
    const paidAmount = paidByCategory.get(cat.id) ?? 0;
    const pendingAmount = pendingByCategory.get(cat.id) ?? 0;
    const vendorContracts = contractsByCategory.get(cat.id) ?? 0;
    return {
      id: cat.id,
      name: cat.name,
      icon: cat.icon,
      color: cat.color,
      allocatedAmount,
      vendorContracts,
      paidAmount,
      pendingAmount,
      remainingAllocation: allocatedAmount - paidAmount - pendingAmount,
    };
  });

  const totalVendorPlan = totalVendorPaidInstallments + totalPendingInstallments;

  return {
    wedding: current.wedding,
    countdownDays: current.countdownDays,
    isPartnerConnected: current.isPartnerConnected,
    members: current.members,
    budgetSummary: {
      targetBudget,
      totalAllocated,
      totalVendorContracts,
      totalPaidExpense,
      totalPendingInstallments,
      totalPendingDirectExpense,
      totalCommitted,
      safeRemainingBudget: targetBudget - totalCommitted,
      unspentBudget: targetBudget - totalPaidExpense,
      totalIncome: totalInitialBalance + totalIncomeTransactions,
      totalWalletBalance,
      paidVsCommitmentPercentage:
        totalCommitted > 0 ? Math.round((totalPaidExpense / totalCommitted) * 100) : 0,
      vendorInstallmentProgress: {
        paidAmount: totalVendorPaidInstallments,
        pendingAmount: totalPendingInstallments,
        totalPlanned: totalVendorPlan,
        percentage:
          totalVendorPlan > 0 ? Math.round((totalVendorPaidInstallments / totalVendorPlan) * 100) : 0,
      },
    },
    upcomingInstallments: upcomingInstallments.slice(0, 5),
    recentActivities: recentTxRows.map((tx) => ({
      ...tx,
      creatorLabel: memberLabelByUserId.get(tx.createdBy) ?? 'Pasangan',
    })),
    categoryProgress,
  };
}

