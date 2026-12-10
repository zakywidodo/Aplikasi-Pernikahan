import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  Copy,
  FileText,
  MessageCircle,
  RefreshCw,
  Users,
} from 'lucide-react';
import { MobileLayout } from '../components/MobileLayout';
import { SelectDropdown } from '../components/SelectDropdown';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import type { CurrentWeddingData, ReportSummaryData } from '../types/api';

export function SettingsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast, refreshProfile, bumpSyncVersion } = useApp();

  const [data, setData] = useState<CurrentWeddingData | null>(null);
  const [coupleName, setCoupleName] = useState('');
  const [weddingDate, setWeddingDate] = useState('');
  const [targetBudget, setTargetBudget] = useState('');
  const [dueReminderDays, setDueReminderDays] = useState(3);
  const [partnerActivity, setPartnerActivity] = useState(true);
  const [weeklySummary, setWeeklySummary] = useState(false);

  const [report, setReport] = useState<ReportSummaryData | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadCurrent = useCallback(async () => {
    try {
      const res = await api.weddings.current();
      setData(res);
      setCoupleName(res.wedding.coupleName);
      setWeddingDate(res.wedding.weddingDate ?? '');
      setTargetBudget(String(res.wedding.targetBudget));
      setDueReminderDays(res.wedding.notificationPreferences.dueReminderDays);
      setPartnerActivity(res.wedding.notificationPreferences.partnerActivity);
      setWeeklySummary(res.wedding.notificationPreferences.weeklySummary);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat pengaturan', 'error');
    }
  }, [showToast]);

  const loadReport = useCallback(async () => {
    setLoadingReport(true);
    try {
      const res = await api.reports.summary();
      setReport(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat laporan', 'error');
    } finally {
      setLoadingReport(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadCurrent();
    if (searchParams.get('tab') === 'report') {
      loadReport();
    }
  }, [loadCurrent, loadReport, searchParams]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericBudget = Number(targetBudget.replace(/\D/g, '')) || 0;
    setSaving(true);
    try {
      await api.weddings.updateCurrent({
        coupleName: coupleName.trim(),
        weddingDate: weddingDate || null,
        targetBudget: numericBudget,
        notificationPreferences: {
          dueReminderDays,
          partnerActivity,
          weeklySummary,
        },
      });
      await refreshProfile();
      bumpSyncVersion();
      showToast('Pengaturan pernikahan disimpan!', 'success');
      loadCurrent();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerateInvite = async () => {
    try {
      const res = await api.weddings.regenerateInvite();
      setData((prev) =>
        prev ? { ...prev, wedding: { ...prev.wedding, inviteCode: res.inviteCode } } : prev,
      );
      showToast(`Kode undangan baru: ${res.inviteCode}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat ulang kode', 'error');
    }
  };

  const handleCopy = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(msg, 'success');
    } catch {
      showToast('Salin manual teks di layar', 'info');
    }
  };

  return (
    <MobileLayout>
      <div className="flex items-center gap-3 mb-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="w-8 h-8 rounded-full bg-[#EFE7D6] flex items-center justify-center text-[#355847]"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-xl font-extrabold text-[#1E352B]">Pengaturan Pernikahan</h1>
          <p className="text-xs text-[#64746B]">Kelola target budget, pasangan, dan ekspor laporan.</p>
        </div>
      </div>

      {/* Wedding Info Form */}
      <form onSubmit={handleSave} className="space-y-4 mb-5">
        <div className="bg-white rounded-2xl p-4 border border-[#EAE3D5] space-y-3">
          <div>
            <label className="block text-xs font-bold text-[#1E352B] mb-1">Nama Pasangan</label>
            <input
              type="text"
              value={coupleName}
              onChange={(e) => setCoupleName(e.target.value)}
              className="w-full rounded-xl bg-[#FAF7F2] border border-[#E2DACB] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1E352B] mb-1">
              Tanggal Pernikahan
            </label>
            <input
              type="date"
              value={weddingDate}
              onChange={(e) => setWeddingDate(e.target.value)}
              className="w-full rounded-xl bg-[#FAF7F2] border border-[#E2DACB] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1E352B] mb-1">
              Target Total Budget (Rp)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={targetBudget ? new Intl.NumberFormat('id-ID').format(Number(targetBudget)) : ''}
              onChange={(e) => setTargetBudget(e.target.value.replace(/\D/g, ''))}
              className="w-full rounded-xl bg-[#FAF7F2] border border-[#E2DACB] px-3.5 py-2.5 text-sm font-bold tabular-nums"
            />
          </div>
        </div>

        {/* Notifications */}
        <div className="bg-white rounded-2xl p-4 border border-[#EAE3D5] space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1E352B]">
            <Bell className="w-4 h-4 text-[#355847]" />
            <span>Preferensi Notifikasi</span>
          </div>

          <div className="flex items-center justify-between text-xs gap-3">
            <span className="text-[#64746B]">Pengingat jatuh tempo (H-hari)</span>
            <SelectDropdown
              size="sm"
              align="right"
              className="w-24 shrink-0"
              value={String(dueReminderDays)}
              onChange={(val) => setDueReminderDays(Number(val))}
              options={[
                { value: '1', label: 'H-1' },
                { value: '3', label: 'H-3' },
                { value: '7', label: 'H-7' },
                { value: '14', label: 'H-14' },
              ]}
            />
          </div>

          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-[#64746B]">Notifikasi aktivitas pasangan</span>
            <input
              type="checkbox"
              checked={partnerActivity}
              onChange={(e) => setPartnerActivity(e.target.checked)}
              className="w-4 h-4 accent-[#355847]"
            />
          </label>

          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-[#64746B]">Ringkasan anggaran mingguan</span>
            <input
              type="checkbox"
              checked={weeklySummary}
              onChange={(e) => setWeeklySummary(e.target.checked)}
              className="w-4 h-4 accent-[#355847]"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3 rounded-2xl bg-[#355847] text-white font-semibold text-sm shadow-sm"
        >
          {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
        </button>
      </form>

      {/* Partner Connection */}
      {data && (
        <section className="bg-white rounded-2xl p-4 border border-[#EAE3D5] space-y-3 mb-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1E352B]">
              <Users className="w-4 h-4 text-[#355847]" />
              <span>Koneksi Pasangan</span>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                data.isPartnerConnected
                  ? 'bg-[#E7EFEA] text-[#355847]'
                  : 'bg-[#FFF5DF] text-[#8A6116]'
              }`}
            >
              {data.isPartnerConnected ? '2/2 Terhubung' : '1/2 Menunggu Pasangan'}
            </span>
          </div>

          <div className="space-y-2">
            {data.members.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between bg-[#FAF7F2] rounded-xl px-3 py-2"
              >
                <div className="flex items-center gap-2.5">
                  {m.avatarUrl ? (
                    <img
                      src={m.avatarUrl}
                      alt={m.name}
                      className="w-8 h-8 rounded-full object-cover border border-[#EAE3D5]"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#EFE7D6] flex items-center justify-center text-xs font-bold text-[#355847]">
                      {m.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <p className="text-xs font-bold text-[#1E352B]">{m.name}</p>
                    <p className="text-[11px] text-[#64746B]">
                      {m.label} • {m.email}
                    </p>
                  </div>
                </div>
                <CheckCircle2 className="w-4 h-4 text-[#355847]" />
              </div>
            ))}
          </div>

          <div className="bg-[#FAF7F2] rounded-xl p-3 border border-[#E2DACB] flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] text-[#64746B]">Kode Undangan</p>
              <p className="text-sm font-extrabold tracking-widest text-[#1E352B]">
                {data.wedding.inviteCode}
              </p>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => handleCopy(data.wedding.inviteCode, 'Kode undangan disalin!')}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DCD4C6] text-xs font-semibold text-[#355847] inline-flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" /> Salin
              </button>
              <button
                type="button"
                onClick={handleRegenerateInvite}
                className="p-1.5 rounded-lg bg-white border border-[#DCD4C6] text-[#355847]"
                title="Buat ulang kode"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* WhatsApp Report Export */}
      <section className="bg-white rounded-2xl p-4 border border-[#EAE3D5] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1E352B]">
            <FileText className="w-4 h-4 text-[#355847]" />
            <span>Ekspor Laporan Budget (WhatsApp)</span>
          </div>
          <button
            type="button"
            onClick={loadReport}
            className="text-xs font-semibold text-[#355847] underline"
          >
            {loadingReport ? 'Memuat...' : report ? 'Perbarui' : 'Buat Laporan'}
          </button>
        </div>

        {report ? (
          <div className="space-y-2.5">
            <pre className="whitespace-pre-wrap text-[11px] bg-[#FAF7F2] border border-[#E2DACB] rounded-xl p-3 text-[#1E352B] font-sans leading-relaxed max-h-60 overflow-y-auto">
              {report.whatsappText}
            </pre>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleCopy(report.whatsappText, 'Laporan disalin ke clipboard!')}
                className="py-2.5 rounded-xl bg-[#EFE7D6] text-[#355847] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" /> Salin Teks
              </button>
              <button
                type="button"
                onClick={() =>
                  window.open(
                    `https://wa.me/?text=${encodeURIComponent(report.whatsappText)}`,
                    '_blank',
                  )
                }
                className="py-2.5 rounded-xl bg-[#355847] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" /> Kirim WhatsApp
              </button>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#64746B]">
            Klik <strong>Buat Laporan</strong> untuk menghasilkan ringkasan anggaran siap kirim ke WhatsApp pasangan atau keluarga.
          </p>
        )}
      </section>
    </MobileLayout>
  );
}
