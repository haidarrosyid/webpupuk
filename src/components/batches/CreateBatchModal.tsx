import { X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Batch, BatchType, CreateBatchInput } from '../../types/monitoring';

export interface CreateBatchModalProps {
  open: boolean;
  type: BatchType;
  existingBatches: Batch[];
  createdBy: string;
  onSubmit: (input: CreateBatchInput) => Promise<void>;
  onClose: () => void;
}

function toDateInputValue(ts: number): string {
  const d = new Date(ts);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function suggestBatchCode(type: BatchType, existing: Batch[]): string {
  const prefix = type === 'solid' ? 'PDT' : 'CIR';
  const year = new Date().getFullYear();
  const count = existing.filter((b) => b.type === type).length + 1;
  return `${prefix}-${year}-${String(count).padStart(3, '0')}`;
}

export function CreateBatchModal({
  open,
  type,
  existingBatches,
  createdBy,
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

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = Number(inputAmount);
    const startMs = new Date(`${startDateStr}T00:00:00`).getTime();
    const targetMs = new Date(`${targetDateStr}T00:00:00`).getTime();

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
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat Batch Produksi baru.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D261C]/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-batch-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-surface-border bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <h2 id="create-batch-title" className="text-lg font-extrabold text-[#0F1F16]">
            Mulai Batch Produksi {isSolid ? 'Pupuk Padat' : 'Pupuk Cair'}
          </h2>
          <button
            type="button"
            aria-label="Tutup modal"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="batch-code" className="block text-xs font-bold text-[#0F1F16]">
                Kode Batch
              </label>
              <input
                id="batch-code"
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="metric-value mt-1 min-h-[44px] w-full rounded-xl border border-surface-border px-3 text-sm"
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
                value={inputAmount}
                onChange={(e) => setInputAmount(e.target.value)}
                placeholder={isSolid ? 'Contoh: 85' : 'Contoh: 160'}
                className="metric-value mt-1 min-h-[44px] w-full rounded-xl border border-surface-border px-3 text-sm"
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
                value={startDateStr}
                onChange={(e) => setStartDateStr(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-surface-border px-3 text-sm"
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
                value={targetDateStr}
                onChange={(e) => setTargetDateStr(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-surface-border px-3 text-sm"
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
              value={inputMaterialDesc}
              onChange={(e) => setInputMaterialDesc(e.target.value)}
              placeholder={
                isSolid
                  ? 'Contoh: Sampah organik pasar + serbuk gergaji + EM4'
                  : 'Contoh: Lindi organik + molase + bioaktivator EM4'
              }
              className="mt-1 w-full rounded-xl border border-surface-border p-3 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`min-h-[44px] rounded-xl px-5 text-sm font-bold text-white ${
                isSolid ? 'bg-brand-700 hover:bg-brand-800' : 'bg-hydro-600 hover:bg-hydro-700'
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
