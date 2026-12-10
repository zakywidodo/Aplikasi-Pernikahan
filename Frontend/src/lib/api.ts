import type {
  AuthResponseData,
  AuthUser,
  BudgetCategory,
  CurrentWeddingData,
  DashboardData,
  FundSource,
  OfflineTransactionPayload,
  ReportSummaryData,
  TransactionItem,
  TransactionsListData,
  VendorDetailData,
  VendorInstallment,
  VendorSummary,
  WeddingMembershipSummary,
} from '../types/api';

const API_BASE = import.meta.env.VITE_API_URL ?? '';
const TOKEN_STORAGE_KEY = 'wb_auth_token';

export class ApiError extends Error {
  status: number;
  code: string;
  isNetworkError: boolean;

  constructor(status: number, code: string, message: string, isNetworkError = false) {
    super(message);
    this.status = status;
    this.code = code;
    this.isNetworkError = isNetworkError;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Koneksi terputus. Periksa jaringan internet Anda.', true);
  }

  const json = await response.json().catch(() => null);

  if (!response.ok || !json?.success) {
    const code = json?.error?.code ?? `HTTP_${response.status}`;
    const message = json?.error?.message ?? 'Terjadi kesalahan saat menghubungi server';
    throw new ApiError(response.status, code, message, false);
  }

  return json.data as T;
}

