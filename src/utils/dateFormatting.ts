import type { Batch } from '../types/monitoring';

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const WIB_TIMEZONE = 'Asia/Jakarta';

export function toDateInputValue(ts: number): string {
  if (!Number.isFinite(ts)) return '';
  const wib = new Date(ts + WIB_OFFSET_MS);
  const yyyy = wib.getUTCFullYear();
  const mm = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(wib.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function parseWibDateStartMs(dateStr: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return Number.NaN;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Date.UTC(year, month - 1, day, 0, 0, 0, 0) - WIB_OFFSET_MS;
}

export function parseWibDateEndMs(dateStr: string): number {
  const start = parseWibDateStartMs(dateStr);
  if (!Number.isFinite(start)) return Number.NaN;
  return start + 86_400_000 - 1;
}

export function formatDateShort(ts: number | null | undefined): string {
  if (ts === null || ts === undefined || !Number.isFinite(ts) || ts <= 0) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(ts));
}

export function formatDateTimeShortWib(ts: number): string {
  if (!Number.isFinite(ts) || ts <= 0) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIMEZONE,
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(ts));
}

export function formatAxisTimeWib(ts: number): string {
  if (!Number.isFinite(ts)) return '-';
  const wib = new Date(ts + WIB_OFFSET_MS);
  const dd = String(wib.getUTCDate()).padStart(2, '0');
  const mm = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const hh = String(wib.getUTCHours()).padStart(2, '0');
  const min = String(wib.getUTCMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${min}`;
}

export function formatWibDateTime(timestampMs: number): string {
  if (!Number.isFinite(timestampMs)) return '-';
  const wib = new Date(timestampMs + WIB_OFFSET_MS);
  const yyyy = wib.getUTCFullYear();
  const mm = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(wib.getUTCDate()).padStart(2, '0');
  const hh = String(wib.getUTCHours()).padStart(2, '0');
  const min = String(wib.getUTCMinutes()).padStart(2, '0');
  const sec = String(wib.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${sec}`;
}

export function computeBatchDayProgress(
  batch: Pick<Batch, 'startDate' | 'targetHarvestDate'>,
  nowMs: number,
): { clampedDays: number; totalDays: number; progressFrac: number } {
  const totalDays = Math.max(
    1,
    Math.round((batch.targetHarvestDate - batch.startDate) / 86_400_000),
  );
  const elapsedDays = Math.max(1, Math.floor((nowMs - batch.startDate) / 86_400_000) + 1);
  const clampedDays = Math.min(elapsedDays, totalDays);
  const progressFrac = Math.min(1, clampedDays / totalDays);
  return { clampedDays, totalDays, progressFrac };
}

export function getBatchProgressLabel(batch: Batch | null, nowMs: number): string {
  if (!batch) return 'Tanpa Batch Aktif';
  const { clampedDays, totalDays } = computeBatchDayProgress(batch, nowMs);
  return `${batch.code} · Hari ${clampedDays} / ${totalDays}`;
}
