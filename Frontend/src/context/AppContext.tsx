import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ApiError, api, getStoredToken, setStoredToken } from '../lib/api';
import {
  getOfflineQueue,
  markOfflineQueueItemFailed,
  removeOfflineQueueItem,
} from '../lib/offlineDb';
import type {
  AuthUser,
  OfflineQueueItem,
  WeddingMembershipSummary,
} from '../types/api';

interface ToastState {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  user: AuthUser | null;
  wedding: WeddingMembershipSummary | null;
  loadingAuth: boolean;
  isOnline: boolean;
  offlineQueue: OfflineQueueItem[];
  isSyncing: boolean;
  hideAmounts: boolean;
  syncVersion: number;
  quickTxOpen: boolean;
  quickTxDefaultType: 'expense' | 'income';
  quickTxDefaultFundSourceId?: string;
  toast: ToastState | null;
  setHideAmounts: React.Dispatch<React.SetStateAction<boolean>>;
  openQuickTx: (opts?: { type?: 'expense' | 'income'; fundSourceId?: string }) => void;
  closeQuickTx: () => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: () => void;
  setSession: (token: string, user: AuthUser, wedding: WeddingMembershipSummary | null) => void;
  refreshProfile: () => Promise<void>;
  refreshOfflineQueue: () => Promise<void>;
  syncOfflineQueue: () => Promise<void>;
  bumpSyncVersion: () => void;
  logout: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [wedding, setWedding] = useState<WeddingMembershipSummary | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [hideAmounts, setHideAmounts] = useState(false);
  const [syncVersion, setSyncVersion] = useState(0);
  const [quickTxOpen, setQuickTxOpen] = useState(false);
  const [quickTxDefaultType, setQuickTxDefaultType] = useState<'expense' | 'income'>('expense');
  const [quickTxDefaultFundSourceId, setQuickTxDefaultFundSourceId] = useState<string | undefined>();
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now();
    setToast({ id, type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3500);
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const bumpSyncVersion = useCallback(() => {
    setSyncVersion((v) => v + 1);
  }, []);

  const refreshOfflineQueue = useCallback(async () => {
    const items = await getOfflineQueue();
    setOfflineQueue(items);
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setWedding(null);
      setLoadingAuth(false);
      return;
    }

    try {
      const data = await api.auth.profile();
      setUser(data.user);
      setWedding(data.wedding);
      localStorage.setItem('wb_cached_user', JSON.stringify(data));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setStoredToken(null);
        localStorage.removeItem('wb_cached_user');
        setUser(null);
        setWedding(null);
      } else {
        const cached = localStorage.getItem('wb_cached_user');
        if (cached) {
          const parsed = JSON.parse(cached) as {
            user: AuthUser;
            wedding: WeddingMembershipSummary | null;
          };
          setUser(parsed.user);
          setWedding(parsed.wedding);
        }
      }
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  const syncOfflineQueue = useCallback(async () => {
    if (!navigator.onLine || isSyncing || !getStoredToken()) return;
    const items = await getOfflineQueue();
    if (items.length === 0) return;

    setIsSyncing(true);
    try {
      const res = await api.transactions.syncOffline(items.map((i) => i.payload));
      for (const r of res.results) {
        if (!r.clientOfflineId) continue;
        if (r.status === 'synced' || r.status === 'duplicate') {
          await removeOfflineQueueItem(r.clientOfflineId);
        } else if (r.status === 'failed') {
          await markOfflineQueueItemFailed(r.clientOfflineId, r.error ?? 'Gagal sinkronisasi');
        }
      }
      await refreshOfflineQueue();
      bumpSyncVersion();
      if (res.syncedCount > 0 || res.duplicateCount > 0) {
        showToast(`${res.syncedCount} transaksi offline berhasil disinkronkan`, 'success');
      }
    } catch {
      // Keep items in queue if network failed again
    } finally {
      setIsSyncing(false);
    }
  }, [bumpSyncVersion, isSyncing, refreshOfflineQueue, showToast]);

  useEffect(() => {
    refreshProfile();
    refreshOfflineQueue();
  }, [refreshProfile, refreshOfflineQueue]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      syncOfflineQueue();
    };
    const onOffline = () => {
      setIsOnline(false);
      showToast('Mode offline aktif. Transaksi tetap bisa dicatat.', 'info');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [showToast, syncOfflineQueue]);

  const setSession = useCallback(
    (token: string, nextUser: AuthUser, nextWedding: WeddingMembershipSummary | null) => {
      setStoredToken(token);
      setUser(nextUser);
      setWedding(nextWedding);
      localStorage.setItem(
        'wb_cached_user',
        JSON.stringify({ user: nextUser, wedding: nextWedding }),
      );
    },
    [],
  );

  const openQuickTx = useCallback(
    (opts?: { type?: 'expense' | 'income'; fundSourceId?: string }) => {
      setQuickTxDefaultType(opts?.type ?? 'expense');
      setQuickTxDefaultFundSourceId(opts?.fundSourceId);
      setQuickTxOpen(true);
    },
    [],
  );

  const closeQuickTx = useCallback(() => {
    setQuickTxOpen(false);
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    localStorage.removeItem('wb_cached_user');
    setUser(null);
    setWedding(null);
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        wedding,
        loadingAuth,
        isOnline,
        offlineQueue,
        isSyncing,
        hideAmounts,
        syncVersion,
        quickTxOpen,
        quickTxDefaultType,
        quickTxDefaultFundSourceId,
        toast,
        setHideAmounts,
        openQuickTx,
        closeQuickTx,
        showToast,
        dismissToast,
        setSession,
        refreshProfile,
        refreshOfflineQueue,
        syncOfflineQueue,
        bumpSyncVersion,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp harus digunakan di dalam AppProvider');
  return ctx;
}
