import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Calendar,
  ChevronRight,
  Eye,
  EyeOff,
  Receipt,
  RefreshCw,
} from 'lucide-react';
import { MobileLayout } from '../components/MobileLayout';
import { PayInstallmentSheet, InstallmentToPay } from '../components/PayInstallmentSheet';
import { WeddingRingsBadge } from '../components/WeddingIllustrations';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { formatDueBadge, formatRelativeTimeId, formatRupiah } from '../lib/format';
import { getCachedData, setCachedData } from '../lib/offlineDb';
import type { DashboardData } from '../types/api';

export function DashboardPage() {
  const {
    isOnline,
    offlineQueue,
    isSyncing,
    syncOfflineQueue,
    hideAmounts,
    setHideAmounts,
    syncVersion,
  } = useApp();

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [payingInstallment, setPayingInstallment] = useState<InstallmentToPay | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.weddings.dashboard();
      setData(res);
      setCachedData('dashboard', res);
    } catch {
      const cached = await getCachedData<DashboardData>('dashboard');
      if (cached) setData(cached);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, syncVersion]);

  const summary = data?.budgetSummary;
  const target = summary?.targetBudget ?? 0;
  const paid = summary?.totalPaidExpense ?? 0;
  const committedPending = (summary?.totalPendingInstallments ?? 0) + (summary?.totalPendingDirectExpense ?? 0);
  const safeRemaining = summary?.safeRemainingBudget ?? 0;

  const paidPct = target > 0 ? Math.min(100, Math.round((paid / target) * 100)) : 0;
  const pendingPct =
    target > 0 ? Math.min(100 - paidPct, Math.round((committedPending / target) * 100)) : 0;
  const remainingPct = Math.max(0, 100 - paidPct - pendingPct);

  return (
    <MobileLayout>
      {/* Top Header */}
      <header className="flex items-start justify-between gap-2 mb-4">
        <div>
          <h1 className="text-[22px] font-extrabold text-[#1E352B] leading-tight">
            {data?.wedding.coupleName ?? 'Memuat...'}
          </h1>
          <p className="text-xs text-[#64746B] mt-0.5">Menuju hari bahagia bersama</p>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EFE7D6] text-[11px] font-semibold text-[#1E352B]">
              <Calendar className="w-3.5 h-3.5 text-[#355847]" />
              <span>
                {data?.countdownDays !== null && data?.countdownDays !== undefined
                  ? data.countdownDays >= 0
                    ? `${data.countdownDays} Hari Lagi`
                    : 'Hari-H Terlewati'
                  : 'Atur Tanggal'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setHideAmounts((h) => !h)}
              aria-label="Sembunyikan atau tampilkan nominal"
              className="w-8 h-8 rounded-full bg-[#EFE7D6] flex items-center justify-center text-[#355847]"
            >
              {hideAmounts ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (offlineQueue.length > 0 && isOnline) syncOfflineQueue();
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${
              !isOnline
                ? 'bg-[#FDECEB] text-[#B42318]'
                : offlineQueue.length > 0
                  ? 'bg-[#FFF5DF] text-[#8A6116]'
                  : 'bg-[#F1ECE2] text-[#355847]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                !isOnline
                  ? 'bg-[#D9534F]'
                  : offlineQueue.length > 0
                    ? 'bg-[#C8A25F]'
                    : 'bg-[#355847]'
              }`}
            />
            <span>
              {!isOnline
                ? `Mode Offline (${offlineQueue.length} antrean)`
                : offlineQueue.length > 0
                  ? isSyncing
                    ? 'Menyinkronkan...'
                    : `${offlineQueue.length} Antrean • Ketuk Sync`
                  : 'Mode Online • Tersinkron'}
            </span>
            {offlineQueue.length > 0 && isOnline && (
              <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
            )}
          </button>
        </div>
      </header>

      {/* Hero Budget Card */}
      <section className="bg-white rounded-[26px] p-4 border border-[#EAE3D5] shadow-sm mb-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-[#64746B]">Sisa Budget Aman:</p>
            <p
              className={`text-[28px] font-extrabold tracking-tight tabular-nums mt-0.5 ${
                safeRemaining < 0 ? 'text-[#D9534F]' : 'text-[#1E352B]'
              }`}
            >
              {loading ? 'Rp ...' : formatRupiah(safeRemaining, hideAmounts)}
            </p>
            <p className="text-xs text-[#64746B] mt-0.5 tabular-nums">
              Total budget {formatRupiah(target, hideAmounts)}
            </p>
          </div>
          <WeddingRingsBadge className="w-24 h-20 shrink-0 -mr-1 -mt-1" />
        </div>

        {/* Stacked Progress Bar */}
        <div className="h-3 w-full rounded-full bg-[#EFE7D6] overflow-hidden flex mt-3">
          <div
            className="h-full bg-[#355847] transition-all"
            style={{ width: `${paidPct}%` }}
          />
          <div
            className="h-full bg-[#C8A25F] transition-all"
            style={{ width: `${pendingPct}%` }}
          />
        </div>

        <div className="grid grid-cols-3 gap-2 mt-3.5 text-[11px]">
          <div>
            <div className="flex items-center gap-1.5 font-medium text-[#1E352B]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#355847] shrink-0" />
              <span className="truncate">Terbayar</span>
            </div>
            <p className="font-bold text-[#1E352B] mt-1 tabular-nums">
              {formatRupiah(paid, hideAmounts)}
            </p>
            <p className="text-[#64746B]">({paidPct}%)</p>
          </div>

          <div>
            <div className="flex items-center gap-1.5 font-medium text-[#1E352B]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C8A25F] shrink-0" />
              <span className="truncate">Komitmen DP</span>
            </div>
            <p className="font-bold text-[#1E352B] mt-1 tabular-nums">
              {formatRupiah(committedPending, hideAmounts)}
            </p>
            <p className="text-[#64746B]">({pendingPct}%)</p>
          </div>

          <div>
            <div className="flex items-center gap-1.5 font-medium text-[#1E352B]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EFE7D6] shrink-0" />
              <span className="truncate">Tersedia</span>
            </div>
            <p className="font-bold text-[#1E352B] mt-1 tabular-nums">
              {formatRupiah(safeRemaining, hideAmounts)}
            </p>
            <p className="text-[#64746B]">({remainingPct}%)</p>
          </div>
        </div>
      </section>

      {/* Jatuh Tempo Terdekat */}
      <section className="mb-5">
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="text-base font-bold text-[#1E352B]">Jatuh Tempo Terdekat</h2>
          <Link
            to="/budget?filter=due"
            className="inline-flex items-center text-xs font-semibold text-[#355847]"
          >
            Lihat Semua <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {data?.upcomingInstallments && data.upcomingInstallments.length > 0 ? (
          <div className="space-y-2.5">
            {data.upcomingInstallments.slice(0, 3).map((inst) => (
              <div
                key={inst.id}
                className="bg-white rounded-2xl p-3.5 border border-[#EAE3D5] shadow-xs flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-[#EFE7D6] flex items-center justify-center text-[#355847] shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1E352B] truncate">
                      {inst.title} {inst.vendorName}
                    </p>
                    <p className="text-xs font-semibold text-[#64746B] tabular-nums">
                      {formatRupiah(inst.plannedAmount, hideAmounts)}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                        inst.isOverdue
                          ? 'bg-[#FDECEB] text-[#B42318]'
                          : 'bg-[#EFE7D6] text-[#6E5625]'
                      }`}
                    >
                      <Calendar className="w-3 h-3" />
                      {formatDueBadge(inst.daysUntilDue)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setPayingInstallment({
                      id: inst.id,
                      title: inst.title,
                      vendorName: inst.vendorName,
                      plannedAmount: inst.plannedAmount,
                    })
                  }
                  className="shrink-0 px-3 py-2 rounded-xl border border-[#C6CFC9] bg-white hover:bg-[#E7EFEA] text-xs font-semibold text-[#355847]"
                >
                  Tandai Lunas
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl p-4 border border-[#EAE3D5] text-center text-xs text-[#64746B]">
            Belum ada tagihan termin jatuh tempo. Tambah vendor di menu Anggaran.
          </div>
        )}
      </section>

      {/* Aktivitas Pasangan */}
      <section>
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="text-base font-bold text-[#1E352B]">Aktivitas Pasangan</h2>
          <Link
            to="/transactions"
            className="inline-flex items-center text-xs font-semibold text-[#355847]"
          >
            Lihat Semua <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {data?.recentActivities && data.recentActivities.length > 0 ? (
          <div className="bg-white rounded-2xl border border-[#EAE3D5] divide-y divide-[#F0E9DC]">
            {data.recentActivities.slice(0, 5).map((act) => (
              <div key={act.id} className="p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#EFE7D6] flex items-center justify-center text-xs font-extrabold text-[#355847] shrink-0">
                    {act.creatorName.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1E352B] truncate">
                      {act.creatorName.split(' ')[0]}{' '}
                      {act.type === 'income' ? 'menambah' : 'mencatat'}{' '}
                      <span className="tabular-nums">{formatRupiah(act.amount, hideAmounts)}</span>
                    </p>
                    <p className="text-[11px] text-[#64746B] truncate">
                      {act.title} • {act.fundSourceName}
                    </p>
                  </div>
                </div>

                <span className="text-[10px] text-[#64746B] shrink-0">
                  {formatRelativeTimeId(act.transactionDate)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl p-4 border border-[#EAE3D5] text-center text-xs text-[#64746B] flex flex-col items-center gap-1.5">
            <Receipt className="w-5 h-5 text-[#9AA59F]" />
            <span>Belum ada transaksi tercatat. Ketuk tombol + di bawah untuk mulai mencatat.</span>
          </div>
        )}
      </section>

      <PayInstallmentSheet
        installment={payingInstallment}
        onClose={() => setPayingInstallment(null)}
        onSuccess={loadDashboard}
      />
    </MobileLayout>
  );
}
