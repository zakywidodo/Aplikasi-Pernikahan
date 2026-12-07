import crypto from 'crypto';

export interface CategoryTemplate {
  name: string;
  percentage: number;
  icon: string;
  color: string;
}

export const DEFAULT_CATEGORY_TEMPLATES: CategoryTemplate[] = [
  { name: 'Katering', percentage: 35, icon: 'utensils', color: '#E11D48' },
  { name: 'Venue', percentage: 15, icon: 'building-2', color: '#D97706' },
  { name: 'Dekorasi', percentage: 12, icon: 'flower-2', color: '#DB2777' },
  { name: 'MUA & Busana', percentage: 12, icon: 'sparkles', color: '#9333EA' },
  { name: 'Dokumentasi', percentage: 10, icon: 'camera', color: '#2563EB' },
  { name: 'Seserahan & Mahar', percentage: 6, icon: 'gift', color: '#059669' },
  { name: 'Undangan & Souvenir', percentage: 5, icon: 'mail', color: '#0891B2' },
  { name: 'Dana Darurat', percentage: 5, icon: 'shield-check', color: '#475569' },
];

export interface FundSourceTemplate {
  name: string;
  type: 'joint' | 'groom' | 'bride' | 'family' | 'other';
  notes: string;
}

export const DEFAULT_FUND_SOURCES: FundSourceTemplate[] = [
  { name: 'Tabungan Bersama', type: 'joint', notes: 'Dana patungan calon pengantin' },
  { name: 'Pihak Pria', type: 'groom', notes: 'Kontribusi pihak calon pengantin pria' },
  { name: 'Pihak Wanita', type: 'bride', notes: 'Kontribusi pihak calon pengantin wanita' },
  { name: 'Keluarga', type: 'family', notes: 'Dukungan atau hadiah dana dari keluarga' },
];

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateInviteCode(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i++) {
    code += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
  }
  return `NKH-${code}`;
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export function diffDaysFromToday(dateString: string | null | undefined): number | null {
  if (!dateString) return null;
  const today = new Date(getTodayDateString() + 'T00:00:00Z');
  const target = new Date(dateString + 'T00:00:00Z');
  if (Number.isNaN(target.getTime())) return null;
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}
