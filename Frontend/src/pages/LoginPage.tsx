import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, User, X } from 'lucide-react';
import { WeddingHeroIllustration } from '../components/WeddingIllustrations';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || '';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill';
              width?: number;
            },
          ) => void;
        };
      };
    };
  }
}

export function LoginPage() {
  const navigate = useNavigate();
  const { setSession, showToast } = useApp();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [googleModalOpen, setGoogleModalOpen] = useState(false);
  const [googleEmail, setGoogleEmail] = useState('dinda@demo.id');
  const [googleName, setGoogleName] = useState('Dinda Maharani');
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  const handleAuthSuccess = (
    token: string,
    user: Parameters<typeof setSession>[1],
    wedding: Parameters<typeof setSession>[2],
  ) => {
    setSession(token, user, wedding);
    if (wedding) {
      navigate('/', { replace: true });
    } else {
      navigate('/onboarding', { replace: true });
    }
  };

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;

    const initGsi = () => {
      const gsi = window.google?.accounts?.id;
      if (!gsi || !googleBtnRef.current) return;

      gsi.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          if (!response.credential) {
            showToast('Google tidak mengembalikan token login', 'error');
            return;
          }
          setLoading(true);
          try {
            const res = await api.auth.google({ idToken: response.credential });
            showToast('Berhasil masuk dengan Google!', 'success');
            handleAuthSuccess(res.token, res.user, res.wedding);
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Login Google gagal', 'error');
          } finally {
            setLoading(false);
          }
        },
      });

      googleBtnRef.current.innerHTML = '';
      gsi.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        width: 340,
      });
    };

    if (window.google?.accounts?.id) {
      initGsi();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGsi;
    document.head.appendChild(script);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      showToast('Email dan password wajib diisi', 'error');
      return;
    }
    if (mode === 'register' && name.trim().length < 2) {
      showToast('Nama lengkap minimal 2 karakter', 'error');
      return;
    }

    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.auth.login({ email: email.trim(), password })
          : await api.auth.register({ name: name.trim(), email: email.trim(), password });

      showToast(mode === 'login' ? 'Selamat datang kembali!' : 'Akun berhasil dibuat!', 'success');
      handleAuthSuccess(res.token, res.user, res.wedding);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Autentikasi gagal', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleEmail.trim() || !googleName.trim()) {
      showToast('Isi email dan nama akun Google', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await api.auth.google({
        devUser: { email: googleEmail.trim(), name: googleName.trim() },
      });
      setGoogleModalOpen(false);
      showToast('Berhasil masuk dengan Google!', 'success');
      handleAuthSuccess(res.token, res.user, res.wedding);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Login Google gagal', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F2ECE2]/60 flex justify-center">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#FAF7F2] px-6 py-8 flex flex-col justify-between relative overflow-hidden shadow-xl">
        <div className="flex-1 flex flex-col justify-center">
          <WeddingHeroIllustration />

          <div className="text-center mt-3 mb-6">
            <h1 className="text-[26px] leading-tight font-extrabold text-[#1E352B]">
              Atur Budget Nikah
              <br />
              Bareng Pasangan
            </h1>
            <p className="text-sm text-[#64746B] mt-2 leading-relaxed">
              Catat DP vendor, pantau sisa dana,
              <br />
              dan sinkron otomatis.
            </p>
          </div>

          {/* Google CTA */}
          {GOOGLE_CLIENT_ID ? (
            <div className="flex justify-center">
              <div ref={googleBtnRef} className="min-h-[44px] flex items-center justify-center" />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setGoogleModalOpen(true)}
              className="w-full py-3.5 px-4 rounded-2xl bg-[#355847] hover:bg-[#2A4638] text-white font-semibold text-sm flex items-center justify-center gap-3 shadow-md shadow-[#355847]/20 transition-all"
            >
              <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center text-xs font-extrabold text-[#355847]">
                G
              </span>
              <span>Lanjutkan dengan Google</span>
            </button>
          )}

          <div className="flex items-center gap-3 my-5">
            <div className="flex-1 h-px bg-[#E0D8CA]" />
            <span className="text-xs text-[#64746B]">
              {mode === 'login' ? 'atau masuk dengan email' : 'atau daftar dengan email'}
            </span>
            <div className="flex-1 h-px bg-[#E0D8CA]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'register' && (
              <div className="relative">
                <User className="w-4 h-4 text-[#355847] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama Lengkap"
                  className="w-full rounded-2xl bg-white border border-[#DCD4C6] pl-11 pr-4 py-3.5 text-sm text-[#1E352B] placeholder:text-[#8E9A93] focus:outline-none focus:border-[#355847]"
                />
              </div>
            )}

            <div className="relative">
              <Mail className="w-4 h-4 text-[#355847] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                className="w-full rounded-2xl bg-white border border-[#DCD4C6] pl-11 pr-4 py-3.5 text-sm text-[#1E352B] placeholder:text-[#8E9A93] focus:outline-none focus:border-[#355847]"
              />
            </div>

            <div className="relative">
              <Lock className="w-4 h-4 text-[#355847] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full rounded-2xl bg-white border border-[#DCD4C6] pl-11 pr-11 py-3.5 text-sm text-[#1E352B] placeholder:text-[#8E9A93] focus:outline-none focus:border-[#355847]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#64746B]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-2xl bg-white border border-[#BFC7C1] hover:bg-[#F3EDE2] text-[#1E352B] font-semibold text-sm transition-all"
            >
              {loading
                ? 'Memproses...'
                : mode === 'login'
                  ? 'Masuk dengan Email'
                  : 'Daftar Akun Baru'}
            </button>
          </form>

          <div className="text-center mt-4 space-y-2">
            <button
              type="button"
              onClick={() => setMode((m) => (m === 'login' ? 'register' : 'login'))}
              className="text-xs font-semibold text-[#355847] hover:underline"
            >
              {mode === 'login'
                ? 'Belum punya akun? Daftar baru di sini'
                : 'Sudah punya akun? Masuk di sini'}
            </button>

            <p className="text-[11px] text-[#64746B]">
              Demo cepat:{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setEmail('raka@demo.id');
                  setPassword('Password123!');
                }}
                className="underline font-medium text-[#355847]"
              >
                Isi Akun Raka (Creator)
              </button>{' '}
              •{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setEmail('nadia@demo.id');
                  setPassword('Password123!');
                }}
                className="underline font-medium text-[#355847]"
              >
                Isi Akun Nadia (Partner)
              </button>
            </p>
          </div>
        </div>

        {/* Google Auth Modal (dev-mock / OAuth ready) */}
        {googleModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E352B]/40 px-4">
            <div className="w-full max-w-[380px] bg-[#FAF7F2] rounded-3xl p-5 shadow-2xl border border-[#EAE3D5]">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold text-[#1E352B]">Masuk dengan Google</h3>
                <button
                  type="button"
                  onClick={() => setGoogleModalOpen(false)}
                  className="w-7 h-7 rounded-full bg-[#EFE7D6] flex items-center justify-center text-[#355847]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[#64746B] mb-3">
                Mode pengembangan lokal: pilih atau isi akun Google untuk simulasi login OAuth.
              </p>
              <form onSubmit={handleGoogleSubmit} className="space-y-3">
                <input
                  type="text"
                  value={googleName}
                  onChange={(e) => setGoogleName(e.target.value)}
                  placeholder="Nama Google"
                  className="w-full rounded-xl bg-white border border-[#DCD4C6] px-3.5 py-2.5 text-sm"
                />
                <input
                  type="email"
                  value={googleEmail}
                  onChange={(e) => setGoogleEmail(e.target.value)}
                  placeholder="Email Google"
                  className="w-full rounded-xl bg-white border border-[#DCD4C6] px-3.5 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-[#355847] text-white text-sm font-semibold"
                >
                  {loading ? 'Menghubungkan...' : 'Lanjutkan'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
