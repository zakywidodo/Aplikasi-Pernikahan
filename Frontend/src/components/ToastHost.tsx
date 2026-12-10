import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ToastHost() {
  const { toast, dismissToast } = useApp();

  if (!toast) return null;

  const styles =
    toast.type === 'error'
      ? {
          container: 'bg-white/95 border-[#F2C7C4] text-[#8F1D18]',
          iconWrap: 'bg-[#FDECEB] text-[#D9534F]',
          Icon: AlertCircle,
        }
      : toast.type === 'info'
        ? {
            container: 'bg-white/95 border-[#EAD6AA] text-[#6E4D12]',
            iconWrap: 'bg-[#FFF5DF] text-[#C8A25F]',
            Icon: Info,
          }
        : {
            container: 'bg-white/95 border-[#CFE0D6] text-[#1E352B]',
            iconWrap: 'bg-[#E7EFEA] text-[#355847]',
            Icon: CheckCircle2,
          };

  const { Icon } = styles;

  return (
    <div
      key={toast.id}
      role="status"
      aria-live="polite"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] w-[92%] max-w-[396px] pointer-events-none"
    >
      <div
        className={`pointer-events-auto animate-toast-enter flex items-center gap-3 rounded-2xl px-3.5 py-3 border shadow-xl shadow-[#1E352B]/10 backdrop-blur-md ${styles.container}`}
      >
        <div
          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${styles.iconWrap}`}
        >
          <Icon className="w-4 h-4" />
        </div>
        <p className="text-xs font-semibold leading-snug flex-1">{toast.message}</p>
        <button
          type="button"
          onClick={dismissToast}
          aria-label="Tutup notifikasi"
          className="w-6 h-6 rounded-full hover:bg-black/5 flex items-center justify-center text-[#64746B] shrink-0 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
