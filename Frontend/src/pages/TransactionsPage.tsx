import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CloudOff,
  Edit3,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { MobileLayout } from '../components/MobileLayout';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { formatDateId, formatRupiah } from '../lib/format';
import { getCachedData, setCachedData } from '../lib/offlineDb';
import type {
  BudgetCategory,
  FundSource,
  TransactionItem,
  TransactionsListData,
} from '../types/api';

export function TransactionsPage() {
  const [searchParams] = useSearchParams();
  const {
    hideAmounts,
    isOnline,
    offlineQueue,
    isSyncing,
    syncOfflineQueue,
    syncVersion,
    bumpSyncVersion,
    showToast,
  } = useApp();

  const [q, setQ] = useState('');
  const [fundSourceId, setFundSourceId] = useState(searchParams.get('fundSourceId') ?? '');
  const [categoryId, setCategoryId] = useState('');
  const [txType, setTxType] = useState<'' | 'expense' | 'income'>('');

  const [data, setData] = useState<TransactionsListData | null>(null);
  const [categories, setCategories] = useState<BudgetCategory[]>([]);
  const [wallets, setWallets] = useState<FundSource[]>([]);

  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [txRes, cats, ws] = await Promise.all([
        api.transactions.list({
          q: q.trim() || undefined,
          fundSourceId: fundSourceId || undefined,
          categoryId: categoryId || undefined,
          type: txType || undefined,
          limit: 50,
        }),
        api.categories.list(),
        api.fundSources.list(),
      ]);
      setData(txRes);
      setCategories(cats);
      setWallets(ws);
      if (!q && !fundSourceId && !categoryId && !txType) {
        setCachedData('transactions', txRes);
      }
    } catch {
      const cached = await getCachedData<TransactionsListData>('transactions');
      if (cached) setData(cached);
    }
  }, [q, fundSourceId, categoryId, txType]);

  useEffect(() => {
    loadData();
  }, [loadData, syncVersion]);

  const handleDelete = async (id: string) => {
    if (!window.confirm('Hapus transaksi ini? Saldo dompet akan disesuaikan kembali.')) return;
    try {
      await api.transactions.delete(id);
      bumpSyncVersion();
      showToast('Transaksi dihapus', 'success');
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus transaksi', 'error');
    }
  };

  const openEdit = (tx: TransactionItem) => {
    setEditingTx(tx);
    setEditTitle(tx.title);
    setEditAmount(String(tx.amount));
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    const amount = Number(editAmount.replace(/\D/g, '')) || 0;
    if (!editTitle.trim() || amount <= 0) {
      showToast('Judul dan nominal harus valid', 'error');
      return;
    }
    try {
      await api.transactions.update(editingTx.id, {
        title: editTitle.trim(),
        amount,
      });
      setEditingTx(null);
      bumpSyncVersion();
      showToast('Transaksi diperbarui', 'success');
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui transaksi', 'error');
    }
  };

  return (
    <MobileLayout>
      <div className="mb-3">
        <h1 className="text-[22px] font-extrabold text-[#1E352B]">Riwayat Transaksi</h1>
        <p className="text-xs text-[#64746B]">Cari & filter seluruh catatan pemasukan dan pengeluaran.</p>
      </div>

      {/* Offline Queue Banner */}
      {offlineQueue.length > 0 && (
        <div className="bg-[#FFF8E7] border border-[#EED6A3] rounded-2xl p-3.5 mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <CloudOff className="w-4 h-4 text-[#9B6B16] shrink-0" />
            <div>
              <p className="text-xs font-bold text-[#785312]">
                {offlineQueue.length} Transaksi Antrean Offline
              </p>
              <p className="text-[11px] text-[#8A6116]">
                {isOnline ? 'Siap disinkronkan ke server' : 'Menunggu koneksi internet'}
              </p>
            </div>
          </div>
          {isOnline && (
            <button
              type="button"
              onClick={syncOfflineQueue}
              disabled={isSyncing}
              className="px-3 py-1.5 rounded-xl bg-[#355847] text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              Sync
            </button>
          )}
        </div>
      )}

      {/* Search & Filters */}
      <div className="space-y-2.5 mb-3.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64746B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari keperluan atau catatan..."
            className="w-full rounded-2xl bg-white border border-[#E2DACB] pl-10 pr-4 py-2.5 text-sm text-[#1E352B]"
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <select
            value={txType}
            onChange={(e) => setTxType(e.target.value as '' | 'expense' | 'income')}
            className="rounded-xl bg-white border border-[#E2DACB] px-2.5 py-2 text-xs text-[#1E352B]"
          >
            <option value="">Semua Tipe</option>
            <option value="expense">Pengeluaran</option>
            <option value="income">Dana Masuk</option>
          </select>

          <select
            value={fundSourceId}
            onChange={(e) => setFundSourceId(e.target.value)}
            className="rounded-xl bg-white border border-[#E2DACB] px-2.5 py-2 text-xs text-[#1E352B]"
          >
            <option value="">Semua Dompet</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="rounded-xl bg-white border border-[#E2DACB] px-2.5 py-2 text-xs text-[#1E352B]"
          >
            <option value="">Semua Pos</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary Strip */}
      {data && (
        <div className="grid grid-cols-2 gap-2.5 mb-3.5">
          <div className="bg-white rounded-2xl p-3 border border-[#EAE3D5]">
            <p className="text-[10px] text-[#64746B]">Total Pengeluaran (Filter)</p>
            <p className="text-sm font-extrabold text-[#B42318] tabular-nums mt-0.5">
              {formatRupiah(data.summary.totalExpense, hideAmounts)}
            </p>
          </div>
          <div className="bg-white rounded-2xl p-3 border border-[#EAE3D5]">
            <p className="text-[10px] text-[#64746B]">Total Dana Masuk (Filter)</p>
            <p className="text-sm font-extrabold text-[#355847] tabular-nums mt-0.5">
              {formatRupiah(data.summary.totalIncome, hideAmounts)}
            </p>
          </div>
        </div>
      )}

      {/* Offline Queue Items Preview */}
      {offlineQueue.length > 0 && (
        <div className="space-y-2 mb-3">
          {offlineQueue.map((oq) => (
            <div
              key={oq.id}
              className="bg-[#FFFDF6] rounded-2xl p-3.5 border border-[#EED6A3] flex items-center justify-between gap-2"
            >
              <div>
                <p className="text-xs font-bold text-[#1E352B]">{oq.payload.title}</p>
                <p className="text-[11px] text-[#8A6116]">
                  Menunggu Sync • {oq.fundSourceName ?? 'Dompet'}
                </p>
              </div>
              <span className="text-xs font-bold text-[#1E352B] tabular-nums">
                {formatRupiah(oq.payload.amount, hideAmounts)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* List */}
      <div className="space-y-2.5">
        {data?.items && data.items.length > 0 ? (
          data.items.map((tx) => (
            <div
              key={tx.id}
              className="bg-white rounded-2xl p-3.5 border border-[#EAE3D5] shadow-xs flex items-center justify-between gap-2"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                    tx.type === 'income'
                      ? 'bg-[#E7EFEA] text-[#355847]'
                      : 'bg-[#FDECEB] text-[#B42318]'
                  }`}
                >
                  {tx.type === 'income' ? (
                    <ArrowDownLeft className="w-4 h-4" />
                  ) : (
                    <ArrowUpRight className="w-4 h-4" />
                  )}
                </div>

                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#1E352B] truncate">{tx.title}</p>
                  <p className="text-[11px] text-[#64746B] truncate">
                    {tx.fundSourceName}
                    {tx.categoryName ? ` • ${tx.categoryName}` : ''}
                  </p>
                  <p className="text-[10px] text-[#8A948E] mt-0.5">
                    {formatDateId(tx.transactionDate)} • oleh {tx.creatorName.split(' ')[0]}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5 shrink-0">
                <span
                  className={`text-xs font-extrabold tabular-nums ${
                    tx.type === 'income' ? 'text-[#355847]' : 'text-[#1E352B]'
                  }`}
                >
                  {tx.type === 'income' ? '+' : '-'}
                  {formatRupiah(tx.amount, hideAmounts)}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(tx)}
                    className="p-1 rounded-lg bg-[#F3EDE2] text-[#355847]"
                    title="Edit transaksi"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(tx.id)}
                    className="p-1 rounded-lg bg-[#FDECEB] text-[#B42318]"
                    title="Hapus transaksi"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="bg-white rounded-2xl p-6 border border-[#EAE3D5] text-center text-xs text-[#64746B]">
            Belum ada transaksi yang cocok dengan filter.
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E352B]/40 px-4">
          <div className="w-full max-w-[380px] bg-[#FAF7F2] rounded-3xl p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-[#1E352B]">Edit Transaksi</h3>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="w-7 h-7 rounded-full bg-[#EFE7D6] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleUpdate} className="space-y-3">
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#E2DACB] px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                inputMode="numeric"
                value={editAmount ? new Intl.NumberFormat('id-ID').format(Number(editAmount)) : ''}
                onChange={(e) => setEditAmount(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-xl bg-white border border-[#E2DACB] px-3.5 py-2.5 text-sm tabular-nums"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#355847] text-white text-sm font-semibold"
              >
                Simpan Perubahan
              </button>
            </form>
          </div>
        </div>
      )}
    </MobileLayout>
  );
}
