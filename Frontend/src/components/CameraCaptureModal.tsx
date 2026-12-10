import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, SwitchCamera, X } from 'lucide-react';

interface CameraCaptureModalProps {
  open: boolean;
  defaultFacingMode?: 'environment' | 'user';
  onCapture: (file: File) => void;
  onClose: () => void;
  onFallbackFilePicker?: () => void;
}

export function CameraCaptureModal({
  open,
  defaultFacingMode = 'environment',
  onCapture,
  onClose,
  onFallbackFilePicker,
}: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>(defaultFacingMode);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopStream();
      setError(null);
      setStarting(true);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStarting(false);
        setError('Browser atau perangkat ini tidak mendukung akses kamera langsung.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: mode } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        const msg =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Izin kamera ditolak. Izinkan akses kamera di browser Anda.'
            : err instanceof DOMException && err.name === 'NotFoundError'
              ? 'Kamera tidak ditemukan pada perangkat ini.'
              : 'Gagal membuka kamera. Pastikan tidak sedang dipakai aplikasi lain.';
        setError(msg);
      } finally {
        setStarting(false);
      }
    },
    [stopStream],
  );

  useEffect(() => {
    if (!open) {
      stopStream();
      return;
    }
    setFacingMode(defaultFacingMode);
    startCamera(defaultFacingMode);
    return () => {
      stopStream();
    };
  }, [open, defaultFacingMode, startCamera, stopStream]);

  if (!open) return null;

  const handleSwitchCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    startCamera(next);
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `kamera-${Date.now()}.jpg`, { type: 'image/jpeg' });
        stopStream();
        onCapture(file);
        onClose();
      },
      'image/jpeg',
      0.9,
    );
  };

  return (
    <div className="fixed inset-0 z-[110] bg-black/85 flex items-center justify-center p-3">
      <div className="w-full max-w-[410px] bg-[#16251E] text-white rounded-3xl overflow-hidden shadow-2xl border border-white/10">
        {/* Header */}
        <div className="px-4 py-3 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-[#C8A25F]" />
            <span className="text-sm font-bold">Ambil Foto Kamera</span>
          </div>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Viewfinder */}
        <div className="relative bg-black aspect-[3/4] flex items-center justify-center overflow-hidden">
          {error ? (
            <div className="px-6 text-center space-y-3">
              <p className="text-xs text-white/85 leading-relaxed">{error}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => startCamera(facingMode)}
                  className="px-3.5 py-2 rounded-xl bg-white/15 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Coba Lagi
                </button>
                {onFallbackFilePicker && (
                  <button
                    type="button"
                    onClick={() => {
                      stopStream();
                      onClose();
                      onFallbackFilePicker();
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#355847] text-xs font-semibold"
                  >
                    Pilih File / Galeri
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${
                  facingMode === 'user' ? '-scale-x-100' : ''
                }`}
              />
              {starting && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-xs text-white/80">
                  Menyalakan kamera...
                </div>
              )}
            </>
          )}
        </div>

        {/* Controls */}
        <div className="px-5 py-4 flex items-center justify-between bg-[#16251E]">
          <button
            type="button"
            onClick={handleSwitchCamera}
            disabled={!!error || starting}
            className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-40 flex items-center justify-center"
            title="Ganti kamera depan/belakang"
          >
            <SwitchCamera className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={handleCapturePhoto}
            disabled={!!error || starting}
            aria-label="Ambil foto"
            className="w-16 h-16 rounded-full bg-white p-1 border-4 border-[#C8A25F] disabled:opacity-40 active:scale-95 transition-transform"
          >
            <span className="block w-full h-full rounded-full bg-[#355847]" />
          </button>

          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            className="px-3 py-2 rounded-xl bg-white/10 text-xs font-semibold"
          >
            Batal
          </button>
        </div>
      </div>
    </div>
  );
}
