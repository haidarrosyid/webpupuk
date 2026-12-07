import type { Batch } from '../types/monitoring';

export function toDateInputValue(ts: number): string {
  const d = new Date(ts);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatDateShort(ts: number | null | undefined): string {
  if (!ts) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(ts));
}

export function formatWibDateTime(timestampMs: number): string {
  const wib = new Date(timestampMs + 7 * 60 * 60 * 1000);
  const yyyy = wib.getUTCFullYear();
  const mm = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(wib.getUTCDate()).padStart(2, '0');
  const hh = String(wib.getUTCHours()).padStart(2, '0');
  const min = String(wib.getUTCMinutes()).padStart(2, '0');
  const sec = String(wib.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${sec}`;
}

export function getBatchProgressLabel(batch: Batch | null, nowMs: number): string {
  if (!batch) return 'Tanpa Batch Aktif';
  const totalDays = Math.max(
    1,
    Math.round((batch.targetHarvestDate - batch.startDate) / 86_400_000),
  );
  const elapsedDays = Math.max(1, Math.floor((nowMs - batch.startDate) / 86_400_000) + 1);
  return `${batch.code} · Hari ${Math.min(elapsedDays, totalDays)} / ${totalDays}`;
}
