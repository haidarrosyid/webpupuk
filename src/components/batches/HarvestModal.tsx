import { X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useDialogFocusTrap } from '../../hooks/useDialogFocusTrap';
import type { Batch, HarvestBatchInput } from '../../types/monitoring';
import { toDateInputValue } from '../../utils/dateFormatting';

export interface HarvestModalProps {
  batch: Batch | null;
  author: string;
  onSubmit: (batchId: string, input: HarvestBatchInput) => Promise<void>;
  onClose: () => void;
}

export function HarvestModal({ batch, author, onSubmit, onClose }: HarvestModalProps) {
  const [yieldValue, setYieldValue] = useState('');
  const [dateStr, setDateStr] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const yieldInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!batch) return;
    setYieldValue('');
    setDateStr(toDateInputValue(Date.now()));
    setNote('');
    setError(null);
  }, [batch?.id]);

  useDialogFocusTrap({
    open: batch !== null,
    dialogRef,
    initialFocusRef: yieldInputRef,
    disableEscape: submitting,
    onClose,
  });

  if (!batch) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedYield = Number(yieldValue);
    if (!Number.isFinite(parsedYield) || parsedYield < 0) {
      setError('Jumlah hasil panen harus berupa angka non-negatif.');
      return;
    }

    const actualMs = new Date(`${dateStr}T23:59:59.999`).getTime();
    if (!Number.isFinite(actualMs) || actualMs < batch.startDate) {
      setError('Tanggal panen aktual tidak boleh lebih awal dari tanggal mulai batch.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(batch.id, {
        harvestYield: parsedYield,
        actualHarvestDate: actualMs,
        harvestNote: note.trim() || undefined,
        author,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan hasil panen.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D261C]/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="harvest-modal-title"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-surface-border bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="harvest-modal-title" className="text-lg font-extrabold text-[#0F1F16]">
              Catat Hasil Panen Batch
            </h2>
            <p className="metric-value text-xs text-slate-600">
              {batch.code} · Bahan masuk {batch.inputAmount} {batch.inputUnit}
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup modal panen"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-surface-input text-slate-700 hover:bg-slate-50 active:bg-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-amber-400 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950"
          >
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div>
            <label htmlFor="harvest-yield" className="block text-xs font-bold text-[#0F1F16]">
              Jumlah Hasil Panen ({batch.harvestUnit})
            </label>
            <input
              ref={yieldInputRef}
              id="harvest-yield"
              type="number"
              step="0.1"
              min="0"
              required
              value={yieldValue}
              onChange={(e) => setYieldValue(e.target.value)}
              placeholder={`Contoh: ${Math.round(batch.inputAmount * 0.7)}`}
              className="metric-value mt-1 min-h-[44px] w-full rounded-xl border border-surface-input bg-white px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="harvest-date" className="block text-xs font-bold text-[#0F1F16]">
              Tanggal Panen Aktual
            </label>
            <input
              id="harvest-date"
              type="date"
              required
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-surface-input bg-white px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="harvest-note" className="block text-xs font-bold text-[#0F1F16]">
              Catatan Panen (Opsional)
            </label>
            <textarea
              id="harvest-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tekstur, warna, atau kualitas hasil panen..."
              className="mt-1 w-full rounded-xl border border-surface-input bg-white p-3 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-surface-input bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 active:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-xl bg-brand-700 px-5 text-sm font-bold text-white transition-colors hover:bg-brand-800 active:bg-shell-bg"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Hasil Panen'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
