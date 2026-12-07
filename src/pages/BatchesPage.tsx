import { useMemo, useState } from 'react';
import { ActiveBatchCard } from '../components/batches/ActiveBatchCard';
import { BatchHistoryTable } from '../components/batches/BatchHistoryTable';
import { CreateBatchModal } from '../components/batches/CreateBatchModal';
import { HarvestModal } from '../components/batches/HarvestModal';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { useAuth } from '../contexts/AuthContext';
import { useMonitoring } from '../contexts/MonitoringContext';
import type { Batch, BatchType, CreateBatchInput, HarvestBatchInput } from '../types/monitoring';

export function BatchesPage() {
  const { repository, user } = useAuth();
  const { batches, nowMs } = useMonitoring();

  const [createType, setCreateType] = useState<BatchType | null>(null);
  const [harvestTarget, setHarvestTarget] = useState<Batch | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Batch | null>(null);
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

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setFeedbackError(null);
    try {
      await repository.cancelBatch(cancelTarget.id, 'Dibatalkan oleh pengguna', authorName);
      setCancelTarget(null);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Gagal membatalkan batch.');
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
            {activeCount} Batch Aktif
          </span>
          <span className="rounded-full border border-surface-border bg-surface-canvas px-3.5 py-1.5 text-slate-700">
            {archivedBatches.length} Arsip Batch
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ActiveBatchCard
          type="solid"
          batch={activeSolid}
          nowMs={nowMs}
          onStartNew={(t) => setCreateType(t)}
          onAddNote={handleAddNote}
          onRequestHarvest={(b) => setHarvestTarget(b)}
          onRequestCancel={(b) => setCancelTarget(b)}
        />

        <ActiveBatchCard
          type="liquid"
          batch={activeLiquid}
          nowMs={nowMs}
          onStartNew={(t) => setCreateType(t)}
          onAddNote={handleAddNote}
          onRequestHarvest={(b) => setHarvestTarget(b)}
          onRequestCancel={(b) => setCancelTarget(b)}
        />
      </div>

      <BatchHistoryTable archivedBatches={archivedBatches} />

      <CreateBatchModal
        open={createType !== null}
        type={createType ?? 'solid'}
        existingBatches={batches}
        createdBy={authorName}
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
        onConfirm={() => void handleConfirmCancel()}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
