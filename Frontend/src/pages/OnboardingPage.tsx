import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Check, Copy, Link2, LogOut, MessageCircle, Sparkles } from 'lucide-react';
import { WeddingRingsBadge } from '../components/WeddingIllustrations';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';

const TEMPLATE_CHIPS = [
  'Katering',
  'Venue',
  'Dekorasi',
  'MUA & Busana',
  'Dokumentasi',
  'Seserahan',
  'Dana Darurat',
];

export function OnboardingPage() {
  const navigate = useNavigate();
  const { user, refreshProfile, showToast, logout } = useApp();

  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [step, setStep] = useState<1 | 2>(1);
  const [createdInviteCode, setCreatedInviteCode] = useState('');

  // Create Wedding form
  const [coupleName, setCoupleName] = useState('');
  const [weddingDate, setWeddingDate] = useState('');
  const [targetBudgetInput, setTargetBudgetInput] = useState('120000000');
  const [creatorLabel, setCreatorLabel] = useState('Calon Pengantin 1');
  const [useTemplates, setUseTemplates] = useState(true);

  // Join Wedding form
  const [inviteCode, setInviteCode] = useState('');
  const [partnerLabel, setPartnerLabel] = useState('Calon Pengantin 2');
  const [submitting, setSubmitting] = useState(false);

  const numericBudget = Number(targetBudgetInput.replace(/\D/g, '')) || 0;

  const handleCreateWedding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (coupleName.trim().length < 2) {
      showToast('Isi nama panggilan Anda & pasangan', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.weddings.create({
        coupleName: coupleName.trim(),
        weddingDate: weddingDate || null,
        targetBudget: numericBudget,
        creatorLabel: creatorLabel.trim() || 'Calon Pengantin 1',
        useDefaultCategories: useTemplates,
        useDefaultFundSources: true,
      });
      localStorage.setItem('wb_auth_token', res.token);
      setCreatedInviteCode(res.wedding.inviteCode);
      setStep(2);
      showToast('Ruang pernikahan berhasil dibuat!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat ruang pernikahan', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinWedding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) {
      showToast('Masukkan kode undangan dari pasangan', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.weddings.join({
        inviteCode: inviteCode.trim().toUpperCase(),
        partnerLabel: partnerLabel.trim() || 'Calon Pengantin 2',
      });
      localStorage.setItem('wb_auth_token', res.token);
      await refreshProfile();
      showToast('Berhasil terhubung ke ruang pernikahan pasangan!', 'success');
      navigate('/', { replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Kode undangan tidak valid', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(createdInviteCode);
      showToast('Kode undangan disalin!', 'success');
    } catch {
      showToast(`Kode undangan: ${createdInviteCode}`, 'info');
    }
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(
      `Halo sayang! Yuk gabung ke ruang budget pernikahan kita "${coupleName}" di aplikasi Budget Nikah.\n\nMasukkan kode undangan ini: *${createdInviteCode}*`,
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const handleFinishSetup = async () => {
    await refreshProfile();
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-dvh bg-[#F2ECE2]/60 flex justify-center">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#FAF7F2] px-5 py-6 flex flex-col shadow-xl">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-xs font-semibold text-[#64746B]">
              {tab === 'create' ? `Langkah ${step} dari 2` : 'Koneksi Pasangan'}
            </p>
            <div className="w-40 h-1.5 bg-[#E6DFD1] rounded-full mt-1.5 overflow-hidden">
              <div
                className="h-full bg-[#355847] rounded-full transition-all"
                style={{ width: tab === 'create' ? (step === 1 ? '50%' : '100%') : '100%' }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            title="Keluar akun"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64746B] hover:text-[#1E352B]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>

        <div className="flex items-start justify-between mb-4">
          <div className="pr-2">
            <h1 className="text-2xl font-extrabold text-[#1E352B]">
              {step === 2 ? 'Undang Pasangan' : 'Profil Pernikahan'}
            </h1>
            <p className="text-xs text-[#64746B] mt-1 leading-relaxed">
              Halo {user?.name ?? 'Calon Pengantin'}, mulai dengan informasi dasar atau gabung ke ruang pasangan.
            </p>
          </div>
          <WeddingRingsBadge className="w-24 h-18 shrink-0 -mt-2" />
        </div>

        {step === 1 && (
          <div className="grid grid-cols-2 bg-[#EFE7D6] p-1 rounded-2xl mb-4">
            <button
              type="button"
              onClick={() => setTab('create')}
              className={`py-2.5 rounded-xl text-xs font-semibold transition-all ${
                tab === 'create' ? 'bg-[#355847] text-white shadow-sm' : 'text-[#355847]'
              }`}
            >
              Buat Ruang Baru
            </button>
            <button
              type="button"
              onClick={() => setTab('join')}
              className={`py-2.5 rounded-xl text-xs font-semibold transition-all ${
                tab === 'join' ? 'bg-[#355847] text-white shadow-sm' : 'text-[#355847]'
              }`}
            >
              Punya Kode Undangan
            </button>
          </div>
        )}

        {step === 1 && tab === 'create' && (
          <form onSubmit={handleCreateWedding} className="space-y-3.5 flex-1">
            <div className="bg-white rounded-2xl p-4 border border-[#EAE3D5] shadow-xs">
              <label className="block text-xs font-bold text-[#1E352B] mb-2">
                Nama Panggilan Anda & Pasangan
              </label>
              <input
                type="text"
                value={coupleName}
                onChange={(e) => setCoupleName(e.target.value)}
                placeholder="Misal: Raka & Dinda"
                className="w-full rounded-xl bg-[#FAF7F2] border border-[#E2DACB] px-3.5 py-2.5 text-sm text-[#1E352B]"
              />
            </div>

            <div className="bg-white rounded-2xl p-4 border border-[#EAE3D5] shadow-xs">
              <label className="block text-xs font-bold text-[#1E352B] mb-2">
                Tanggal Target Pernikahan
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={weddingDate}
                  onChange={(e) => setWeddingDate(e.target.value)}
                  className="w-full rounded-xl bg-[#FAF7F2] border border-[#E2DACB] px-3.5 py-2.5 text-sm text-[#1E352B]"
                />
                <Calendar className="w-4 h-4 text-[#355847] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-[#EAE3D5] shadow-xs">
              <label className="block text-xs font-bold text-[#1E352B] mb-2">
                Target Total Budget
              </label>
              <div className="relative flex items-center">
                <span className="text-sm font-bold text-[#355847] mr-2">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={
                    numericBudget > 0 ? new Intl.NumberFormat('id-ID').format(numericBudget) : ''
                  }
                  onChange={(e) => setTargetBudgetInput(e.target.value.replace(/\D/g, ''))}
                  className="w-full rounded-xl bg-[#FAF7F2] border border-[#E2DACB] px-3.5 py-2.5 text-sm font-bold text-[#1E352B] tabular-nums"
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-[#EAE3D5] shadow-xs">
              <label className="block text-xs font-bold text-[#1E352B] mb-2">Peran Anda</label>
              <div className="flex flex-wrap gap-2">
                {['Calon Pengantin Pria', 'Calon Pengantin Wanita'].map((lbl) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => setCreatorLabel(lbl)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                      creatorLabel === lbl
                        ? 'bg-[#D6E6DC] border-[#355847] text-[#1E352B] font-semibold'
                        : 'bg-[#FAF7F2] border-[#E2DACB] text-[#64746B]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-[#EAE3D5] shadow-xs">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#1E352B]">
                    Gunakan template kategori otomatis
                  </p>
                  <p className="text-[11px] text-[#64746B] mt-0.5">
                    Menyiapkan pos budget & 4 kantong sumber dana standar pernikahan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUseTemplates((v) => !v)}
                  className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                    useTemplates ? 'bg-[#355847]' : 'bg-[#D8D2C5]'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      useTemplates ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              {useTemplates && (
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {TEMPLATE_CHIPS.map((chip) => (
                    <span
                      key={chip}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5EFE3] text-[11px] font-medium text-[#1E352B]"
                    >
                      <Sparkles className="w-3 h-3 text-[#C8A25F]" />
                      {chip}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-2xl bg-[#355847] hover:bg-[#2A4638] text-white font-semibold text-sm shadow-md"
            >
              {submitting ? 'Menyiapkan Ruang...' : 'Simpan & Lanjut Undang Pasangan'}
            </button>
          </form>
        )}

        {step === 1 && tab === 'join' && (
          <form onSubmit={handleJoinWedding} className="space-y-4">
            <div className="bg-white rounded-2xl p-4 border border-[#EAE3D5] shadow-xs space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#1E352B] mb-1.5">
                  Kode Undangan Pasangan
                </label>
                <div className="relative">
                  <Link2 className="w-4 h-4 text-[#355847] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="Contoh: NKH-NLM2BE"
                    className="w-full rounded-xl bg-[#FAF7F2] border border-[#E2DACB] pl-10 pr-4 py-3 text-sm font-bold tracking-wider uppercase text-[#1E352B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E352B] mb-1.5">Peran Anda</label>
                <div className="flex flex-wrap gap-2">
                  {['Calon Pengantin Wanita', 'Calon Pengantin Pria'].map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setPartnerLabel(lbl)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                        partnerLabel === lbl
                          ? 'bg-[#D6E6DC] border-[#355847] text-[#1E352B] font-semibold'
                          : 'bg-[#FAF7F2] border-[#E2DACB] text-[#64746B]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-2xl bg-[#355847] hover:bg-[#2A4638] text-white font-semibold text-sm shadow-md"
            >
              {submitting ? 'Menghubungkan...' : 'Gabung ke Ruang Pernikahan'}
            </button>
          </form>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="bg-white rounded-3xl p-5 border border-[#EAE3D5] shadow-sm space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#E7EFEA] flex items-center justify-center shrink-0">
                  <MessageCircle className="w-6 h-6 text-[#355847]" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#1E352B]">
                    Undang Pasangan via WhatsApp
                  </h2>
                  <p className="text-xs text-[#64746B] mt-1 leading-relaxed">
                    Bagikan kode undangan ini agar pasangan Anda dapat bergabung dan mengelola budget bersama.
                  </p>
                </div>
              </div>

              <div className="bg-[#FAF7F2] rounded-2xl p-4 border border-[#E2DACB] flex items-center justify-between gap-3">
                <span className="text-lg font-extrabold tracking-widest text-[#1E352B] select-all">
                  {createdInviteCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#DCD4C6] text-xs font-semibold text-[#355847]"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Salin
                </button>
              </div>

              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="w-full py-3 rounded-2xl bg-[#355847] hover:bg-[#2A4638] text-white font-semibold text-sm flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                Salin & Bagikan ke WhatsApp
              </button>
            </div>

            <button
              type="button"
              onClick={handleFinishSetup}
              className="w-full py-3.5 rounded-2xl bg-white border border-[#355847] text-[#355847] font-semibold text-sm flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" />
              Lanjut ke Beranda Dashboard
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
