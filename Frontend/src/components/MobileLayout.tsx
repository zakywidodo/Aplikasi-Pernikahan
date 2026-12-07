import React from 'react';
import { NavLink } from 'react-router-dom';
import { BarChart3, Home, Plus, User, Wallet } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function MobileLayout({ children }: { children: React.ReactNode }) {
  const { openQuickTx, toast } = useApp();

  const navItemClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-col items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-medium transition-colors relative ${
      isActive ? 'text-[#355847] font-semibold' : 'text-[#64746B]'
    }`;

  return (
    <div className="min-h-dvh bg-[#F2ECE2]/60 flex justify-center">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#FAF7F2] relative flex flex-col shadow-xl shadow-[#1E352B]/5">
        {toast && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-[390px]">
            <div
              className={`rounded-2xl px-4 py-3 text-sm font-medium shadow-lg border backdrop-blur-sm ${
                toast.type === 'error'
                  ? 'bg-[#FDECEB]/95 text-[#B42318] border-[#F6C8C5]'
                  : toast.type === 'info'
                    ? 'bg-[#FFF9EB]/95 text-[#8A6116] border-[#F0DCB3]'
                    : 'bg-[#1E352B]/95 text-white border-[#355847]'
              }`}
            >
              {toast.message}
            </div>
          </div>
        )}

        <main className="flex-1 pb-24 px-4 pt-4">{children}</main>

        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-white/95 backdrop-blur-md border-t border-[#EAE3D5] px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1 z-30">
          <div className="grid grid-cols-5 items-end">
            <NavLink to="/" end className={navItemClass}>
              {({ isActive }) => (
                <>
                  <Home className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.8} />
                  <span>Beranda</span>
                  {isActive && <span className="w-6 h-0.5 rounded-full bg-[#C8A25F] mt-0.5" />}
                </>
              )}
            </NavLink>

            <NavLink to="/budget" className={navItemClass}>
              {({ isActive }) => (
                <>
                  <BarChart3 className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.8} />
                  <span>Anggaran</span>
                  {isActive && <span className="w-6 h-0.5 rounded-full bg-[#C8A25F] mt-0.5" />}
                </>
              )}
            </NavLink>

            <div className="flex flex-col items-center -mt-6 pb-1">
              <button
                type="button"
                onClick={() => openQuickTx({ type: 'expense' })}
                aria-label="Catat Transaksi Cepat"
                className="w-14 h-14 rounded-full bg-[#355847] hover:bg-[#2A4638] active:scale-95 text-white shadow-lg shadow-[#355847]/30 flex items-center justify-center transition-all border-4 border-[#FAF7F2]"
              >
                <Plus className="w-7 h-7" strokeWidth={2.3} />
              </button>
              <span className="text-[11px] font-medium text-[#64746B] mt-1">Catat</span>
            </div>

            <NavLink to="/wallets" className={navItemClass}>
              {({ isActive }) => (
                <>
                  <Wallet className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.8} />
                  <span>Dompet</span>
                  {isActive && <span className="w-6 h-0.5 rounded-full bg-[#C8A25F] mt-0.5" />}
                </>
              )}
            </NavLink>

            <NavLink to="/profile" className={navItemClass}>
              {({ isActive }) => (
                <>
                  <User className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.8} />
                  <span>Profil</span>
                  {isActive && <span className="w-6 h-0.5 rounded-full bg-[#C8A25F] mt-0.5" />}
                </>
              )}
            </NavLink>
          </div>
        </nav>
      </div>
    </div>
  );
}
