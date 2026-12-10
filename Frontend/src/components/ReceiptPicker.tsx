import { useEffect, useRef, useState } from 'react';
import { Camera, FileText, Paperclip, X } from 'lucide-react';
import { CameraCaptureModal } from './CameraCaptureModal';

interface ReceiptPickerProps {
  file: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
  label?: string;
}

export function ReceiptPicker({
  file,
  onChange,
  disabled = false,
  label = 'Lampiran Struk / Bukti Bayar (Opsional)',
}: ReceiptPickerProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!file || !file.type.startsWith('image/')) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-[#1E352B]">
        {disabled ? 'Lampiran tersedia saat mode online' : label}
      </p>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,application/pdf"
        disabled={disabled}
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0] ?? null;
          if (picked) onChange(picked);
          e.target.value = '';
        }}
      />

      {file ? (
        <div className="flex items-center gap-3">
          <div className="w-[84px] h-[84px] flex-shrink-0 rounded-2xl overflow-hidden relative border border-[#D8D2C5] bg-white flex items-center justify-center">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Preview struk"
                className="w-full h-full object-cover"
              />
            ) : (
              <FileText className="w-7 h-7 text-[#355847]" />
            )}
            <button
              type="button"
              onClick={() => onChange(null)}
              aria-label="Hapus lampiran"
              className="absolute top-1 right-1 w-5 h-5 bg-[#D9534F] rounded-full flex items-center justify-center text-white border-2 border-white shadow-xs"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#1E352B] truncate">{file.name}</p>
            <p className="text-[11px] text-[#64746B] mt-0.5">
              {(file.size / 1024).toFixed(0)} KB
            </p>
          </div>
        </div>
      ) : (
        <div className="flex gap-2.5">
          <button
            type="button"
            disabled={disabled}
            onClick={() => setCameraOpen(true)}
            className="w-[96px] h-[80px] flex-shrink-0 border-[1.5px] border-dashed border-[#355847] bg-[#E7EFEA]/70 rounded-2xl flex flex-col items-center justify-center text-[#355847] gap-1 hover:bg-[#D6E6DC] transition-colors disabled:opacity-50"
          >
            <Camera className="w-5 h-5" />
            <span className="text-[11px] font-semibold">Kamera</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 h-[80px] border-[1.5px] border-dashed border-[#C9C1B2] bg-white rounded-2xl flex flex-col items-center justify-center text-[#1E352B] gap-1 hover:bg-[#F7F3EA] transition-colors disabled:opacity-50"
          >
            <Paperclip className="w-5 h-5 text-[#355847]" />
            <span className="text-[11px] font-semibold">Pilih Galeri / PDF</span>
          </button>
        </div>
      )}

      <CameraCaptureModal
        open={cameraOpen}
        defaultFacingMode="environment"
        onCapture={(captured) => onChange(captured)}
        onClose={() => setCameraOpen(false)}
        onFallbackFilePicker={() => fileInputRef.current?.click()}
      />
    </div>
  );
}
