import { useMemo, useState } from 'react';
import { ActiveBatchCard } from '../components/batches/ActiveBatchCard';
import { BatchHistoryTable } from '../components/batches/BatchHistoryTable';
import { CreateBatchModal } from '../components/batches/CreateBatchModal';
import { HarvestModal } from '../components/batches/HarvestModal';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { useAuth } from '../contexts/AuthContext';
import { useMonitoring, useNowMs } from '../contexts/MonitoringContext';
import type { Batch, BatchType, CreateBatchInput, HarvestBatchInput } from '../types/monitoring';

export function BatchesPage() {
  const { repository, user } = useAuth();
  const { batches, batchesLoading } = useMonitoring();
  const nowMs = useNowMs();

  const [createType, setCreateType] = useState<BatchType | null>(null);
  const [harvestTarget, setHarvestTarget] = useState<Batch | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Batch | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancellingBatch, setCancellingBatch] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const activeSolid = useMemo(
    () => batches.find((b) => b.type === 'solid' && b.status === 'active') ?? null,
    [batches],
  );
  const activeLiquid = useMemo(
    () => batches.find((b) => b.type === 'liquid' && b.status === 'active') ?? null,
    [batches],
  );
  const archivedBatches = useMemo(
    () => batches.filter((b) => b.status !== 'active'),
    [batches],
  );

  const activeCount = (activeSolid ? 1 : 0) + (activeLiquid ? 1 : 0);
  const authorName = user?.name ?? 'Operator TPST';
  const authorUid = user?.uid ?? 'uid_operator_01';

  const handleCreateBatch = async (input: CreateBatchInput) => {
    setFeedbackError(null);
    await repository.createBatch(input);
  };

  const handleAddNote = async (batchId: string, text: string) => {
    setFeedbackError(null);
    try {
      await repository.addBatchNote(batchId, authorName, text);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menambah Catatan Batch.';
      setFeedbackError(msg);
      throw err;
    }
  };

  const handleHarvest = async (batchId: string, input: HarvestBatchInput) => {
    setFeedbackError(null);
    await repository.harvestBatch(batchId, input);
  };

  const handleRequestCancel = (batch: Batch) => {
    setCancelReason('');
    setCancelTarget(batch);
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget || cancellingBatch) return;
    setFeedbackError(null);
    setCancellingBatch(true);
    try {
      const reasonText = cancelReason.trim() || 'Dibatalkan oleh pengguna';
      await repository.cancelBatch(cancelTarget.id, reasonText, authorName);
      setCancelTarget(null);
      setCancelReason('');
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Gagal membatalkan batch.');
    } finally {
      setCancellingBatch(false);
    }
  };

  return (
    <div className="space-y-4">
      <header className="pro-card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-[#0F1F16] sm:text-2xl">
            Manajemen Batch Produksi Paralel
          </h1>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            Maksimal 1 Batch Produksi aktif per jenis (Pupuk Padat &amp; Pupuk Cair paralel) ·
            Aturan All-in / All-out
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-500/40 bg-brand-50 px-3.5 py-1.5 text-brand-800">
            <span className="h-2 w-2 rounded-full bg-brand-500" aria-hidden="true" />
            <span className="metric-value">{activeCount}</span> Batch Aktif
          </span>
          <span className="rounded-full border border-surface-border bg-surface-canvas px-3.5 py-1.5 text-slate-700">
            <span className="metric-value">{archivedBatches.length}</span> Arsip Batch
          </span>
        </div>
      </header>

      {feedbackError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-400 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950"
        >
          {feedbackError}
        </div>
      )}

      {batchesLoading ? (
        <div
          role="status"
          aria-live="polite"
          className="pro-card border-hydro-200 bg-hydro-50 px-5 py-6 text-sm font-semibold text-hydro-900"
        >
          Memuat daftar Batch Produksi...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ActiveBatchCard
              type="solid"
              batch={activeSolid}
              nowMs={nowMs}
              onStartNew={(t) => setCreateType(t)}
              onAddNote={handleAddNote}
              onRequestHarvest={(b) => setHarvestTarget(b)}
              onRequestCancel={handleRequestCancel}
            />

            <ActiveBatchCard
              type="liquid"
              batch={activeLiquid}
              nowMs={nowMs}
              onStartNew={(t) => setCreateType(t)}
              onAddNote={handleAddNote}
              onRequestHarvest={(b) => setHarvestTarget(b)}
              onRequestCancel={handleRequestCancel}
            />
          </div>

          <BatchHistoryTable archivedBatches={archivedBatches} />
        </>
      )}

      <CreateBatchModal
        open={createType !== null}
        type={createType ?? 'solid'}
        existingBatches={batches}
        createdBy={authorUid}
        createdByName={authorName}
        onSubmit={handleCreateBatch}
        onClose={() => setCreateType(null)}
      />

      <HarvestModal
        batch={harvestTarget}
        author={authorName}
        onSubmit={handleHarvest}
        onClose={() => setHarvestTarget(null)}
      />

      <ConfirmModal
        open={cancelTarget !== null}
        title={`Batalkan Batch ${cancelTarget?.code ?? ''}?`}
        description="Batch yang dibatalkan akan dipindahkan ke Arsip Batch Produksi dan slot fermentasi dapat dipakai untuk batch baru."
        confirmLabel="Ya, Batalkan Batch"
        variant="warning"
        loading={cancellingBatch}
        onConfirm={() => void handleConfirmCancel()}
        onCancel={() => {
          if (!cancellingBatch) {
            setCancelTarget(null);
            setCancelReason('');
          }
        }}
      >
        <div className="mt-4">
          <label htmlFor="cancel-batch-reason" className="block text-xs font-bold text-[#0F1F16]">
            Alasan Pembatalan (Opsional)
          </label>
          <textarea
            id="cancel-batch-reason"
            rows={2}
            maxLength={400}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            disabled={cancellingBatch}
            placeholder="Contoh: Kontaminasi bahan baku atau jadwal ulang fermentasi..."
            className="mt-1 w-full rounded-xl border border-surface-input bg-white p-2.5 text-sm text-[#0F1F16] focus:border-brand-700 disabled:bg-slate-100"
          />
        </div>
      </ConfirmModal>
    </div>
  );
}