export const api = {
  auth: {
    register: (body: { name: string; email: string; password: string }) =>
      requestJson<AuthResponseData>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    login: (body: { email: string; password: string }) =>
      requestJson<AuthResponseData>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    google: (body: {
      idToken?: string;
      devUser?: { email: string; name: string };
    }) =>
      requestJson<AuthResponseData>('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    profile: () =>
      requestJson<{ user: AuthUser; wedding: WeddingMembershipSummary | null }>('/api/auth/profile'),
    updateProfile: (body: { name?: string; avatarUrl?: string | null }) =>
      requestJson<{ user: AuthUser }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    uploadAvatar: (file: File) => {
      const form = new FormData();
      form.append('avatar', file);
      return requestJson<{ user: AuthUser }>('/api/auth/profile/avatar', {
        method: 'POST',
        body: form,
      });
    },
    updatePassword: (body: { currentPassword?: string; newPassword: string }) =>
      requestJson<void>('/api/auth/password', {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
  },

  weddings: {
    create: (body: {
      coupleName: string;
      partnerAName?: string;
      partnerBName?: string;
      weddingDate?: string | null;
      targetBudget: number;
      creatorLabel: string;
      useDefaultCategories: boolean;
      useDefaultFundSources: boolean;
    }) =>
      requestJson<{ wedding: CurrentWeddingData['wedding']; token: string }>('/api/weddings', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    join: (body: { inviteCode: string; partnerLabel: string }) =>
      requestJson<{ wedding: CurrentWeddingData['wedding']; token: string }>('/api/weddings/join', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    current: () => requestJson<CurrentWeddingData>('/api/weddings/current'),
    updateCurrent: (body: {
      coupleName?: string;
      weddingDate?: string | null;
      targetBudget?: number;
      notificationPreferences?: {
        dueReminderDays?: number;
        partnerActivity?: boolean;
        weeklySummary?: boolean;
      };
      myLabel?: string;
    }) =>
      requestJson<CurrentWeddingData>('/api/weddings/current', {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    regenerateInvite: () =>
      requestJson<{ inviteCode: string }>('/api/weddings/current/regenerate-invite', {
        method: 'POST',
      }),
    dashboard: () => requestJson<DashboardData>('/api/weddings/dashboard'),
  },

  categories: {
    list: () => requestJson<BudgetCategory[]>('/api/categories'),
    create: (body: { name: string; allocatedAmount: number; icon?: string; color?: string }) =>
      requestJson<BudgetCategory>('/api/categories', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (id: string, body: { name?: string; allocatedAmount?: number; icon?: string }) =>
      requestJson<BudgetCategory>(`/api/categories/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    delete: (id: string, force = false) =>
      requestJson<void>(`/api/categories/${id}?force=${force ? 'true' : 'false'}`, {
        method: 'DELETE',
      }),
  },

  vendors: {
    list: (categoryId?: string) => {
      const qs = categoryId ? `?categoryId=${encodeURIComponent(categoryId)}` : '';
      return requestJson<VendorSummary[]>(`/api/vendors${qs}`);
    },
    detail: (id: string) => requestJson<VendorDetailData>(`/api/vendors/${id}`),
    create: (body: {
      categoryId: string;
      name: string;
      contactName?: string | null;
      contactPhone?: string | null;
      contractAmount: number;
      notes?: string | null;
      installments?: Array<{ title: string; plannedAmount: number; dueDate?: string | null }>;
    }) =>
      requestJson<VendorDetailData>('/api/vendors', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (
      id: string,
      body: {
        name?: string;
        contractAmount?: number;
        contactName?: string | null;
        contactPhone?: string | null;
        notes?: string | null;
      },
    ) =>
      requestJson<VendorDetailData>(`/api/vendors/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    delete: (id: string, force = false) =>
      requestJson<void>(`/api/vendors/${id}?force=${force ? 'true' : 'false'}`, {
        method: 'DELETE',
      }),
  },

  installments: {
    list: (params?: { vendorId?: string; status?: 'pending' | 'overdue' | 'paid' }) => {
      const search = new URLSearchParams();
      if (params?.vendorId) search.set('vendorId', params.vendorId);
      if (params?.status) search.set('status', params.status);
      const qs = search.toString();
      return requestJson<VendorInstallment[]>(`/api/installments${qs ? `?${qs}` : ''}`);
    },
    create: (body: {
      vendorId: string;
      title: string;
      plannedAmount: number;
      dueDate?: string | null;
      notes?: string | null;
    }) =>
      requestJson<VendorInstallment>('/api/installments', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    delete: (id: string) =>
      requestJson<void>(`/api/installments/${id}`, {
        method: 'DELETE',
      }),
    pay: (
      id: string,
      body: {
        fundSourceId: string;
        actualAmount?: number;
        paidAt?: string;
        notes?: string;
        receiptFile?: File | null;
      },
    ) => {
      if (body.receiptFile) {
        const form = new FormData();
        form.append('fundSourceId', body.fundSourceId);
        if (body.actualAmount !== undefined) form.append('actualAmount', String(body.actualAmount));
        if (body.paidAt) form.append('paidAt', body.paidAt);
        if (body.notes) form.append('notes', body.notes);
        form.append('receipt', body.receiptFile);
        return requestJson<{ installment: VendorInstallment }>(`/api/installments/${id}/pay`, {
          method: 'POST',
          body: form,
        });
      }
      return requestJson<{ installment: VendorInstallment }>(`/api/installments/${id}/pay`, {
        method: 'POST',
        body: JSON.stringify({
          fundSourceId: body.fundSourceId,
          actualAmount: body.actualAmount,
          paidAt: body.paidAt,
          notes: body.notes,
        }),
      });
    },
    uploadReceipt: (id: string, file: File) => {
      const form = new FormData();
      form.append('receipt', file);
      return requestJson<VendorInstallment>(`/api/installments/${id}/receipt`, {
        method: 'POST',
        body: form,
      });
    },
  },

  fundSources: {
    list: () => requestJson<FundSource[]>('/api/fund-sources'),
    create: (body: {
      name: string;
      type: 'joint' | 'groom' | 'bride' | 'family' | 'other';
      initialBalance: number;
      notes?: string | null;
    }) =>
      requestJson<FundSource>('/api/fund-sources', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (
      id: string,
      body: { name?: string; initialBalance?: number; notes?: string | null },
    ) =>
      requestJson<FundSource>(`/api/fund-sources/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    delete: (id: string) =>
      requestJson<void>(`/api/fund-sources/${id}`, {
        method: 'DELETE',
      }),
  },

  transactions: {
    list: (params?: {
      q?: string;
      fundSourceId?: string;
      categoryId?: string;
      type?: 'expense' | 'income';
      limit?: number;
      page?: number;
    }) => {
      const search = new URLSearchParams();
      if (params?.q) search.set('q', params.q);
      if (params?.fundSourceId) search.set('fundSourceId', params.fundSourceId);
      if (params?.categoryId) search.set('categoryId', params.categoryId);
      if (params?.type) search.set('type', params.type);
      if (params?.limit) search.set('limit', String(params.limit));
      if (params?.page) search.set('page', String(params.page));
      const qs = search.toString();
      return requestJson<TransactionsListData>(`/api/transactions${qs ? `?${qs}` : ''}`);
    },
    create: (body: {
      type: 'expense' | 'income';
      amount: number;
      title: string;
      fundSourceId: string;
      categoryId?: string | null;
      paymentStatus: 'paid' | 'pending';
      transactionDate?: string;
      notes?: string | null;
      clientOfflineId?: string | null;
      receiptFile?: File | null;
    }) => {
      if (body.receiptFile) {
        const form = new FormData();
        form.append('type', body.type);
        form.append('amount', String(body.amount));
        form.append('title', body.title);
        form.append('fundSourceId', body.fundSourceId);
        if (body.categoryId) form.append('categoryId', body.categoryId);
        form.append('paymentStatus', body.paymentStatus);
        if (body.transactionDate) form.append('transactionDate', body.transactionDate);
        if (body.notes) form.append('notes', body.notes);
        if (body.clientOfflineId) form.append('clientOfflineId', body.clientOfflineId);
        form.append('receipt', body.receiptFile);
        return requestJson<TransactionItem>('/api/transactions', {
          method: 'POST',
          body: form,
        });
      }
      return requestJson<TransactionItem>('/api/transactions', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    syncOffline: (items: OfflineTransactionPayload[]) =>
      requestJson<{
        syncedCount: number;
        duplicateCount: number;
        failedCount: number;
        results: Array<{
          clientOfflineId: string | null;
          status: 'synced' | 'duplicate' | 'failed';
          error?: string;
        }>;
      }>('/api/transactions/sync', {
        method: 'POST',
        body: JSON.stringify({ items }),
      }),
    update: (
      id: string,
      body: {
        type?: 'expense' | 'income';
        amount?: number;
        title?: string;
        fundSourceId?: string;
        categoryId?: string | null;
        paymentStatus?: 'paid' | 'pending';
        notes?: string | null;
      },
    ) =>
      requestJson<TransactionItem>(`/api/transactions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    delete: (id: string) =>
      requestJson<void>(`/api/transactions/${id}`, {
        method: 'DELETE',
      }),
  },

  reports: {
    summary: () => requestJson<ReportSummaryData>('/api/reports/summary'),
  },
};
