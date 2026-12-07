import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Paperclip,
  Plus,
  ShoppingCart,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ApiError, api } from '../lib/api';
import { enqueueOfflineTransaction, getCachedData, setCachedData } from '../lib/offlineDb';
import type { BudgetCategory, FundSource } from '../types/api';

const PRESET_AMOUNTS = [100000, 500000, 1000000, 5000000];

export function QuickTransactionSheet() {
  const {
    quickTxOpen,
    quickTxDefaultType,
    quickTxDefaultFundSourceId,
    closeQuickTx,
    isOnline,
    refreshOfflineQueue,
    bumpSyncVersion,
    showToast,
    wedding,
  } = useApp();

  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [fundSourceId, setFundSourceId] = useState<string>('');
  const [paymentStatus, setPaymentStatus] = useState<'paid' | 'pending'>('paid');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [categories, setCategories] = useState<BudgetCategory[]>([]);
  const [fundSources, setFundSources] = useState<FundSource[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!quickTxOpen || !wedding) return;
    setType(quickTxDefaultType);
    setAmountInput('');
    setTitle('');
    setPaymentStatus('paid');
    setReceiptFile(null);

    const loadMeta = async () => {
      try {
        const [cats, wallets] = await Promise.all([api.categories.list(), api.fundSources.list()]);
        setCategories(cats);
        setFundSources(wallets);
        setCachedData('categories', cats);
        setCachedData('fundSources', wallets);
        if (cats.length > 0) setCategoryId(cats[0].id);
        if (quickTxDefaultFundSourceId) {
          setFundSourceId(quickTxDefaultFundSourceId);
        } else if (wallets.length > 0) {
          setFundSourceId(wallets[0].id);
        }
      } catch {
        const cachedCats = await getCachedData<BudgetCategory[]>('categories');
        const cachedWallets = await getCachedData<FundSource[]>('fundSources');
        if (cachedCats) {
          setCategories(cachedCats);
          if (cachedCats.length > 0) setCategoryId(cachedCats[0].id);
        }
        if (cachedWallets) {
          setFundSources(cachedWallets);
          if (quickTxDefaultFundSourceId) {
            setFundSourceId(quickTxDefaultFundSourceId);
          } else if (cachedWallets.length > 0) {
            setFundSourceId(cachedWallets[0].id);
          }
        }
      }
    };

    loadMeta();
  }, [quickTxOpen, quickTxDefaultType, quickTxDefaultFundSourceId, wedding]);

  if (!quickTxOpen) return null;

  const numericAmount = Number(amountInput.replace(/\D/g, '')) || 0;

  const handlePresetAdd = (delta: number) => {
    const next = numericAmount + delta;
    setAmountInput(String(next));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0) {
      showToast('Masukkan nominal transaksi lebih dari Rp 0', 'error');
      return;
    }
    if (!title.trim()) {
      showToast('Isi keperluan atau catatan transaksi', 'error');
      return;
    }
    if (!fundSourceId) {
      showToast('Pilih kantong sumber dana terlebih dahulu', 'error');
      return;
    }

    const clientOfflineId = `offline-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const selectedCategory = categories.find((c) => c.id === categoryId);
    const selectedWallet = fundSources.find((w) => w.id === fundSourceId);

    setSubmitting(true);
    try {
      if (!isOnline) {
        await enqueueOfflineTransaction(
          {
            type,
            amount: numericAmount,
            title: title.trim(),
            fundSourceId,
            categoryId: type === 'expense' ? categoryId || null : null,
            paymentStatus,
            transactionDate: new Date().toISOString(),
            clientOfflineId,
          },
          {
            categoryName: selectedCategory?.name ?? null,
            fundSourceName: selectedWallet?.name ?? null,
          },
        );
        await refreshOfflineQueue();
        showToast('Disimpan ke antrean offline. Otomatis tersinkron saat online.', 'info');
        closeQuickTx();
        return;
      }

      await api.transactions.create({
        type,
        amount: numericAmount,
        title: title.trim(),
        fundSourceId,
        categoryId: type === 'expense' ? categoryId || null : null,
        paymentStatus,
        transactionDate: new Date().toISOString(),
        clientOfflineId,
        receiptFile,
      });

      bumpSyncVersion();
      showToast(
        type === 'income' ? 'Dana masuk berhasil ditambahkan' : 'Transaksi berhasil dicatat',
        'success',
      );
      closeQuickTx();
    } catch (err) {
      if (err instanceof ApiError && err.isNetworkError) {
        await enqueueOfflineTransaction(
          {
            type,
            amount: numericAmount,
            title: title.trim(),
            fundSourceId,
            categoryId: type === 'expense' ? categoryId || null : null,
            paymentStatus,
            transactionDate: new Date().toISOString(),
            clientOfflineId,
          },
          {
            categoryName: selectedCategory?.name ?? null,
            fundSourceName: selectedWallet?.name ?? null,
          },
        );
        await refreshOfflineQueue();
        showToast('Koneksi terputus — transaksi disimpan di antrean offline.', 'info');
        closeQuickTx();
      } else {
        showToast(err instanceof Error ? err.message : 'Gagal menyimpan transaksi', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1E352B]/40 backdrop-blur-[2px]">
      <div className="w-full max-w-[430px] bg-[#FAF7F2] rounded-t-[28px] shadow-2xl max-h-[92dvh] overflow-y-auto px-5 pt-3 pb-7">
        <div className="w-11 h-1.5 bg-[#D8D2C5] rounded-full mx-auto mb-3" />

        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-[#1E352B]">Catat Transaksi</h2>
          <button
            type="button"
            onClick={closeQuickTx}
            className="w-8 h-8 rounded-full bg-[#EFE7D6] flex items-center justify-center text-[#355847]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Segmented Toggle: Pengeluaran / Tambah Dana */}
          <div className="grid grid-cols-2 bg-[#EFE7D6] p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => setType('expense')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                type === 'expense'
                  ? 'bg-[#355847] text-white shadow-sm'
                  : 'text-[#355847]'
              }`}
            >
              <ShoppingCart className="w-4 h-4" />
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => setType('income')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                type === 'income'
                  ? 'bg-[#355847] text-white shadow-sm'
                  : 'text-[#355847]'
              }`}
            >
              <Plus className="w-4 h-4" />
              Tambah Dana
            </button>
          </div>

          {/* Giant Amount Input */}
          <div className="text-center py-2">
            <div className="inline-flex items-baseline justify-center gap-1.5">
              <span className="text-2xl font-bold text-[#1E352B]">Rp</span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={numericAmount > 0 ? new Intl.NumberFormat('id-ID').format(numericAmount) : ''}
                onChange={(e) => setAmountInput(e.target.value.replace(/\D/g, ''))}
                className="w-48 text-center text-3xl font-extrabold text-[#1E352B] bg-transparent border-b-2 border-transparent focus:border-[#355847] outline-none tabular-nums"
              />
            </div>
            <p className="text-xs text-[#64746B] mt-1">Ketuk untuk ubah nominal</p>
            <div className="flex flex-wrap justify-center gap-1.5 mt-2.5">
              {PRESET_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => handlePresetAdd(amt)}
                  className="px-2.5 py-1 rounded-full bg-white border border-[#EAE3D5] text-xs font-medium text-[#355847] hover:bg-[#E7EFEA]"
                >
                  +{amt >= 1000000 ? `${amt / 1000000} jt` : `${amt / 1000} rb`}
                </button>
              ))}
            </div>
          </div>

          {/* Keperluan / Catatan */}
          <div>
            <label className="block text-xs font-semibold text-[#1E352B] mb-1.5">
              Keperluan / Catatan
            </label>
            <div className="relative">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  type === 'income'
                    ? 'Misal: Setoran tabungan bulan Desember'
                    : 'Misal: Beli bahan seserahan & kain tile'
                }
                className="w-full rounded-2xl bg-white border border-[#E2DACB] px-4 py-3 text-sm text-[#1E352B] placeholder:text-[#9AA59F] focus:outline-none focus:border-[#355847]"
              />
              {title && (
                <button
                  type="button"
                  onClick={() => setTitle('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9AA59F]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Kategori (only for expense) */}
          {type === 'expense' && categories.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-[#1E352B] mb-1.5">Kategori</label>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const active = categoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryId(cat.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
                        active
                          ? 'bg-[#D6E6DC] border-[#355847] text-[#1E352B] font-semibold'
                          : 'bg-[#F3EDE2] border-transparent text-[#355847]'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sumber Dana */}
          <div>
            <label className="block text-xs font-semibold text-[#1E352B] mb-1.5">Sumber Dana</label>
            <div className="flex flex-wrap gap-2">
              {fundSources.map((fs) => {
                const active = fundSourceId === fs.id;
                const Icon =
                  fs.type === 'joint'
                    ? Wallet
                    : fs.type === 'family'
                      ? Users
                      : User;
                return (
                  <button
                    key={fs.id}
                    type="button"
                    onClick={() => setFundSourceId(fs.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
                      active
                        ? 'bg-[#D6E6DC] border-[#355847] text-[#1E352B] font-semibold'
                        : 'bg-[#F3EDE2] border-transparent text-[#355847]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {fs.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Status Bayar */}
          <div>
            <label className="block text-xs font-semibold text-[#1E352B] mb-1.5">Status Bayar</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPaymentStatus('paid')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border ${
                  paymentStatus === 'paid'
                    ? 'bg-[#D6E6DC] border-[#355847] text-[#1E352B] font-semibold'
                    : 'bg-[#F3EDE2] border-transparent text-[#355847]'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                Lunas
              </button>
              <button
                type="button"
                onClick={() => setPaymentStatus('pending')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border ${
                  paymentStatus === 'pending'
                    ? 'bg-[#F6E6C9] border-[#C8A25F] text-[#785312] font-semibold'
                    : 'bg-[#F3EDE2] border-transparent text-[#355847]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                Menunggu
              </button>
            </div>
          </div>

          {/* Lampiran Struk */}
          <label className="flex items-center justify-center gap-2 w-full rounded-2xl bg-white border border-[#C9C1B2] py-3 px-4 text-sm font-semibold text-[#1E352B] cursor-pointer hover:bg-[#F7F3EA]">
            <Paperclip className="w-4 h-4 text-[#355847]" />
            <span>
              {receiptFile
                ? receiptFile.name
                : isOnline
                  ? 'Lampiran Struk (Opsional)'
                  : 'Mode Offline: Lampiran tersedia saat online'}
            </span>
            <input
              type="file"
              accept="image/*,application/pdf"
              disabled={!isOnline}
              className="hidden"
              onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
            />
          </label>

          {/* Submit */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-2xl bg-[#355847] hover:bg-[#2A4638] disabled:opacity-60 text-white font-semibold text-base shadow-md shadow-[#355847]/20 transition-all"
          >
            {submitting ? 'Menyimpan...' : 'Simpan Transaksi'}
          </button>
        </form>
      </div>
    </div>
  );
}
