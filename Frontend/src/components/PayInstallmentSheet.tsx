import React, { useEffect, useState } from 'react';
import { Paperclip, X } from 'lucide-react';
import { api } from '../lib/api';
import { formatRupiah } from '../lib/format';
import { useApp } from '../context/AppContext';
import type { FundSource } from '../types/api';

export interface InstallmentToPay {
  id: string;
  title: string;
  vendorName?: string;
  plannedAmount: number;
}

export function PayInstallmentSheet({
  installment,
  onClose,
  onSuccess,
}: {
  installment: InstallmentToPay | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { showToast, bumpSyncVersion } = useApp();
  const [fundSources, setFundSources] = useState<FundSource[]>([]);
  const [fundSourceId, setFundSourceId] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [paidDate, setPaidDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!installment) return;
    setAmountInput(String(installment.plannedAmount));
    setPaidDate(new Date().toISOString().slice(0, 10));
    setNotes('');
    setReceiptFile(null);

    api.fundSources
      .list()
      .then((wallets) => {
        setFundSources(wallets);
        if (wallets.length > 0) setFundSourceId(wallets[0].id);
      })
      .catch(() => {});
  }, [installment]);

  if (!installment) return null;

  const actualAmount = Number(amountInput.replace(/\D/g, '')) || 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fundSourceId) {
      showToast('Pilih sumber dana pembayaran', 'error');
      return;
    }
    if (actualAmount <= 0) {
      showToast('Nominal aktual harus lebih dari 0', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await api.installments.pay(installment.id, {
        fundSourceId,
        actualAmount,
        paidAt: new Date(`${paidDate}T12:00:00`).toISOString(),
        notes: notes.trim() || undefined,
        receiptFile,
      });
      bumpSyncVersion();
      showToast(`"${installment.title}" ditandai lunas!`, 'success');
      onSuccess();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memproses pembayaran', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1E352B]/40 backdrop-blur-[2px]">
      <div className="w-full max-w-[430px] bg-[#FAF7F2] rounded-t-[28px] shadow-2xl max-h-[90dvh] overflow-y-auto px-5 pt-3 pb-7">
        <div className="w-11 h-1.5 bg-[#D8D2C5] rounded-full mx-auto mb-3" />
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-lg font-bold text-[#1E352B]">Tandai Lunas</h3>
            <p className="text-xs text-[#64746B]">
              {installment.vendorName ? `${installment.vendorName} • ` : ''}
              {installment.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#EFE7D6] flex items-center justify-center text-[#355847]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#1E352B] mb-1">
              Nominal Aktual Dibayar
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={actualAmount > 0 ? new Intl.NumberFormat('id-ID').format(actualAmount) : ''}
              onChange={(e) => setAmountInput(e.target.value.replace(/\D/g, ''))}
              className="w-full rounded-2xl bg-white border border-[#E2DACB] px-4 py-3 text-base font-bold text-[#1E352B] tabular-nums"
            />
            <p className="text-[11px] text-[#64746B] mt-1">
              Rencana awal: {formatRupiah(installment.plannedAmount)}
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E352B] mb-1">
              Tanggal Pembayaran
            </label>
            <input
              type="date"
              value={paidDate}
              onChange={(e) => setPaidDate(e.target.value)}
              className="w-full rounded-2xl bg-white border border-[#E2DACB] px-4 py-2.5 text-sm text-[#1E352B]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E352B] mb-1.5">
              Sumber Dana yang Dipakai
            </label>
            <div className="flex flex-wrap gap-2">
              {fundSources.map((fs) => (
                <button
                  key={fs.id}
                  type="button"
                  onClick={() => setFundSourceId(fs.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-medium border ${
                    fundSourceId === fs.id
                      ? 'bg-[#D6E6DC] border-[#355847] text-[#1E352B] font-semibold'
                      : 'bg-[#F3EDE2] border-transparent text-[#355847]'
                  }`}
                >
                  {fs.name} ({formatRupiah(fs.currentBalance)})
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E352B] mb-1">Catatan (Opsional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Misal: Transfer BCA ke rekening vendor"
              className="w-full rounded-2xl bg-white border border-[#E2DACB] px-4 py-2.5 text-sm text-[#1E352B]"
            />
          </div>

          <label className="flex items-center justify-center gap-2 w-full rounded-2xl bg-white border border-[#C9C1B2] py-2.5 px-4 text-xs font-semibold text-[#1E352B] cursor-pointer">
            <Paperclip className="w-4 h-4 text-[#355847]" />
            <span>{receiptFile ? receiptFile.name : 'Upload Bukti Bayar (Foto / PDF)'}</span>
            <input
              type="file"
              accept="image/*,application/pdf"
              className="hidden"
              onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-2xl bg-[#355847] hover:bg-[#2A4638] text-white font-semibold text-sm shadow-md"
          >
            {submitting ? 'Memproses...' : 'Konfirmasi & Tandai Lunas'}
          </button>
        </form>
      </div>
    </div>
  );
}
