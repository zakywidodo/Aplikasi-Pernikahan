export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  authProvider: 'local' | 'google';
  hasPassword: boolean;
  createdAt: string;
}

export interface WeddingMembershipSummary {
  weddingId: string;
  coupleName: string;
  inviteCode: string;
  role: 'creator' | 'partner';
  label: string;
}

export interface AuthResponseData {
  token: string;
  user: AuthUser;
  wedding: WeddingMembershipSummary | null;
}

export interface NotificationPreferences {
  dueReminderDays: number;
  partnerActivity: boolean;
  weeklySummary: boolean;
}

export interface Wedding {
  id: string;
  coupleName: string;
  partnerAName: string | null;
  partnerBName: string | null;
  weddingDate: string | null;
  targetBudget: number;
  inviteCode: string;
  status: 'planning' | 'completed' | 'archived';
  notificationPreferences: NotificationPreferences;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface WeddingMember {
  id: string;
  userId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: 'creator' | 'partner';
  label: string;
  joinedAt: string;
}

export interface CurrentWeddingData {
  wedding: Wedding;
  countdownDays: number | null;
  isPartnerConnected: boolean;
  myMembership: WeddingMember | null;
  members: WeddingMember[];
}

export interface BudgetCategory {
  id: string;
  weddingId: string;
  name: string;
  allocatedAmount: number;
  sortOrder: number;
  icon: string;
  color: string | null;
  isDefault: boolean;
  paidAmount: number;
  pendingInstallments: number;
  vendorCount: number;
  vendorContracts: number;
  remainingAllocation: number;
}

export interface VendorSummary {
  id: string;
  weddingId: string;
  categoryId: string;
  categoryName: string;
  name: string;
  contactName: string | null;
  contactPhone: string | null;
  contractAmount: number;
  status: 'negotiating' | 'booked' | 'paid_off' | 'cancelled';
  notes: string | null;
  paidAmount: number;
  pendingAmount: number;
  remainingContract: number;
  installmentsCount: number;
  paidInstallmentsCount: number;
  nextDueDate: string | null;
}

export interface VendorInstallment {
  id: string;
  weddingId: string;
  vendorId: string;
  vendorName?: string;
  categoryId?: string;
  categoryName?: string;
  title: string;
  installmentOrder: number;
  plannedAmount: number;
  actualAmount: number | null;
  dueDate: string | null;
  paidAt: string | null;
  status: 'pending' | 'paid';
  effectiveStatus: 'pending' | 'overdue' | 'paid';
  isOverdue: boolean;
  daysUntilDue: number | null;
  fundSourceId: string | null;
  fundSourceName?: string | null;
  receiptUrl: string | null;
  notes: string | null;
}

export interface VendorDetailData {
  vendor: VendorSummary;
  installments: VendorInstallment[];
  transactions: Array<{
    id: string;
    title: string;
    amount: number;
    type: 'expense' | 'income';
    paymentStatus: 'paid' | 'pending';
    transactionDate: string;
    fundSourceId: string;
    fundSourceName: string;
    receiptUrl: string | null;
    createdByName: string;
  }>;
}

export interface FundSource {
  id: string;
  weddingId: string;
  name: string;
  type: 'joint' | 'groom' | 'bride' | 'family' | 'other';
  initialBalance: number;
  currentBalance: number;
  notes: string | null;
  totalIncome: number;
  totalTopUp: number;
  totalExpense: number;
  pendingExpense: number;
  transactionCount: number;
}

export interface TransactionItem {
  id: string;
  weddingId: string;
  categoryId: string | null;
  categoryName: string | null;
  vendorId: string | null;
  vendorName: string | null;
  installmentId: string | null;
  fundSourceId: string;
  fundSourceName: string;
  type: 'expense' | 'income';
  amount: number;
  title: string;
  notes: string | null;
  paymentStatus: 'paid' | 'pending';
  transactionDate: string;
  receiptUrl: string | null;
  clientOfflineId: string | null;
  createdBy: string;
  creatorName: string;
  creatorLabel: string;
}

export interface TransactionsListData {
  items: TransactionItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: {
    totalExpense: number;
    totalIncome: number;
  };
}

export interface DashboardData {
  wedding: Wedding;
  countdownDays: number | null;
  isPartnerConnected: boolean;
  members: WeddingMember[];
  budgetSummary: {
    targetBudget: number;
    totalAllocated: number;
    totalVendorContracts: number;
    totalPaidExpense: number;
    totalPendingInstallments: number;
    totalPendingDirectExpense: number;
    totalCommitted: number;
    safeRemainingBudget: number;
    unspentBudget: number;
    totalIncome: number;
    totalWalletBalance: number;
    paidVsCommitmentPercentage: number;
    vendorInstallmentProgress: {
      paidAmount: number;
      pendingAmount: number;
      totalPlanned: number;
      percentage: number;
    };
  };
  upcomingInstallments: Array<{
    id: string;
    vendorId: string;
    vendorName: string;
    categoryId: string;
    categoryName: string;
    title: string;
    installmentOrder: number;
    plannedAmount: number;
    actualAmount: number | null;
    dueDate: string | null;
    status: 'pending' | 'paid';
    effectiveStatus: 'pending' | 'overdue';
    isOverdue: boolean;
    daysUntilDue: number | null;
  }>;
  recentActivities: Array<{
    id: string;
    type: 'expense' | 'income';
    amount: number;
    title: string;
    paymentStatus: 'paid' | 'pending';
    transactionDate: string;
    categoryId: string | null;
    categoryName: string | null;
    vendorId: string | null;
    vendorName: string | null;
    fundSourceId: string;
    fundSourceName: string;
    createdBy: string;
    creatorName: string;
    creatorLabel: string;
  }>;
  categoryProgress: Array<{
    id: string;
    name: string;
    icon: string;
    color: string | null;
    allocatedAmount: number;
    vendorContracts: number;
    paidAmount: number;
    pendingAmount: number;
    remainingAllocation: number;
  }>;
}

export interface ReportSummaryData {
  generatedAt: string;
  wedding: Wedding;
  countdownDays: number | null;
  members: WeddingMember[];
  overview: DashboardData['budgetSummary'];
  categories: DashboardData['categoryProgress'];
  fundSources: FundSource[];
  upcomingInstallments: VendorInstallment[];
  whatsappText: string;
}

export interface OfflineTransactionPayload {
  type: 'expense' | 'income';
  amount: number;
  title: string;
  fundSourceId: string;
  categoryId?: string | null;
  vendorId?: string | null;
  paymentStatus: 'paid' | 'pending';
  transactionDate: string;
  notes?: string | null;
  clientOfflineId: string;
}

export interface OfflineQueueItem {
  id: string;
  payload: OfflineTransactionPayload;
  categoryName?: string | null;
  fundSourceName?: string | null;
  createdAt: string;
  status: 'pending' | 'failed';
  error?: string;
}
