import { FileSpreadsheet } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Batch } from '../../types/monitoring';

export interface BatchHistoryTableProps {
  archivedBatches: Batch[];
}

function formatDateShort(ts: number | null): string {
  if (!ts) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(ts));
}

export function BatchHistoryTable({ archivedBatches }: BatchHistoryTableProps) {
  return (
    <section className="pro-card p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-extrabold text-[#0F1F16]">
          Arsip Batch Produksi (Panen &amp; Dibatalkan)
        </h2>
        <span className="text-xs font-semibold text-slate-600">
          {archivedBatches.length} arsip tersimpan
        </span>
      </div>

      {archivedBatches.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-surface-border bg-surface-canvas p-6 text-center text-sm text-slate-500">
          Belum ada arsip Batch Produksi yang selesai dipanen atau dibatalkan.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-surface-border bg-surface-canvas text-slate-600">
                <th className="rounded-l-lg px-3.5 py-2.5 font-bold">Kode Batch</th>
                <th className="px-3.5 py-2.5 font-bold">Jenis</th>
                <th className="px-3.5 py-2.5 font-bold">Status</th>
                <th className="px-3.5 py-2.5 font-bold">Bahan Masuk</th>
                <th className="px-3.5 py-2.5 font-bold">Hasil Panen</th>
                <th className="px-3.5 py-2.5 font-bold">Periode Fermentasi</th>
                <th className="px-3.5 py-2.5 font-bold">Catatan</th>
                <th className="rounded-r-lg px-3.5 py-2.5 text-right font-bold">Aksi Laporan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {archivedBatches.map((batch) => {
                const ratio =
                  batch.harvestYield !== null && batch.inputAmount > 0
                    ? Math.round((batch.harvestYield / batch.inputAmount) * 100)
                    : null;

                return (
                  <tr key={batch.id} className="hover:bg-surface-canvas/50">
                    <td className="metric-value px-3.5 py-3 font-bold text-[#0F1F16]">
                      {batch.code}
                    </td>
                    <td className="px-3.5 py-3 font-semibold text-slate-700">
                      {batch.type === 'solid' ? 'Pupuk Padat' : 'Pupuk Cair'}
                    </td>
                    <td className="px-3.5 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          batch.status === 'harvested'
                            ? 'bg-brand-100 text-brand-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {batch.status === 'harvested' ? 'PANEN' : 'DIBATALKAN'}
                      </span>
                    </td>
                    <td className="metric-value px-3.5 py-3 text-slate-700">
                      {batch.inputAmount} {batch.inputUnit}
                    </td>
                    <td className="metric-value px-3.5 py-3 font-semibold text-[#0F1F16]">
                      {batch.harvestYield !== null
                        ? `${batch.harvestYield} ${batch.harvestUnit}${ratio !== null ? ` (${ratio}%)` : ''}`
                        : '-'}
                    </td>
                    <td className="metric-value px-3.5 py-3 text-slate-600">
                      {formatDateShort(batch.startDate)} - {formatDateShort(batch.actualHarvestDate)}
                    </td>
                    <td className="metric-value px-3.5 py-3 text-slate-600">
                      {batch.notes.length}
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      <Link
                        to={`/history?batchId=${encodeURIComponent(batch.id)}`}
                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                          batch.type === 'solid'
                            ? 'border-brand-500/50 bg-brand-50 text-brand-800 hover:bg-brand-100'
                            : 'border-hydro-200 bg-hydro-50 text-hydro-900 hover:bg-hydro-200/40'
                        }`}
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                        <span>Lihat Riwayat &amp; Export</span>
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
