import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  subtitle?: string;
}

interface SelectDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
  align?: 'left' | 'right';
}

export function SelectDropdown({
  value,
  onChange,
  options,
  placeholder = 'Pilih opsi',
  label,
  size = 'md',
  className = '',
  align = 'left',
}: SelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((opt) => opt.value === value);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const triggerPadding = size === 'sm' ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-sm';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && <label className="block text-xs font-semibold text-[#1E352B] mb-1">{label}</label>}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full rounded-xl bg-white border transition-all flex items-center justify-between gap-2 text-left ${triggerPadding} ${
          open
            ? 'border-[#355847] ring-2 ring-[#355847]/10'
            : 'border-[#E2DACB] hover:border-[#C9BFA9]'
        }`}
      >
        <span className={`truncate ${selected ? 'text-[#1E352B] font-medium' : 'text-[#8E9A93]'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#64746B] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-[#355847]' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`animate-dropdown-enter absolute z-50 mt-1.5 min-w-full w-max max-w-[260px] bg-white rounded-2xl border border-[#EAE3D5] shadow-xl shadow-[#1E352B]/12 py-1.5 max-h-60 overflow-y-auto ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {options.length === 0 ? (
            <div className="px-3.5 py-2.5 text-xs text-[#64746B]">Tidak ada pilihan</div>
          ) : (
            options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2.5 transition-colors ${
                    isSelected
                      ? 'bg-[#E7EFEA]/80 text-[#1E352B] font-semibold'
                      : 'text-[#1E352B] hover:bg-[#FAF7F2]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs truncate">{opt.label}</p>
                    {opt.subtitle && (
                      <p className="text-[10px] text-[#64746B] truncate">{opt.subtitle}</p>
                    )}
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-[#355847] shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
