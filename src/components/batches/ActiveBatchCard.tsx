import { Droplet, Leaf, Lock, Plus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { Batch, BatchType } from '../../types/monitoring';
import { formatDateShort } from '../../utils/dateFormatting';

export interface ActiveBatchCardProps {
  type: BatchType;
  batch: Batch | null;
  nowMs: number;
  onStartNew: (type: BatchType) => void;
  onAddNote: (batchId: string, text: string) => Promise<void>;
  onRequestHarvest: (batch: Batch) => void;
  onRequestCancel: (batch: Batch) => void;
}

function formatDateTimeShort(ts: number): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ts));
}

export function ActiveBatchCard({
  type,
  batch,
  nowMs,
  onStartNew,
  onAddNote,
  onRequestHarvest,
  onRequestCancel,
}: ActiveBatchCardProps) {
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    setNoteText('');
  }, [batch?.id]);

  const isSolid = type === 'solid';
  const label = isSolid ? 'Pupuk Padat' : 'Pupuk Cair';

  if (!batch) {
    return (
      <article
        className={`pro-card flex flex-col items-center justify-center gap-4 border-2 border-dashed p-8 text-center ${
          isSolid ? 'border-brand-500/40 bg-brand-50/20' : 'border-hydro-200 bg-hydro-50/20'
        }`}
      >
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
            isSolid ? 'bg-brand-100 text-brand-700' : 'bg-hydro-50 text-hydro-700'
          }`}
        >
          {isSolid ? (
            <Leaf className="h-6 w-6" aria-hidden="true" />
          ) : (
            <Droplet className="h-6 w-6" aria-hidden="true" />
          )}
        </div>
        <div>
          <h2 className="text-base font-extrabold text-[#0F1F16]">
            Belum Ada Batch {label} Aktif
          </h2>
          <p className="mt-1 max-w-xs text-xs text-slate-600">
            Aturan all-in / all-out mengizinkan maksimal 1 Batch Produksi {label} aktif dalam satu
            waktu.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onStartNew(type)}
          className={`inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors ${
            isSolid
              ? 'bg-brand-700 hover:bg-brand-800 active:bg-shell-bg'
              : 'bg-hydro-700 hover:bg-hydro-900 active:bg-hydro-900'
          }`}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Mulai Batch {label}</span>
        </button>
      </article>
    );
  }

  const totalDays = Math.max(1, Math.round((batch.targetHarvestDate - batch.startDate) / 86_400_000));
  const elapsedDays = Math.max(1, Math.floor((nowMs - batch.startDate) / 86_400_000) + 1);
  const clampedDays = Math.min(elapsedDays, totalDays);
  const progressFrac = Math.min(1, clampedDays / totalDays);
  const circ = 2 * Math.PI * 24;

  const handleNoteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSavingNote(true);
    try {
      await onAddNote(batch.id, noteText.trim());
      setNoteText('');
    } catch {
      // Preserve typed text so the operator can retry after an error.
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <article
      className={`pro-card flex flex-col gap-4 border-2 p-5 ${
        isSolid ? 'border-brand-500/40' : 'border-hydro-200'
      }`}
    >
      {/* Top Row: Badge + Code + Progress Ring */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white ${
              isSolid ? 'bg-brand-700' : 'bg-hydro-700'
            }`}
          >
            {isSolid ? (
              <Leaf className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Droplet className="h-3 w-3" aria-hidden="true" />
            )}
            <span>{label}</span>
          </span>
          <h2 className="metric-value mt-2 text-xl font-extrabold text-[#0F1F16]">{batch.code}</h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Mulai: {formatDateShort(batch.startDate)} · Target Panen:{' '}
            {formatDateShort(batch.targetHarvestDate)}
          </p>
        </div>

        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
          <svg viewBox="0 0 60 60" className="h-16 w-16 -rotate-90" aria-hidden="true">
            <circle
              cx="30"
              cy="30"
              r="24"
              fill="none"
              stroke={isSolid ? '#DCFCE7' : '#CFFAFE'}
              strokeWidth="6"
            />
            <circle
              cx="30"
              cy="30"
              r="24"
              fill="none"
              stroke={isSolid ? '#15803D' : '#0891B2'}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={`${progressFrac * circ} ${circ}`}
            />
          </svg>
          <span className="metric-value absolute text-[11px] font-extrabold text-[#0F1F16]">
            H-{clampedDays}/{totalDays}
          </span>
        </div>
      </div>

      {/* Locked Input Material (All-in / All-out) */}
      <div
        className={`rounded-xl border p-3.5 ${
          isSolid ? 'border-brand-500/30 bg-brand-50/50' : 'border-hydro-200 bg-hydro-50/50'
        }`}
      >
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F1F16]">
          <Lock className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
          <span>
            Bahan Masuk:{' '}
            <span className="metric-value">
              {batch.inputAmount} {batch.inputUnit}
            </span>{' '}
            (Terkunci All-in / All-out)
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-700">
          {batch.inputMaterialDesc} · Oleh: {batch.createdBy}
        </p>
      </div>

      {/* Catatan Batch Lapangan */}
      <div className="flex flex-1 flex-col gap-2.5">
        <div className="text-xs font-bold text-[#0F1F16]">
          Catatan Batch Lapangan ({batch.notes.length} Catatan)
        </div>

        <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
          {batch.notes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-surface-input bg-surface-canvas px-3 py-2.5 text-xs text-slate-600">
              Belum ada Catatan Batch harian untuk batch ini.
            </p>
          ) : (
            [...batch.notes].reverse().map((note) => (
              <div
                key={note.id}
                className="rounded-xl border border-surface-border bg-white px-3 py-2 text-xs text-slate-700"
              >
                <span className="font-semibold text-slate-600">
                  {formatDateTimeShort(note.timestamp)} · {note.author}:
                </span>{' '}
                <span>{note.text}</span>
              </div>
            ))
          )}
        </div>

        <form onSubmit={(e) => void handleNoteSubmit(e)} className="mt-auto flex gap-2">
          <label htmlFor={`batch-note-${batch.id}`} className="sr-only">
            Tambah Catatan Batch {label} ({batch.code})
          </label>
          <input
            id={`batch-note-${batch.id}`}
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder={`Tulis catatan kondisi ${label} harian (aroma, warna, kendala)...`}
            className="min-h-[44px] flex-1 rounded-xl border border-surface-input bg-white px-3 text-xs text-[#0F1F16] focus:border-brand-700"
          />
          <button
            type="submit"
            disabled={savingNote || !noteText.trim()}
            className="min-h-[44px] shrink-0 rounded-xl border border-brand-700 bg-white px-3.5 text-xs font-bold text-brand-800 transition-colors hover:bg-brand-50 active:bg-brand-100 disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600"
          >
            + Tambah
          </button>
        </form>
      </div>

      {/* Actions */}
      <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-[1.6fr_1fr]">
        <button
          type="button"
          onClick={() => onRequestHarvest(batch)}
          className={`min-h-[46px] rounded-xl px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition-colors ${
            isSolid
              ? 'bg-brand-700 hover:bg-brand-800 active:bg-shell-bg'
              : 'bg-hydro-700 hover:bg-hydro-900 active:bg-hydro-900'
          }`}
        >
          Selesaikan &amp; Catat Hasil Panen
        </button>
        <button
          type="button"
          onClick={() => onRequestCancel(batch)}
          className="min-h-[46px] rounded-xl border border-surface-input bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 active:bg-slate-100"
        >
          Batalkan Batch
        </button>
      </div>
    </article>
  );
}
