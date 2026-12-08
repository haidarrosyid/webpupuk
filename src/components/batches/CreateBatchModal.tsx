import { X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useDialogFocusTrap } from '../../hooks/useDialogFocusTrap';
import type { Batch, BatchType, CreateBatchInput } from '../../types/monitoring';
import { parseWibDateStartMs, toDateInputValue } from '../../utils/dateFormatting';

export interface CreateBatchModalProps {
  open: boolean;
  type: BatchType;
  existingBatches: Batch[];
  createdBy: string;
  createdByName?: string;
  onSubmit: (input: CreateBatchInput) => Promise<void>;
  onClose: () => void;
}

function suggestBatchCode(type: BatchType, existing: Batch[]): string {
  const prefix = type === 'solid' ? 'PDT' : 'CIR';
  const year = toDateInputValue(Date.now()).slice(0, 4) || String(new Date().getFullYear());
  const codePattern = new RegExp(`^${prefix}-${year}-(\\d+)$`, 'i');
  const existingCodes = new Set(existing.map((b) => b.code.trim().toUpperCase()));
  let maxSeq = 0;
  for (const batch of existing) {
    if (batch.type !== type) continue;
    const match = codePattern.exec(batch.code.trim());
    if (match) {
      const seq = Number(match[1]);
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  let candidateSeq = Math.max(maxSeq + 1, existing.filter((b) => b.type === type).length + 1);
  let candidate = `${prefix}-${year}-${String(candidateSeq).padStart(3, '0')}`;
  while (existingCodes.has(candidate.toUpperCase())) {
    candidateSeq += 1;
    candidate = `${prefix}-${year}-${String(candidateSeq).padStart(3, '0')}`;
  }
  return candidate;
}

export function CreateBatchModal({
  open,
  type,
  existingBatches,
  createdBy,
  createdByName,
  onSubmit,
  onClose,
}: CreateBatchModalProps) {
  const isSolid = type === 'solid';
  const defaultUnit = isSolid ? 'kg' : 'L';
  const defaultDurationDays = isSolid ? 14 : 10;

  const [code, setCode] = useState('');
  const [startDateStr, setStartDateStr] = useState('');
  const [targetDateStr, setTargetDateStr] = useState('');
  const [inputMaterialDesc, setInputMaterialDesc] = useState('');
  const [inputAmount, setInputAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const prevOpenRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const codeInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!justOpened) return;
    const now = Date.now();
    setCode(suggestBatchCode(type, existingBatches));
    setStartDateStr(toDateInputValue(now));
    setTargetDateStr(toDateInputValue(now + defaultDurationDays * 86_400_000));
    setInputMaterialDesc('');
    setInputAmount('');
    setError(null);
  }, [open, type, existingBatches, defaultDurationDays]);

  useDialogFocusTrap({
    open,
    dialogRef,
    initialFocusRef: codeInputRef,
    disableEscape: submitting,
    onClose,
  });

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = Number(inputAmount);
    let startMs = parseWibDateStartMs(startDateStr);
    const targetMs = parseWibDateStartMs(targetDateStr);

    // Prevent ADR-0002 same-day log overlap when starting a new batch on the same WIB date
    // that a previous same-type batch was harvested/cancelled.
    if (Number.isFinite(startMs)) {
      const sameDayFinishedEnd = existingBatches
        .filter(
          (b) =>
            b.type === type &&
            b.status !== 'active' &&
            typeof b.actualHarvestDate === 'number' &&
            toDateInputValue(b.actualHarvestDate) === startDateStr,
        )
        .reduce((maxEnd, b) => Math.max(maxEnd, b.actualHarvestDate ?? 0), 0);
      if (sameDayFinishedEnd > 0) {
        startMs = Math.max(startMs, sameDayFinishedEnd + 1);
      }
    }

    if (!code.trim()) {
      setError('Kode batch wajib diisi.');
      return;
    }
    if (!inputMaterialDesc.trim()) {
      setError('Deskripsi bahan masuk wajib diisi.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Jumlah bahan masuk harus lebih dari 0.');
      return;
    }
    if (!Number.isFinite(startMs) || !Number.isFinite(targetMs) || targetMs <= startMs) {
      setError('Target tanggal panen harus lebih besar dari tanggal mulai.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        code: code.trim(),
        type,
        startDate: startMs,
        targetHarvestDate: targetMs,
        inputMaterialDesc: inputMaterialDesc.trim(),
        inputAmount: parsedAmount,
        inputUnit: defaultUnit,
        createdBy,
        ...(createdByName ? { createdByName } : {}),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat Batch Produksi baru.');
    } finally {
      setSubmitting(false);
    }
  };

  const errorId = error ? 'create-batch-error' : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-shell-bg/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-batch-title"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-surface-border bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="create-batch-title" className="text-lg font-extrabold text-[#0F1F16]">
            Mulai Batch Produksi {isSolid ? 'Pupuk Padat' : 'Pupuk Cair'}
          </h2>
          <button
            type="button"
            aria-label="Tutup modal"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-surface-input text-slate-700 hover:bg-slate-50 active:bg-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div
            id="create-batch-error"
            role="alert"
            className="mt-4 rounded-xl border border-amber-400 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950"
          >
            {error}
          </div>
        )}

        <form noValidate onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="batch-code" className="block text-xs font-bold text-[#0F1F16]">
                Kode Batch
              </label>
              <input
                ref={codeInputRef}
                id="batch-code"
                type="text"
                required
                aria-invalid={Boolean(error)}
                aria-describedby={errorId}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="metric-value mt-1 min-h-[44px] w-full rounded-xl border border-surface-input bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="batch-amount" className="block text-xs font-bold text-[#0F1F16]">
                Jumlah Bahan Masuk ({defaultUnit})
              </label>
              <input
                id="batch-amount"
                type="number"
                step="0.1"
                min="0.1"
                required
                aria-invalid={Boolean(error)}
                aria-describedby={errorId}
                value={inputAmount}
                onChange={(e) => setInputAmount(e.target.value)}
                placeholder={isSolid ? 'Contoh: 85' : 'Contoh: 160'}
                className="metric-value mt-1 min-h-[44px] w-full rounded-xl border border-surface-input bg-white px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="batch-start" className="block text-xs font-bold text-[#0F1F16]">
                Tanggal Mulai
              </label>
              <input
                id="batch-start"
                type="date"
                required
                aria-invalid={Boolean(error)}
                aria-describedby={errorId}
                value={startDateStr}
                onChange={(e) => setStartDateStr(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-surface-input bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="batch-target" className="block text-xs font-bold text-[#0F1F16]">
                Target Tanggal Panen
              </label>
              <input
                id="batch-target"
                type="date"
                required
                aria-invalid={Boolean(error)}
                aria-describedby={errorId}
                value={targetDateStr}
                onChange={(e) => setTargetDateStr(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-surface-input bg-white px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="batch-desc" className="block text-xs font-bold text-[#0F1F16]">
              Deskripsi Bahan Masuk
            </label>
            <textarea
              id="batch-desc"
              rows={3}
              required
              aria-invalid={Boolean(error)}
              aria-describedby={errorId}
              value={inputMaterialDesc}
              onChange={(e) => setInputMaterialDesc(e.target.value)}
              placeholder={
                isSolid
                  ? 'Contoh: Sampah organik pasar + serbuk gergaji + EM4'
                  : 'Contoh: Lindi organik + molase + bioaktivator EM4'
              }
              className="mt-1 w-full rounded-xl border border-surface-input bg-white p-3 text-sm"
            />
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-surface-input bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 active:bg-slate-100 disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`min-h-[44px] rounded-xl px-5 text-sm font-bold text-white transition-colors disabled:border disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600 ${
                isSolid
                  ? 'bg-brand-700 hover:bg-brand-800 active:bg-shell-bg'
                  : 'bg-hydro-700 hover:bg-hydro-900 active:bg-hydro-900'
              }`}
            >
              {submitting ? 'Menyimpan...' : 'Mulai Batch Baru'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
