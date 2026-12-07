import {
  pgTable,
  pgEnum,
  uuid,
  varchar,
  text,
  bigint,
  integer,
  boolean,
  date,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';

export interface NotificationPreferences {
  dueReminderDays: number;
  partnerActivity: boolean;
  weeklySummary: boolean;
}

export const authProviderEnum = pgEnum('auth_provider', ['local', 'google']);
export const weddingStatusEnum = pgEnum('wedding_status', ['planning', 'completed', 'archived']);
export const memberRoleEnum = pgEnum('member_role', ['creator', 'partner']);
export const memberStatusEnum = pgEnum('member_status', ['active', 'left']);
export const fundSourceTypeEnum = pgEnum('fund_source_type', [
  'joint',
  'groom',
  'bride',
  'family',
  'other',
]);
export const vendorStatusEnum = pgEnum('vendor_status', [
  'negotiating',
  'booked',
  'paid_off',
  'cancelled',
]);
export const installmentStatusEnum = pgEnum('installment_status', ['pending', 'paid']);
export const transactionTypeEnum = pgEnum('transaction_type', ['expense', 'income']);
export const paymentStatusEnum = pgEnum('payment_status', ['paid', 'pending']);

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  name: varchar('name', { length: 120 }).notNull(),
  avatarUrl: text('avatar_url'),
  authProvider: authProviderEnum('auth_provider').notNull().default('local'),
  passwordHash: text('password_hash'),
  googleId: varchar('google_id', { length: 255 }).unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const weddings = pgTable('weddings', {
  id: uuid('id').defaultRandom().primaryKey(),
  coupleName: varchar('couple_name', { length: 160 }).notNull(),
  partnerAName: varchar('partner_a_name', { length: 80 }),
  partnerBName: varchar('partner_b_name', { length: 80 }),
  weddingDate: date('wedding_date', { mode: 'string' }),
  targetBudget: bigint('target_budget', { mode: 'number' }).notNull().default(0),
  inviteCode: varchar('invite_code', { length: 20 }).notNull().unique(),
  status: weddingStatusEnum('status').notNull().default('planning'),
  notificationPreferences: jsonb('notification_preferences')
    .$type<NotificationPreferences>()
    .notNull()
    .default({
      dueReminderDays: 3,
      partnerActivity: true,
      weeklySummary: false,
    }),
  createdBy: uuid('created_by')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const weddingMembers = pgTable(
  'wedding_members',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    weddingId: uuid('wedding_id')
      .notNull()
      .references(() => weddings.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: memberRoleEnum('role').notNull(),
    label: varchar('label', { length: 60 }).notNull(),
    status: memberStatusEnum('status').notNull().default('active'),
    joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('wedding_members_wedding_user_idx').on(table.weddingId, table.userId),
    index('wedding_members_user_status_idx').on(table.userId, table.status),
    index('wedding_members_wedding_status_idx').on(table.weddingId, table.status),
  ],
);

export const budgetCategories = pgTable(
  'budget_categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    weddingId: uuid('wedding_id')
      .notNull()
      .references(() => weddings.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 100 }).notNull(),
    allocatedAmount: bigint('allocated_amount', { mode: 'number' }).notNull().default(0),
    sortOrder: integer('sort_order').notNull().default(0),
    icon: varchar('icon', { length: 50 }).notNull().default('wallet'),
    color: varchar('color', { length: 30 }),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('budget_categories_wedding_order_idx').on(table.weddingId, table.sortOrder)],
);

export const fundSources = pgTable(
  'fund_sources',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    weddingId: uuid('wedding_id')
      .notNull()
      .references(() => weddings.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 100 }).notNull(),
    type: fundSourceTypeEnum('type').notNull().default('other'),
    initialBalance: bigint('initial_balance', { mode: 'number' }).notNull().default(0),
    currentBalance: bigint('current_balance', { mode: 'number' }).notNull().default(0),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('fund_sources_wedding_idx').on(table.weddingId)],
);

export const vendors = pgTable(
  'vendors',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    weddingId: uuid('wedding_id')
      .notNull()
      .references(() => weddings.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => budgetCategories.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 160 }).notNull(),
    contactName: varchar('contact_name', { length: 120 }),
    contactPhone: varchar('contact_phone', { length: 40 }),
    contractAmount: bigint('contract_amount', { mode: 'number' }).notNull().default(0),
    status: vendorStatusEnum('status').notNull().default('booked'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('vendors_wedding_category_idx').on(table.weddingId, table.categoryId)],
);

export const vendorInstallments = pgTable(
  'vendor_installments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    weddingId: uuid('wedding_id')
      .notNull()
      .references(() => weddings.id, { onDelete: 'cascade' }),
    vendorId: uuid('vendor_id')
      .notNull()
      .references(() => vendors.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 100 }).notNull(),
    installmentOrder: integer('installment_order').notNull().default(1),
    plannedAmount: bigint('planned_amount', { mode: 'number' }).notNull(),
    actualAmount: bigint('actual_amount', { mode: 'number' }),
    dueDate: date('due_date', { mode: 'string' }),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    status: installmentStatusEnum('status').notNull().default('pending'),
    fundSourceId: uuid('fund_source_id').references(() => fundSources.id, { onDelete: 'set null' }),
    receiptUrl: text('receipt_url'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('vendor_installments_wedding_status_due_idx').on(
      table.weddingId,
      table.status,
      table.dueDate,
    ),
    index('vendor_installments_vendor_order_idx').on(table.vendorId, table.installmentOrder),
  ],
);

export const transactions = pgTable(
  'transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    weddingId: uuid('wedding_id')
      .notNull()
      .references(() => weddings.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id').references(() => budgetCategories.id, { onDelete: 'set null' }),
    vendorId: uuid('vendor_id').references(() => vendors.id, { onDelete: 'set null' }),
    installmentId: uuid('installment_id').references(() => vendorInstallments.id, {
      onDelete: 'set null',
    }),
    fundSourceId: uuid('fund_source_id')
      .notNull()
      .references(() => fundSources.id, { onDelete: 'restrict' }),
    type: transactionTypeEnum('type').notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    title: varchar('title', { length: 180 }).notNull(),
    notes: text('notes'),
    paymentStatus: paymentStatusEnum('payment_status').notNull().default('paid'),
    transactionDate: timestamp('transaction_date', { withTimezone: true }).defaultNow().notNull(),
    receiptUrl: text('receipt_url'),
    clientOfflineId: varchar('client_offline_id', { length: 100 }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('transactions_wedding_date_idx').on(table.weddingId, table.transactionDate),
    uniqueIndex('transactions_wedding_offline_id_idx').on(table.weddingId, table.clientOfflineId),
  ],
);

export type User = typeof users.$inferSelect;
export type Wedding = typeof weddings.$inferSelect;
export type WeddingMember = typeof weddingMembers.$inferSelect;
export type BudgetCategory = typeof budgetCategories.$inferSelect;
export type FundSource = typeof fundSources.$inferSelect;
export type Vendor = typeof vendors.$inferSelect;
export type VendorInstallment = typeof vendorInstallments.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
