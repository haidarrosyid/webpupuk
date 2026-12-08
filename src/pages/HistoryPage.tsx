import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  HistoryFilterBar,
  type HistoryFilterMode,
} from '../components/history/HistoryFilterBar';
import { LogTable } from '../components/history/LogTable';
import { SensorCharts } from '../components/history/SensorCharts';
import { useAuth } from '../contexts/AuthContext';
import { useMonitoring } from '../contexts/MonitoringContext';
import { generateSensorLogsCsv } from '../domain/csvExport';
import type { SensorLog } from '../types/monitoring';
import {
  parseWibDateEndMs,
  parseWibDateStartMs,
  toDateInputValue,
} from '../utils/dateFormatting';

const MAX_RECORDS = 2000;

function sanitizeFilenameSlug(raw: string): string {
  return raw.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'laporan';
}

export function HistoryPage() {
  const { repository } = useAuth();
  const { batches, batchesLoading, config } = useMonitoring();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlBatchId = searchParams.get('batchId') ?? '';
  const [mode, setMode] = useState<HistoryFilterMode>(
    urlBatchId || batches.length > 0 || batchesLoading ? 'batch' : 'range',
  );
  const [selectedBatchId, setSelectedBatchId] = useState<string>(urlBatchId);
  const [startDateStr, setStartDateStr] = useState<string>(() =>
    toDateInputValue(Date.now() - 10 * 86_400_000),
  );
  const [endDateStr, setEndDateStr] = useState<string>(() => toDateInputValue(Date.now()));
  const [logs, setLogs] = useState<SensorLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (urlBatchId) {
      setMode('batch');
      setSelectedBatchId(urlBatchId);
    }
  }, [urlBatchId]);

  useEffect(() => {
    if (mode === 'batch' && !selectedBatchId && batches.length > 0) {
      setSelectedBatchId(batches[0].id);
    }
  }, [mode, selectedBatchId, batches]);

  const selectedBatch = useMemo(
    () => batches.find((b) => b.id === selectedBatchId),
    [batches, selectedBatchId],
  );

  const selectedBatchStart = selectedBatch?.startDate ?? null;
  const selectedBatchEnd = selectedBatch?.actualHarvestDate ?? null;
  const hasSelectedBatch = Boolean(selectedBatch);

  const rangeValidationError = useMemo(() => {
    if (mode !== 'range') return null;
    const startMs = parseWibDateStartMs(startDateStr);
    const endMs = parseWibDateEndMs(endDateStr);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
      return 'Format tanggal filter tidak valid.';
    }
    if (startMs > endMs) {
      return 'Tanggal Mulai tidak boleh lebih besar dari Tanggal Akhir.';
    }
    return null;
  }, [mode, startDateStr, endDateStr]);

  const queryRange = useMemo(() => {
    if (mode === 'batch') {
      if (!hasSelectedBatch || selectedBatchStart === null) {
        return null;
      }
      return {
        startMs: selectedBatchStart,
        endMs: selectedBatchEnd ?? Date.now(),
      };
    }
    if (rangeValidationError) {
      return null;
    }
    const startMs = parseWibDateStartMs(startDateStr);
    const endMs = parseWibDateEndMs(endDateStr);
    return {
      startMs: Number.isFinite(startMs) ? startMs : 0,
      endMs: Number.isFinite(endMs) ? endMs : Date.now(),
    };
  }, [
    mode,
    hasSelectedBatch,
    selectedBatchStart,
    selectedBatchEnd,
    startDateStr,
    endDateStr,
    rangeValidationError,
  ]);

  useEffect(() => {
    let active = true;
    if (mode === 'batch' && batchesLoading) {
      setLoading(true);
      setError(null);
      return () => {
        active = false;
      };
    }
    if (!queryRange) {
      setLogs([]);
      setLoading(false);
      setError(rangeValidationError);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    repository
      .getSensorLogs(queryRange.startMs, queryRange.endMs, MAX_RECORDS)
      .then((result) => {
        if (!active) return;
        setLogs(result);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Gagal memuat riwayat Log Sensor.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [repository, queryRange, mode, batchesLoading, rangeValidationError]);

  const handleModeChange = (nextMode: HistoryFilterMode) => {
    setMode(nextMode);
    if (nextMode === 'range') {
      setSearchParams({});
    } else if (selectedBatchId) {
      setSearchParams({ batchId: selectedBatchId });
    }
  };

  const handleSelectBatch = (batchId: string) => {
    setSelectedBatchId(batchId);
    if (batchId) {
      setSearchParams({ batchId });
    } else {
      setSearchParams({});
    }
  };

  const handleExportCsv = () => {
    if (logs.length === 0) return;
    const csv = generateSensorLogsCsv(logs, config, mode === 'batch' ? selectedBatch : undefined);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const rawSlug =
      mode === 'batch' && selectedBatch
        ? selectedBatch.code
        : `${startDateStr}_${endDateStr}`;
    a.href = url;
    a.download = `laporan-tpst-${sanitizeFilenameSlug(rawSlug)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-4">
      <HistoryFilterBar
        mode={mode}
        batches={batches}
        selectedBatchId={selectedBatchId}
        startDateStr={startDateStr}
        endDateStr={endDateStr}
        totalLogs={logs.length}
        loading={loading}
        onModeChange={handleModeChange}
        onSelectBatch={handleSelectBatch}
        onStartDateChange={setStartDateStr}
        onEndDateChange={setEndDateStr}
        onExportCsv={handleExportCsv}
      />

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-amber-400 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950"
        >
          {error}
        </div>
      )}

      {logs.length >= MAX_RECORDS && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
          Catatan: Query dibatasi maksimal 2.000 rekaman terbaru untuk menjaga kinerja peramban.
          Persempit rentang tanggal jika ingin mengunduh arsip periode lebih panjang.
        </div>
      )}

      <SensorCharts logs={logs} config={config} loading={loading} />

      <LogTable logs={logs} config={config} loading={loading} />
    </div>
  );
}
