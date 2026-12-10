import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  ChevronRight,
  CloudOff,
  Image as ImageIcon,
  Lock,
  LogOut,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { CameraCaptureModal } from '../components/CameraCaptureModal';
import { MobileLayout } from '../components/MobileLayout';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { clearAllLocalCache } from '../lib/offlineDb';

export function ProfilePage() {
  const {
    user,
    wedding,
    isOnline,
    offlineQueue,
    isSyncing,
    syncOfflineQueue,
    refreshProfile,
    showToast,
    logout,
  } = useApp();

  const [editingProfile, setEditingProfile] = useState(false);
  const [nameInput, setNameInput] = useState(user?.name ?? '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarCameraOpen, setAvatarCameraOpen] = useState(false);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nameInput.trim().length < 2) {
      showToast('Nama minimal 2 karakter', 'error');
      return;
    }
    try {
      await api.auth.updateProfile({ name: nameInput.trim() });
      await refreshProfile();
      setEditingProfile(false);
      showToast('Nama profil diperbarui', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui nama', 'error');
    }
  };

  const handleAvatarFile = async (file: File | null) => {
    if (!file) return;
    setUploadingAvatar(true);
    try {
      await api.auth.uploadAvatar(file);
      await refreshProfile();
      showToast('Foto profil berhasil diperbarui', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengunggah foto profil', 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true);
    try {
      await api.auth.updateProfile({ avatarUrl: null });
      await refreshProfile();
      showToast('Foto profil dihapus', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus foto profil', 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast('Password baru minimal 6 karakter', 'error');
      return;
    }
    try {
      await api.auth.updatePassword({
        currentPassword: user?.hasPassword ? currentPassword : undefined,
        newPassword,
      });
      await refreshProfile();
      setShowPasswordForm(false);
      setCurrentPassword('');
      setNewPassword('');
      showToast('Password berhasil diperbarui', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui password', 'error');
    }
  };

  const handleClearCache = async () => {
    await clearAllLocalCache();
    showToast('Cache data lokal berhasil dibersihkan', 'info');
  };

  return (
    <MobileLayout>
      <div className="mb-4">
        <h1 className="text-[22px] font-extrabold text-[#1E352B]">Profil Akun</h1>
        <p className="text-xs text-[#64746B]">Informasi pribadi, keamanan, & sinkronisasi offline.</p>
      </div>

      {/* User Card */}
      <div className="bg-white rounded-3xl p-4 border border-[#EAE3D5] shadow-xs mb-4">
        <div className="flex items-center gap-3.5">
          <div className="relative shrink-0">
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="w-16 h-16 rounded-full object-cover border-2 border-[#EFE7D6]"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-[#355847] text-white flex items-center justify-center text-xl font-extrabold">
                {user?.name?.slice(0, 1).toUpperCase() ?? 'U'}
              </div>
            )}
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => setAvatarCameraOpen(true)}
              title="Ubah foto profil"
              className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#C8A25F] text-white border-2 border-white flex items-center justify-center cursor-pointer shadow-sm"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-base font-extrabold text-[#1E352B] truncate">{user?.name}</p>
            <p className="text-xs text-[#64746B] truncate">{user?.email}</p>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              <span className="px-2 py-0.5 rounded-full bg-[#EFE7D6] text-[10px] font-semibold text-[#355847]">
                Login: {user?.authProvider === 'google' ? 'Google' : 'Email & Password'}
              </span>
              {wedding && (
                <span className="px-2 py-0.5 rounded-full bg-[#E7EFEA] text-[10px] font-semibold text-[#355847]">
                  {wedding.label}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setNameInput(user?.name ?? '');
              setEditingProfile((v) => !v);
            }}
            className="text-xs font-semibold text-[#355847] underline shrink-0"
          >
            {editingProfile ? 'Tutup' : 'Edit'}
          </button>
        </div>

        {editingProfile && (
          <div className="mt-3.5 pt-3.5 border-t border-[#F0E9DC] space-y-3">
            <div>
              <p className="text-xs font-semibold text-[#1E352B] mb-1.5">Foto Profil</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => setAvatarCameraOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EFE7D6] text-[#355847] text-xs font-semibold"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{uploadingAvatar ? 'Mengunggah...' : 'Kamera'}</span>
                </button>

                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E2DACB] text-[#1E352B] text-xs font-semibold"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-[#355847]" />
                  <span>Pilih Galeri</span>
                </button>

                <input
                  ref={avatarFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploadingAvatar}
                  className="hidden"
                  onChange={(e) => {
                    handleAvatarFile(e.target.files?.[0] ?? null);
                    e.target.value = '';
                  }}
                />

                {user?.avatarUrl && (
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={handleRemoveAvatar}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#FDECEB] text-[#B42318] text-xs font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Foto
                  </button>
                )}
              </div>
            </div>

            <form onSubmit={handleSaveName} className="flex gap-2">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Nama lengkap"
                className="flex-1 rounded-xl bg-[#FAF7F2] border border-[#E2DACB] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#355847] text-white text-xs font-semibold"
              >
                Simpan
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Shortcuts */}
      <div className="space-y-2.5 mb-4">
        <Link
          to="/settings"
          className="bg-white rounded-2xl p-4 border border-[#EAE3D5] flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#EFE7D6] flex items-center justify-center text-[#355847]">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#1E352B]">Pengaturan Pernikahan & Pasangan</p>
              <p className="text-[11px] text-[#64746B]">
                Tanggal acara, target budget, kode undangan, & laporan WA
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#64746B]" />
        </Link>

        {/* Password Security */}
        <div className="bg-white rounded-2xl p-4 border border-[#EAE3D5]">
          <button
            type="button"
            onClick={() => setShowPasswordForm((v) => !v)}
            className="w-full flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#EFE7D6] flex items-center justify-center text-[#355847]">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#1E352B]">Keamanan & Password</p>
                <p className="text-[11px] text-[#64746B]">
                  {user?.hasPassword
                    ? 'Ubah password akun Anda'
                    : 'Atur password agar bisa login via email'}
                </p>
              </div>
            </div>
            <ChevronRight
              className={`w-4 h-4 text-[#64746B] transition-transform ${
                showPasswordForm ? 'rotate-90' : ''
              }`}
            />
          </button>

          {showPasswordForm && (
            <form onSubmit={handleUpdatePassword} className="mt-3 pt-3 border-t border-[#F0E9DC] space-y-2.5">
              {user?.hasPassword && (
                <input
                  type="password"
                  placeholder="Password Saat Ini"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-xl bg-[#FAF7F2] border border-[#E2DACB] px-3 py-2 text-sm"
                />
              )}
              <input
                type="password"
                placeholder="Password Baru (min. 6 karakter)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl bg-[#FAF7F2] border border-[#E2DACB] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#355847] text-white text-xs font-semibold"
              >
                Simpan Password
              </button>
            </form>
          )}
        </div>

        {/* Offline Sync Status */}
        <div className="bg-white rounded-2xl p-4 border border-[#EAE3D5] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#EFE7D6] flex items-center justify-center text-[#355847]">
                {isOnline ? (
                  <ShieldCheck className="w-5 h-5" />
                ) : (
                  <CloudOff className="w-5 h-5 text-[#D9534F]" />
                )}
              </div>
              <div>
                <p className="text-sm font-bold text-[#1E352B]">Status Sinkronisasi Offline</p>
                <p className="text-[11px] text-[#64746B]">
                  {offlineQueue.length > 0
                    ? `${offlineQueue.length} transaksi di antrean IndexedDB`
                    : 'Tidak ada antrean tertunda'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!isOnline || offlineQueue.length === 0 || isSyncing}
              onClick={syncOfflineQueue}
              className="py-2 rounded-xl bg-[#355847] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              Sinkronkan
            </button>

            <button
              type="button"
              onClick={handleClearCache}
              className="py-2 rounded-xl bg-[#EFE7D6] text-[#355847] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Bersihkan Cache
            </button>
          </div>
        </div>
      </div>

      {/* Logout */}
      <button
        type="button"
        onClick={logout}
        className="w-full py-3.5 rounded-2xl bg-[#FDECEB] text-[#B42318] font-semibold text-sm inline-flex items-center justify-center gap-2"
      >
        <LogOut className="w-4 h-4" />
        Keluar dari Akun
      </button>

      {/* Subtle icon keep-clean */}
      <User className="hidden" />

      <CameraCaptureModal
        open={avatarCameraOpen}
        defaultFacingMode="user"
        onCapture={(file) => handleAvatarFile(file)}
        onClose={() => setAvatarCameraOpen(false)}
        onFallbackFilePicker={() => avatarFileInputRef.current?.click()}
      />
    </MobileLayout>
  );
}
