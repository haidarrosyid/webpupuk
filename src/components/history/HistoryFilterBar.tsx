import { Download } from 'lucide-react';
import type { Batch } from '../../types/monitoring';

export type HistoryFilterMode = 'batch' | 'range';

export interface HistoryFilterBarProps {
  mode: HistoryFilterMode;
  batches: Batch[];
  selectedBatchId: string;
  startDateStr: string;
  endDateStr: string;
  totalLogs: number;
  loading: boolean;
  onModeChange: (mode: HistoryFilterMode) => void;
  onSelectBatch: (batchId: string) => void;
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;
  onExportCsv: () => void;
}

export function HistoryFilterBar({
  mode,
  batches,
  selectedBatchId,
  startDateStr,
  endDateStr,
  totalLogs,
  loading,
  onModeChange,
  onSelectBatch,
  onStartDateChange,
  onEndDateChange,
  onExportCsv,
}: HistoryFilterBarProps) {
  return (
    <header className="pro-card space-y-4 p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-[#0F1F16] sm:text-2xl">
            Riwayat Log Sensor &amp; Export CSV
          </h1>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            {loading ? (
              'Memuat Log Sensor...'
            ) : (
              <>
                <span className="metric-value font-semibold">{totalLogs}</span> rekaman ditemukan
                (maks 2.000 titik / query · downsampling grafik &lt;= 300 titik)
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="inline-flex rounded-xl border border-surface-input bg-surface-canvas p-1"
            role="group"
            aria-label="Mode filter riwayat"
          >
            <button
              type="button"
              aria-pressed={mode === 'batch'}
              onClick={() => onModeChange('batch')}
              className={`min-h-[44px] rounded-lg px-3.5 text-xs font-bold transition-colors ${
                mode === 'batch'
                  ? 'bg-brand-700 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-white active:bg-slate-100'
              }`}
            >
              Per Batch
            </button>
            <button
              type="button"
              aria-pressed={mode === 'range'}
              onClick={() => onModeChange('range')}
              className={`min-h-[44px] rounded-lg px-3.5 text-xs font-bold transition-colors ${
                mode === 'range'
                  ? 'bg-brand-700 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-white active:bg-slate-100'
              }`}
            >
              Rentang Tanggal
            </button>
          </div>

          <button
            type="button"
            disabled={loading || totalLogs === 0}
            onClick={onExportCsv}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-brand-700 px-4 py-2 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-brand-800 active:bg-shell-bg disabled:bg-slate-200 disabled:text-slate-600"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export CSV (Excel)</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-surface-border pt-3.5 sm:flex-row sm:items-end">
        {mode === 'batch' ? (
          <div className="w-full sm:max-w-md">
            <label htmlFor="history-batch-select" className="block text-xs font-bold text-[#0F1F16]">
              Pilih Batch Produksi
            </label>
            <select
              id="history-batch-select"
              value={selectedBatchId}
              onChange={(e) => onSelectBatch(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-surface-input bg-white px-3 text-sm font-medium text-[#0F1F16]"
            >
              {batches.length === 0 ? (
                <option value="">Belum ada Batch Produksi</option>
              ) : (
                batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} ({b.type === 'solid' ? 'Pupuk Padat' : 'Pupuk Cair'} ·{' '}
                    {b.status === 'active'
                      ? 'Aktif'
                      : b.status === 'harvested'
                        ? 'Panen'
                        : 'Dibatalkan'}
                    )
                  </option>
                ))
              )}
            </select>
          </div>
        ) : (
          <div className="grid w-full grid-cols-1 gap-3 sm:max-w-md sm:grid-cols-2">
            <div>
              <label htmlFor="history-start-date" className="block text-xs font-bold text-[#0F1F16]">
                Tanggal Mulai
              </label>
              <input
                id="history-start-date"
                type="date"
                value={startDateStr}
                onChange={(e) => onStartDateChange(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-surface-input bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="history-end-date" className="block text-xs font-bold text-[#0F1F16]">
                Tanggal Akhir
              </label>
              <input
                id="history-end-date"
                type="date"
                value={endDateStr}
                onChange={(e) => onEndDateChange(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-surface-input bg-white px-3 text-sm"
              />
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
