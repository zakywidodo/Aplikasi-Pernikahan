import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Paperclip,
  Plus,
  Store,
  X,
} from 'lucide-react';
import { MobileLayout } from '../components/MobileLayout';
import { PayInstallmentSheet, InstallmentToPay } from '../components/PayInstallmentSheet';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { formatDueBadge, formatRupiah } from '../lib/format';
import { getCachedData, setCachedData } from '../lib/offlineDb';
import type { BudgetCategory, VendorDetailData, VendorSummary } from '../types/api';

type FilterTab = 'all' | 'due' | 'low';

export function BudgetPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialFilter = (searchParams.get('filter') as FilterTab) || 'all';
  const { hideAmounts, syncVersion, showToast } = useApp();

  const [filter, setFilter] = useState<FilterTab>(initialFilter);
  const [categories, setCategories] = useState<BudgetCategory[]>([]);
  const [vendors, setVendors] = useState<VendorSummary[]>([]);
  const [expandedVendorId, setExpandedVendorId] = useState<string | null>(null);
  const [expandedDetail, setExpandedDetail] = useState<VendorDetailData | null>(null);
  const [payingInstallment, setPayingInstallment] = useState<InstallmentToPay | null>(null);

  const [showAddCategory, setShowAddCategory] = useState(false);
  const [catName, setCatName] = useState('');
  const [catAlloc, setCatAlloc] = useState('');

  const [showAddVendor, setShowAddVendor] = useState(false);
  const [vendorCategoryId, setVendorCategoryId] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [vendorContract, setVendorContract] = useState('');
  const [vendorContact, setVendorContact] = useState('');
  const [dpAmount, setDpAmount] = useState('');
  const [dpDueDate, setDpDueDate] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [cats, vends] = await Promise.all([api.categories.list(), api.vendors.list()]);
      setCategories(cats);
      setVendors(vends);
      setCachedData('categories', cats);
      setCachedData('vendors', vends);
      if (cats.length > 0 && !vendorCategoryId) setVendorCategoryId(cats[0].id);
    } catch {
      const cachedCats = await getCachedData<BudgetCategory[]>('categories');
      const cachedVends = await getCachedData<VendorSummary[]>('vendors');
      if (cachedCats) setCategories(cachedCats);
      if (cachedVends) setVendors(cachedVends);
    }
  }, [vendorCategoryId]);

  useEffect(() => {
    loadData();
  }, [loadData, syncVersion]);

  const handleToggleVendor = async (vendorId: string) => {
    if (expandedVendorId === vendorId) {
      setExpandedVendorId(null);
      setExpandedDetail(null);
      return;
    }
    setExpandedVendorId(vendorId);
    try {
      const detail = await api.vendors.detail(vendorId);
      setExpandedDetail(detail);
    } catch {
      setExpandedDetail(null);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const allocatedAmount = Number(catAlloc.replace(/\D/g, '')) || 0;
    if (!catName.trim()) {
      showToast('Nama pos anggaran wajib diisi', 'error');
      return;
    }
    try {
      await api.categories.create({ name: catName.trim(), allocatedAmount });
      setShowAddCategory(false);
      setCatName('');
      setCatAlloc('');
      showToast('Pos anggaran ditambahkan', 'success');
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambah kategori', 'error');
    }
  };

  const handleCreateVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    const contractAmount = Number(vendorContract.replace(/\D/g, '')) || 0;
    const dp = Number(dpAmount.replace(/\D/g, '')) || 0;
    if (!vendorCategoryId || !vendorName.trim()) {
      showToast('Pilih kategori dan isi nama vendor', 'error');
      return;
    }
    const installments: Array<{ title: string; plannedAmount: number; dueDate?: string | null }> = [];
    if (dp > 0) {
      installments.push({ title: 'DP 1', plannedAmount: dp, dueDate: dpDueDate || null });
      if (contractAmount > dp) {
        installments.push({ title: 'Pelunasan', plannedAmount: contractAmount - dp, dueDate: null });
      }
    } else if (contractAmount > 0) {
      installments.push({ title: 'Pelunasan', plannedAmount: contractAmount, dueDate: dpDueDate || null });
    }

    try {
      await api.vendors.create({
        categoryId: vendorCategoryId,
        name: vendorName.trim(),
        contactName: vendorContact.trim() || null,
        contractAmount,
        installments,
      });
      setShowAddVendor(false);
      setVendorName('');
      setVendorContract('');
      setVendorContact('');
      setDpAmount('');
      setDpDueDate('');
      showToast('Vendor & termin berhasil dibuat', 'success');
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambah vendor', 'error');
    }
  };

  const totalAllocated = categories.reduce((s, c) => s + c.allocatedAmount, 0);
  const totalUsed = categories.reduce((s, c) => s + c.paidAmount + c.pendingInstallments, 0);

  const filteredCategories = categories.filter((c) => {
    const used = c.paidAmount + c.pendingInstallments;
    if (filter === 'due') return c.pendingInstallments > 0;
    if (filter === 'low') return c.allocatedAmount > 0 && used / c.allocatedAmount >= 0.8;
    return true;
  });

  return (
    <MobileLayout>
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <h1 className="text-[22px] font-extrabold text-[#1E352B]">Anggaran & Vendor</h1>
          <p className="text-xs text-[#64746B] mt-0.5 tabular-nums">
            Terpakai {formatRupiah(totalUsed, hideAmounts)} dari alokasi{' '}
            {formatRupiah(totalAllocated, hideAmounts)}
          </p>
        </div>

        <div className="flex gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowAddCategory(true)}
            className="px-2.5 py-1.5 rounded-xl bg-white border border-[#DCD4C6] text-xs font-semibold text-[#355847] inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Pos
          </button>
          <button
            type="button"
            onClick={() => setShowAddVendor(true)}
            className="px-2.5 py-1.5 rounded-xl bg-[#355847] text-xs font-semibold text-white inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Vendor
          </button>
        </div>
      </div>

      {/* Filter Chips */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-3">
        {(
          [
            { id: 'all', label: 'Semua Pos' },
            { id: 'due', label: 'Ada Jatuh Tempo' },
            { id: 'low', label: 'Hampir Habis' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setFilter(tab.id);
              setSearchParams(tab.id === 'all' ? {} : { filter: tab.id });
            }}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold shrink-0 transition-all ${
              filter === tab.id
                ? 'bg-[#355847] text-white'
                : 'bg-[#EFE7D6] text-[#355847]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Category Cards */}
      <div className="space-y-2.5 mb-5">
        {filteredCategories.map((cat) => {
          const used = cat.paidAmount + cat.pendingInstallments;
          const pct = cat.allocatedAmount > 0 ? Math.round((used / cat.allocatedAmount) * 100) : 0;
          const isOver = cat.allocatedAmount > 0 && used > cat.allocatedAmount;
          const overAmt = used - cat.allocatedAmount;

          return (
            <div
              key={cat.id}
              className="bg-white rounded-2xl p-3.5 border border-[#EAE3D5] shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#1E352B] truncate">{cat.name}</h3>
                    {isOver ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FDECEB] text-[10px] font-bold text-[#B42318] shrink-0">
                        <AlertCircle className="w-3 h-3" />
                        Lewat {formatRupiah(overAmt, hideAmounts)}
                      </span>
                    ) : cat.pendingInstallments > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFE7D6] text-[10px] font-semibold text-[#6E5625] shrink-0">
                        <Clock className="w-3 h-3" />
                        Cicilan aktif
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-[#64746B] mt-0.5 tabular-nums">
                    {formatRupiah(used, hideAmounts)} / {formatRupiah(cat.allocatedAmount, hideAmounts)}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <div className="flex-1 h-2 bg-[#EFE7D6] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${isOver ? 'bg-[#D9534F]' : 'bg-[#355847]'}`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-[#1E352B] tabular-nums w-9 text-right">
                      {pct}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Vendor List with Accordion Installments */}
      <h2 className="text-base font-bold text-[#1E352B] mb-2.5">Daftar Vendor & Termin</h2>
      {vendors.length === 0 ? (
        <div className="bg-white rounded-2xl p-5 border border-[#EAE3D5] text-center text-xs text-[#64746B]">
          Belum ada vendor terdaftar. Ketuk <strong>+ Vendor</strong> di kanan atas untuk menambah vendor dan memecah termin pembayaran.
        </div>
      ) : (
        <div className="space-y-3">
          {vendors.map((v) => {
            const isExpanded = expandedVendorId === v.id;
            return (
              <div
                key={v.id}
                className="bg-white rounded-2xl border border-[#EAE3D5] shadow-xs overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => handleToggleVendor(v.id)}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-[#E7EFEA] flex items-center justify-center text-[#355847] shrink-0">
                      <Store className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1E352B] truncate">{v.name}</p>
                      <p className="text-xs text-[#64746B] tabular-nums">
                        Total {formatRupiah(v.contractAmount, hideAmounts)} • {v.categoryName}
                      </p>
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-[#64746B] transition-transform shrink-0 ${
                      isExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-1 border-t border-[#F0E9DC]">
                    <div className="flex items-center justify-between mb-2.5">
                      <p className="text-xs font-bold text-[#1E352B]">Termin Pembayaran</p>
                      <Link
                        to={`/budget/vendors/${v.id}`}
                        className="inline-flex items-center text-xs font-semibold text-[#355847]"
                      >
                        Detail Vendor <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    {expandedDetail && expandedDetail.vendor.id === v.id ? (
                      expandedDetail.installments.length > 0 ? (
                        <div className="space-y-2">
                          {expandedDetail.installments.map((inst) => (
                            <div
                              key={inst.id}
                              className="flex items-center justify-between gap-2 py-2 border-b last:border-b-0 border-[#F4EFE4]"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {inst.status === 'paid' ? (
                                  <CheckCircle2 className="w-5 h-5 text-[#355847] shrink-0" />
                                ) : (
                                  <Clock className="w-5 h-5 text-[#C8A25F] shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-[#1E352B] truncate">
                                    {inst.title}
                                  </p>
                                  <p className="text-[11px] text-[#64746B]">
                                    {inst.status === 'paid'
                                      ? 'Lunas'
                                      : inst.isOverdue
                                        ? `Jatuh Tempo (${formatDueBadge(inst.daysUntilDue)})`
                                        : `Menunggu${inst.dueDate ? ` • ${inst.dueDate}` : ''}`}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {inst.receiptUrl && (
                                  <a
                                    href={inst.receiptUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    title="Lihat bukti bayar"
                                    className="p-1.5 rounded-lg bg-[#EFE7D6] text-[#355847]"
                                  >
                                    <Paperclip className="w-3.5 h-3.5" />
                                  </a>
                                )}
                                <span className="text-xs font-bold text-[#1E352B] tabular-nums">
                                  {formatRupiah(
                                    inst.actualAmount ?? inst.plannedAmount,
                                    hideAmounts,
                                  )}
                                </span>
                                {inst.status === 'pending' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPayingInstallment({
                                        id: inst.id,
                                        title: inst.title,
                                        vendorName: v.name,
                                        plannedAmount: inst.plannedAmount,
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-[#355847] text-white text-[11px] font-semibold"
                                  >
                                    Bayar
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-[#64746B] py-2">
                          Belum ada termin. Buka Detail Vendor untuk menambahkan termin.
                        </p>
                      )
                    ) : (
                      <p className="text-xs text-[#64746B] py-2">Memuat rincian termin...</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Category Modal */}
      {showAddCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E352B]/40 px-4">
          <div className="w-full max-w-[380px] bg-[#FAF7F2] rounded-3xl p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-[#1E352B]">Tambah Pos Anggaran</h3>
              <button
                type="button"
                onClick={() => setShowAddCategory(false)}
                className="w-7 h-7 rounded-full bg-[#EFE7D6] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateCategory} className="space-y-3">
              <input
                type="text"
                placeholder="Nama Pos (misal: MC & Hiburan)"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#E2DACB] px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                inputMode="numeric"
                placeholder="Alokasi Budget (Rp)"
                value={catAlloc ? new Intl.NumberFormat('id-ID').format(Number(catAlloc)) : ''}
                onChange={(e) => setCatAlloc(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-xl bg-white border border-[#E2DACB] px-3.5 py-2.5 text-sm tabular-nums"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#355847] text-white text-sm font-semibold"
              >
                Simpan Pos Anggaran
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add Vendor Modal */}
      {showAddVendor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E352B]/40 px-4">
          <div className="w-full max-w-[390px] bg-[#FAF7F2] rounded-3xl p-5 shadow-2xl max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-[#1E352B]">Tambah Vendor Baru</h3>
              <button
                type="button"
                onClick={() => setShowAddVendor(false)}
                className="w-7 h-7 rounded-full bg-[#EFE7D6] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateVendor} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Kategori Anggaran</label>
                <select
                  value={vendorCategoryId}
                  onChange={(e) => setVendorCategoryId(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#E2DACB] px-3 py-2.5 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                placeholder="Nama Vendor (misal: Catering Berkah)"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#E2DACB] px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                placeholder="Nama Kontak / PIC (Opsional)"
                value={vendorContact}
                onChange={(e) => setVendorContact(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#E2DACB] px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                inputMode="numeric"
                placeholder="Total Nilai Kontrak (Rp)"
                value={
                  vendorContract
                    ? new Intl.NumberFormat('id-ID').format(Number(vendorContract))
                    : ''
                }
                onChange={(e) => setVendorContract(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-xl bg-white border border-[#E2DACB] px-3.5 py-2.5 text-sm tabular-nums"
              />
              <div className="bg-white rounded-2xl p-3 border border-[#EAE3D5] space-y-2">
                <p className="text-xs font-bold text-[#1E352B]">Pecah Termin Awal (Opsional)</p>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Nominal DP 1 (Rp)"
                  value={dpAmount ? new Intl.NumberFormat('id-ID').format(Number(dpAmount)) : ''}
                  onChange={(e) => setDpAmount(e.target.value.replace(/\D/g, ''))}
                  className="w-full rounded-xl bg-[#FAF7F2] border border-[#E2DACB] px-3 py-2 text-xs tabular-nums"
                />
                <input
                  type="date"
                  value={dpDueDate}
                  onChange={(e) => setDpDueDate(e.target.value)}
                  className="w-full rounded-xl bg-[#FAF7F2] border border-[#E2DACB] px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#355847] text-white text-sm font-semibold"
              >
                Simpan Vendor
              </button>
            </form>
          </div>
        </div>
      )}

      <PayInstallmentSheet
        installment={payingInstallment}
        onClose={() => setPayingInstallment(null)}
        onSuccess={() => {
          loadData();
          if (expandedVendorId) {
            api.vendors.detail(expandedVendorId).then(setExpandedDetail).catch(() => {});
          }
        }}
      />
    </MobileLayout>
  );
}
