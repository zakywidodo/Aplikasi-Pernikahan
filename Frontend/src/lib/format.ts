export function formatRupiah(amount: number, masked = false): string {
  if (masked) return 'Rp •••••••';
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  return `${sign}Rp ${formatted}`;
}

export function formatDateId(dateStr: string | null | undefined): string {
  if (!dateStr) return 'Belum ditentukan';
  const date = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatRelativeTimeId(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Baru saja';
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays} hari lalu`;
  return formatDateId(dateStr);
}

export function formatDueBadge(daysUntilDue: number | null): string {
  if (daysUntilDue === null) return 'Tanpa tanggal';
  if (daysUntilDue < 0) return `Lewat ${Math.abs(daysUntilDue)} hari`;
  if (daysUntilDue === 0) return 'Hari ini';
  return `${daysUntilDue} hari lagi`;
}
