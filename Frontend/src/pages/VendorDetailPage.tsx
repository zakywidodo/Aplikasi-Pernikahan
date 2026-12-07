import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Paperclip,
  Phone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { MobileLayout } from '../components/MobileLayout';
import { PayInstallmentSheet, InstallmentToPay } from '../components/PayInstallmentSheet';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { formatDateId, formatDueBadge, formatRupiah } from '../lib/format';
import type { VendorDetailData } from '../types/api';

export function VendorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hideAmounts, showToast, syncVersion } = useApp();

  const [detail, setDetail] = useState<VendorDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [payingInstallment, setPayingInstallment] = useState<InstallmentToPay | null>(null);

  const [showAddInst, setShowAddInst] = useState(false);
  const [instTitle, setInstTitle] = useState('');
  const [instAmount, setInstAmount] = useState('');
  const [instDue, setInstDue] = useState('');

  const loadDetail = useCallback(async () => {
    if (!id) return;
    try {
      const res = await api.vendors.detail(id);
      setDetail(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Vendor tidak ditemukan', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail, syncVersion]);

  const handleAddInstallment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    const plannedAmount = Number(instAmount.replace(/\D/g, '')) || 0;
    if (!instTitle.trim() || plannedAmount <= 0) {
      showToast('Judul termin dan nominal wajib diisi', 'error');
      return;
    }
    try {
      await api.installments.create({
        vendorId: id,
        title: instTitle.trim(),
        plannedAmount,
        dueDate: instDue || null,
      });
      setShowAddInst(false);
      setInstTitle('');
      setInstAmount('');
      setInstDue('');
      showToast('Termin pembayaran ditambahkan', 'success');
      loadDetail();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambah termin', 'error');
    }
  };

  const handleDeleteInstallment = async (instId: string) => {
    try {
      await api.installments.delete(instId);
      showToast('Termin dihapus', 'success');
      loadDetail();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus termin', 'error');
    }
  };

  const handleDeleteVendor = async () => {
    if (!id) return;
    if (!window.confirm('Hapus vendor ini beserta termin yang belum dibayar?')) return;
    try {
      await api.vendors.delete(id, true);
      showToast('Vendor berhasil dihapus', 'success');
      navigate('/budget', { replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus vendor', 'error');
    }
  };

  const v = detail?.vendor;
  const pct =
    v && v.contractAmount > 0 ? Math.min(100, Math.round((v.paidAmount / v.contractAmount) * 100)) : 0;

  return (
    <MobileLayout>
      <div className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={() => navigate('/budget')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#355847]"
        >
          <ArrowLeft className="w-4 h-4" /> Kembali
        </button>

        {v && (
          <button
            type="button"
            onClick={handleDeleteVendor}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#B42318]"
          >
            <Trash2 className="w-3.5 h-3.5" /> Hapus Vendor
          </button>
        )}
      </div>

      {loading || !v ? (
        <div className="bg-white rounded-2xl p-6 text-center text-xs text-[#64746B]">
          Memuat detail vendor...
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl p-4 border border-[#EAE3D5] shadow-xs">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#EFE7D6] text-[11px] font-semibold text-[#355847] mb-1.5">
              {v.categoryName}
            </span>
            <h1 className="text-xl font-extrabold text-[#1E352B]">{v.name}</h1>
            {(v.contactName || v.contactPhone) && (
              <p className="text-xs text-[#64746B] mt-1 inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5" />
                {[v.contactName, v.contactPhone].filter(Boolean).join(' • ')}
              </p>
            )}
            {v.notes && <p className="text-xs text-[#64746B] mt-2">{v.notes}</p>}

            <div className="mt-4 pt-3 border-t border-[#F0E9DC]">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#64746B]">Total Kontrak</span>
                <span className="font-bold text-[#1E352B] tabular-nums">
                  {formatRupiah(v.contractAmount, hideAmounts)}
                </span>
              </div>
              <div className="h-2.5 bg-[#EFE7D6] rounded-full overflow-hidden mb-2">
                <div className="h-full bg-[#355847] rounded-full" style={{ width: `${pct}%` }} />
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-[#355847] font-semibold tabular-nums">
                  Terbayar: {formatRupiah(v.paidAmount, hideAmounts)} ({pct}%)
                </span>
                <span className="text-[#64746B] tabular-nums">
                  Sisa: {formatRupiah(v.remainingContract, hideAmounts)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#1E352B]">Termin Pembayaran</h2>
            <button
              type="button"
              onClick={() => setShowAddInst(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#355847] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Termin
            </button>
          </div>

          <div className="space-y-2.5">
            {detail.installments.map((inst) => (
              <div
                key={inst.id}
                className="bg-white rounded-2xl p-3.5 border border-[#EAE3D5] shadow-xs flex items-center justify-between gap-2"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {inst.status === 'paid' ? (
                    <CheckCircle2 className="w-5 h-5 text-[#355847] mt-0.5 shrink-0" />
                  ) : (
                    <Clock
                      className={`w-5 h-5 mt-0.5 shrink-0 ${
                        inst.isOverdue ? 'text-[#D9534F]' : 'text-[#C8A25F]'
                      }`}
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1E352B]">{inst.title}</p>
                    <p className="text-xs font-semibold text-[#355847] tabular-nums">
                      {formatRupiah(inst.actualAmount ?? inst.plannedAmount, hideAmounts)}
                    </p>
                    <p className="text-[11px] text-[#64746B] mt-0.5">
                      {inst.status === 'paid'
                        ? `Lunas ${formatDateId(inst.paidAt)} • ${inst.fundSourceName ?? ''}`
                        : inst.dueDate
                          ? `Jatuh tempo ${formatDateId(inst.dueDate)} (${formatDueBadge(
                              inst.daysUntilDue,
                            )})`
                          : 'Belum ada tanggal jatuh tempo'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {inst.receiptUrl && (
                    <a
                      href={inst.receiptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 rounded-xl bg-[#EFE7D6] text-[#355847]"
                      title="Lihat bukti bayar"
                    >
                      <Paperclip className="w-4 h-4" />
                    </a>
                  )}
                  {inst.status === 'pending' && (
                    <>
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
                        className="px-3 py-1.5 rounded-xl bg-[#355847] text-white text-xs font-semibold"
                      >
                        Tandai Lunas
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteInstallment(inst.id)}
                        className="p-1.5 rounded-xl text-[#B42318] hover:bg-[#FDECEB]"
                        title="Hapus termin"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showAddInst && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E352B]/40 px-4">
          <div className="w-full max-w-[380px] bg-[#FAF7F2] rounded-3xl p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-[#1E352B]">Tambah Termin Cicilan</h3>
              <button
                type="button"
                onClick={() => setShowAddInst(false)}
                className="w-7 h-7 rounded-full bg-[#EFE7D6] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddInstallment} className="space-y-3">
              <input
                type="text"
                placeholder="Nama Termin (misal: DP 2 / Pelunasan)"
                value={instTitle}
                onChange={(e) => setInstTitle(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#E2DACB] px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                inputMode="numeric"
                placeholder="Nominal Rencana (Rp)"
                value={instAmount ? new Intl.NumberFormat('id-ID').format(Number(instAmount)) : ''}
                onChange={(e) => setInstAmount(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-xl bg-white border border-[#E2DACB] px-3.5 py-2.5 text-sm tabular-nums"
              />
              <input
                type="date"
                value={instDue}
                onChange={(e) => setInstDue(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#E2DACB] px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#355847] text-white text-sm font-semibold"
              >
                Simpan Termin
              </button>
            </form>
          </div>
        </div>
      )}

      <PayInstallmentSheet
        installment={payingInstallment}
        onClose={() => setPayingInstallment(null)}
        onSuccess={loadDetail}
      />
    </MobileLayout>
  );
}
