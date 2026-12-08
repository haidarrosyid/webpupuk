import { FileSpreadsheet } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Batch } from '../../types/monitoring';
import { formatDateShort } from '../../utils/dateFormatting';

export interface BatchHistoryTableProps {
  archivedBatches: Batch[];
}

export function BatchHistoryTable({ archivedBatches }: BatchHistoryTableProps) {
  return (
    <section className="pro-card p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-extrabold text-[#0F1F16]">
          Arsip Batch Produksi (Panen &amp; Dibatalkan)
        </h2>
        <span className="text-xs font-semibold text-slate-600">
          <span className="metric-value">{archivedBatches.length}</span> arsip tersimpan
        </span>
      </div>

      {archivedBatches.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-surface-input bg-surface-canvas p-6 text-center text-sm text-slate-600">
          Belum ada arsip Batch Produksi yang selesai dipanen atau dibatalkan.
        </p>
      ) : (
        <>
          <p className="mt-2 text-xs text-slate-600 lg:hidden">
            Geser tabel ke kanan untuk melihat hasil panen dan tombol laporan CSV.
          </p>
          <div className="mt-3 overflow-x-auto sm:mt-4">
            <table
              aria-label="Tabel arsip Batch Produksi TPST UNDIP"
              className="w-full min-w-[760px] border-collapse text-left text-xs"
            >
              <thead>
                <tr className="border-b border-surface-border bg-surface-canvas text-slate-600">
                  <th scope="col" className="rounded-l-lg px-3.5 py-2.5 font-bold whitespace-nowrap">Kode Batch</th>
                  <th scope="col" className="px-3.5 py-2.5 font-bold whitespace-nowrap">Jenis</th>
                  <th scope="col" className="px-3.5 py-2.5 font-bold whitespace-nowrap">Status</th>
                  <th scope="col" className="px-3.5 py-2.5 font-bold whitespace-nowrap">Bahan Masuk</th>
                  <th scope="col" className="px-3.5 py-2.5 font-bold whitespace-nowrap">Hasil Panen</th>
                  <th scope="col" className="px-3.5 py-2.5 font-bold whitespace-nowrap">Periode Fermentasi</th>
                  <th scope="col" className="px-3.5 py-2.5 font-bold whitespace-nowrap">Catatan</th>
                  <th scope="col" className="rounded-r-lg px-3.5 py-2.5 text-right font-bold whitespace-nowrap">Aksi Laporan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {archivedBatches.map((batch) => {
                  const hasValidYield =
                    batch.harvestYield != null && Number.isFinite(batch.harvestYield);
                  const ratio =
                    hasValidYield && batch.inputAmount > 0
                      ? Math.round(((batch.harvestYield as number) / batch.inputAmount) * 100)
                      : null;

                  return (
                    <tr key={batch.id} className="hover:bg-surface-canvas/50">
                      <td className="metric-value whitespace-nowrap px-3.5 py-3 font-bold text-[#0F1F16]">
                        {batch.code}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 font-semibold text-slate-700">
                        {batch.type === 'solid' ? 'Pupuk Padat' : 'Pupuk Cair'}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3">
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
                      <td className="metric-value whitespace-nowrap px-3.5 py-3 text-slate-700">
                        {batch.inputAmount} {batch.inputUnit}
                      </td>
                      <td className="metric-value whitespace-nowrap px-3.5 py-3 font-semibold text-[#0F1F16]">
                        {hasValidYield
                          ? `${batch.harvestYield} ${batch.harvestUnit}${ratio !== null ? ` (${ratio}%)` : ''}`
                          : '-'}
                      </td>
                      <td className="metric-value whitespace-nowrap px-3.5 py-3 text-slate-600">
                        {formatDateShort(batch.startDate)} - {formatDateShort(batch.actualHarvestDate)}
                      </td>
                      <td className="metric-value whitespace-nowrap px-3.5 py-3 text-slate-600">
                        {batch.notes.length}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-right">
                        <Link
                          to={`/history?batchId=${encodeURIComponent(batch.id)}`}
                          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                            batch.type === 'solid'
                              ? 'border-brand-700/50 bg-brand-50 text-brand-800 hover:bg-brand-100'
                              : 'border-hydro-700/50 bg-hydro-50 text-hydro-900 hover:bg-hydro-200/40'
                          }`}
                        >
                          <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Lihat Riwayat &amp; Export</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
