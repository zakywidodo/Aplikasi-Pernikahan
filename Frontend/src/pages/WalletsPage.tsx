import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  FileText,
  Heart,
  PiggyBank,
  Plus,
  Receipt,
  User,
  Users,
  Wallet,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { MobileLayout } from '../components/MobileLayout';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { formatRupiah } from '../lib/format';
import { getCachedData, setCachedData } from '../lib/offlineDb';
import type { FundSource } from '../types/api';

export function WalletsPage() {
  const {
    wedding,
    hideAmounts,
    openQuickTx,
    isOnline,
    offlineQueue,
    syncOfflineQueue,
    syncVersion,
    showToast,
  } = useApp();

  const [wallets, setWallets] = useState<FundSource[]>([]);
  const [showAddWallet, setShowAddWallet] = useState(false);
  const [walletName, setWalletName] = useState('');
  const [walletType, setWalletType] = useState<'joint' | 'groom' | 'bride' | 'family' | 'other'>(
    'other',
  );
  const [walletInitial, setWalletInitial] = useState('');

  const loadWallets = useCallback(async () => {
    try {
      const res = await api.fundSources.list();
      setWallets(res);
      setCachedData('fundSources', res);
    } catch {
      const cached = await getCachedData<FundSource[]>('fundSources');
      if (cached) setWallets(cached);
    }
  }, []);

  useEffect(() => {
    loadWallets();
  }, [loadWallets, syncVersion]);

  const handleAddWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletName.trim()) {
      showToast('Nama kantong dana wajib diisi', 'error');
      return;
    }
    const initialBalance = Number(walletInitial.replace(/\D/g, '')) || 0;
    try {
      await api.fundSources.create({
        name: walletName.trim(),
        type: walletType,
        initialBalance,
      });
      setShowAddWallet(false);
      setWalletName('');
      setWalletInitial('');
      showToast('Kantong dana baru ditambahkan', 'success');
      loadWallets();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambah kantong dana', 'error');
    }
  };

  const totalBalance = wallets.reduce((s, w) => s + w.currentBalance, 0);
  const totalIncome = wallets.reduce((s, w) => s + w.totalIncome, 0);
  const totalExpense = wallets.reduce((s, w) => s + w.totalExpense, 0);

  return (
    <MobileLayout>
      <div className="flex items-start justify-between gap-2 mb-4">
        <div>
          <h1 className="text-[22px] font-extrabold text-[#1E352B]">Kantong Dana</h1>
          <p className="text-xs text-[#64746B] mt-0.5">
            Kelola keuangan bersama untuk hari bahagia kalian.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddWallet(true)}
          className="px-3 py-1.5 rounded-xl bg-white border border-[#DCD4C6] text-xs font-semibold text-[#355847] inline-flex items-center gap-1 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" /> Kantong
        </button>
      </div>

      {/* Summary Card */}
      <div className="bg-white rounded-[24px] p-4 border border-[#EAE3D5] shadow-xs mb-3.5 grid grid-cols-2 gap-3 items-center">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-full bg-[#EFE7D6] flex items-center justify-center text-[#355847] shrink-0">
            <PiggyBank className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-[#64746B]">Total Dana Tersisa</p>
            <p className="text-lg font-extrabold text-[#1E352B] tabular-nums truncate">
              {formatRupiah(totalBalance, hideAmounts)}
            </p>
          </div>
        </div>

        <div className="border-l border-[#F0E9DC] pl-3 space-y-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-[#E7EFEA] flex items-center justify-center text-[#355847] shrink-0">
              <ArrowUp className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] text-[#64746B]">Total Dana Masuk</p>
              <p className="text-xs font-bold text-[#1E352B] tabular-nums truncate">
                {formatRupiah(totalIncome, hideAmounts)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-[#FDECEB] flex items-center justify-center text-[#D9534F] shrink-0">
              <ArrowDown className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] text-[#64746B]">Total Pengeluaran</p>
              <p className="text-xs font-bold text-[#1E352B] tabular-nums truncate">
                {formatRupiah(totalExpense, hideAmounts)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Wallets List */}
      <div className="space-y-2.5 mb-4">
        {wallets.map((w) => {
          const isJoint = w.type === 'joint';
          const Icon =
            w.type === 'family' ? Users : w.type === 'joint' ? Wallet : User;
          const iconBg =
            w.type === 'bride'
              ? 'bg-[#FDECEB] text-[#9A4B49]'
              : w.type === 'groom'
                ? 'bg-[#E7EFEA] text-[#355847]'
                : 'bg-[#EFE7D6] text-[#355847]';

          return (
            <div
              key={w.id}
              className="bg-white rounded-2xl p-3.5 border border-[#EAE3D5] shadow-xs flex items-center justify-between gap-3"
            >
              <Link
                to={`/transactions?fundSourceId=${w.id}`}
                className="flex items-center gap-3 min-w-0 flex-1"
              >
                <div
                  className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${iconBg}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#1E352B] truncate">{w.name}</p>
                  <div className="flex items-center gap-3 mt-0.5 text-[11px] text-[#64746B]">
                    <span>
                      Saldo:{' '}
                      <strong className="text-[#1E352B] tabular-nums">
                        {formatRupiah(w.currentBalance, hideAmounts)}
                      </strong>
                    </span>
                    <span className="tabular-nums">
                      Keluar: {formatRupiah(w.totalExpense, hideAmounts)}
                    </span>
                  </div>
                </div>
              </Link>

              {isJoint ? (
                <button
                  type="button"
                  onClick={() => openQuickTx({ type: 'income', fundSourceId: w.id })}
                  className="px-3 py-2 rounded-xl bg-[#355847] hover:bg-[#2A4638] text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" /> Top Up
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openQuickTx({ type: 'income', fundSourceId: w.id })}
                  className="px-2.5 py-1.5 rounded-xl bg-[#F3EDE2] text-[#355847] text-[11px] font-semibold shrink-0"
                >
                  + Dana
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Couple Sync & Shortcuts */}
      <div className="space-y-2.5">
        <div className="bg-[#EFECE4] rounded-2xl p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-[#355847] shrink-0">
            <Heart className="w-5 h-5 text-[#D9534F]" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#1E352B]">
              {wedding?.coupleName ?? 'Ruang Pernikahan'} • Sinkron Real-Time
            </p>
            <p className="text-[11px] text-[#64746B]">
              Data keuangan selalu terbagi transparan untuk kalian berdua.
            </p>
          </div>
        </div>

        <Link
          to="/transactions"
          className="bg-white rounded-2xl p-3.5 border border-[#EAE3D5] flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#EFE7D6] flex items-center justify-center text-[#355847]">
              <Receipt className="w-5 h-5" />
            </div>
            <span className="text-sm font-semibold text-[#1E352B]">
              Riwayat Transaksi & Pencarian
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-[#64746B]" />
        </Link>

        <Link
          to="/settings?tab=report"
          className="bg-white rounded-2xl p-3.5 border border-[#EAE3D5] flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#EFE7D6] flex items-center justify-center text-[#355847]">
              <FileText className="w-5 h-5" />
            </div>
            <span className="text-sm font-semibold text-[#1E352B]">
              Ekspor Laporan / Ringkasan WA
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-[#64746B]" />
        </Link>

        <div className="bg-white rounded-2xl p-3.5 border border-[#EAE3D5] flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#EFE7D6] flex items-center justify-center text-[#355847]">
              {isOnline ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5 text-[#D9534F]" />}
            </div>
            <div>
              <p className="text-xs font-bold text-[#1E352B]">
                {isOnline ? 'Koneksi Online Aktif' : 'Mode Offline Aktif'}
              </p>
              <p className="text-[11px] text-[#64746B]">
                {offlineQueue.length > 0
                  ? `${offlineQueue.length} transaksi menunggu sinkronisasi`
                  : 'Semua data tersimpan & siap digunakan'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (offlineQueue.length > 0 && isOnline) syncOfflineQueue();
            }}
            className="px-3 py-1.5 rounded-xl bg-[#EFE7D6] text-xs font-semibold text-[#355847]"
          >
            {offlineQueue.length > 0 ? 'Sync' : 'Tersimpan'}
          </button>
        </div>
      </div>

      {/* Add Wallet Modal */}
      {showAddWallet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E352B]/40 px-4">
          <div className="w-full max-w-[380px] bg-[#FAF7F2] rounded-3xl p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-[#1E352B]">Tambah Kantong Dana</h3>
              <button
                type="button"
                onClick={() => setShowAddWallet(false)}
                className="w-7 h-7 rounded-full bg-[#EFE7D6] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddWallet} className="space-y-3">
              <input
                type="text"
                placeholder="Nama Kantong (misal: Rekening BCA Bersama)"
                value={walletName}
                onChange={(e) => setWalletName(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#E2DACB] px-3.5 py-2.5 text-sm"
              />
              <select
                value={walletType}
                onChange={(e) =>
                  setWalletType(
                    e.target.value as 'joint' | 'groom' | 'bride' | 'family' | 'other',
                  )
                }
                className="w-full rounded-xl bg-white border border-[#E2DACB] px-3.5 py-2.5 text-sm"
              >
                <option value="joint">Tabungan Bersama</option>
                <option value="groom">Pihak Pria</option>
                <option value="bride">Pihak Wanita</option>
                <option value="family">Keluarga</option>
                <option value="other">Lainnya</option>
              </select>
              <input
                type="text"
                inputMode="numeric"
                placeholder="Saldo Awal (Rp)"
                value={
                  walletInitial
                    ? new Intl.NumberFormat('id-ID').format(Number(walletInitial))
                    : ''
                }
                onChange={(e) => setWalletInitial(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-xl bg-white border border-[#E2DACB] px-3.5 py-2.5 text-sm tabular-nums"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#355847] text-white text-sm font-semibold"
              >
                Simpan Kantong Dana
              </button>
            </form>
          </div>
        </div>
      )}
    </MobileLayout>
  );
}
