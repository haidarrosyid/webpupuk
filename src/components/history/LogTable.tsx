import { useEffect, useMemo, useState } from 'react';
import { calculateTankLevel } from '../../domain/tankCalculations';
import type { SensorLog, SystemConfig } from '../../types/monitoring';

export interface LogTableProps {
  logs: SensorLog[];
  config: SystemConfig;
  loading?: boolean;
}

const PAGE_SIZE = 25;

function formatWibTable(ts: number): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(ts));
}

function activeActuatorsLabel(act: SensorLog['actuators']): string {
  const list: string[] = [];
  if (act.shredder) list.push('Pencacah');
  if (act.waterPump) list.push('Pompa Air');
  if (act.mixerRunning) list.push('Pengaduk');
  if (act.dosingPhUp) list.push('pH UP');
  if (act.dosingPhDown) list.push('pH DOWN');
  return list.length > 0 ? list.join(', ') : '-';
}

export function LogTable({ logs, config, loading = false }: LogTableProps) {
  const [page, setPage] = useState(1);

  const sortedNewest = useMemo(
    () => [...logs].sort((a, b) => b.timestamp - a.timestamp),
    [logs],
  );
  const totalPages = Math.max(1, Math.ceil(sortedNewest.length / PAGE_SIZE));

  useEffect(() => {
    setPage(1);
  }, [logs]);

  const startIdx = (page - 1) * PAGE_SIZE;
  const pageRows = sortedNewest.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <section className="pro-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-extrabold text-[#0F1F16]">
          Tabel Log Sensor (Urutan Terbaru · Paginasi 25 Baris)
        </h2>
        <span className="text-xs font-semibold text-slate-600">
          Total <span className="metric-value">{sortedNewest.length}</span> Log Sensor
        </span>
      </div>

      {loading ? (
        <div
          role="status"
          className="mt-4 rounded-xl border border-surface-border bg-surface-canvas p-8 text-center text-sm font-semibold text-slate-700"
        >
          Memuat daftar Log Sensor...
        </div>
      ) : sortedNewest.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-surface-input bg-surface-canvas p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">
            Belum ada Log Sensor pada rentang ini.
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Coba pilih Batch Produksi lain atau perluas rentang tanggal.
          </p>
        </div>
      ) : (
        <>
          <p className="mt-2 text-xs text-slate-600 xl:hidden">
            Geser tabel ke kanan untuk melihat pH, TDS, tangki, daya, dan status aktuator.
          </p>
          <div className="mt-3 overflow-x-auto sm:mt-4">
            <table
              aria-label="Tabel riwayat Log Sensor TPST UNDIP"
              className="w-full min-w-[880px] border-collapse text-left text-xs"
            >
              <thead>
                <tr className="border-b border-surface-border bg-surface-canvas text-slate-600">
                  <th scope="col" className="rounded-l-lg px-3 py-2.5 font-bold">Waktu WIB</th>
                  <th scope="col" className="px-3 py-2.5 font-bold">Sumber</th>
                  <th scope="col" className="px-3 py-2.5 font-bold">N / P / K</th>
                  <th scope="col" className="px-3 py-2.5 font-bold">Suhu</th>
                  <th scope="col" className="px-3 py-2.5 font-bold">Lembap</th>
                  <th scope="col" className="px-3 py-2.5 font-bold">pH</th>
                  <th scope="col" className="px-3 py-2.5 font-bold">TDS</th>
                  <th scope="col" className="px-3 py-2.5 font-bold">Tangki</th>
                  <th scope="col" className="px-3 py-2.5 font-bold">Daya</th>
                  <th scope="col" className="rounded-r-lg px-3 py-2.5 font-bold">Aktuator Aktif</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {pageRows.map((row) => {
                  const tank = calculateTankLevel(row.liquid.distanceCm, config);
                  const sourceMeta =
                    row.source === 'manual'
                      ? { label: 'Manual', cls: 'bg-brand-100 text-brand-800' }
                      : row.source === 'auto'
                        ? { label: 'Otomatis', cls: 'bg-amber-100 text-amber-900' }
                        : { label: 'Berkala', cls: 'bg-slate-200 text-slate-700' };

                  return (
                    <tr key={row.id} className="hover:bg-surface-canvas/50">
                      <td className="metric-value whitespace-nowrap px-3 py-2.5 text-slate-700">
                        {formatWibTable(row.timestamp)}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${sourceMeta.cls}`}>
                          {sourceMeta.label}
                        </span>
                      </td>
                      <td className="metric-value px-3 py-2.5 text-slate-800">
                        {row.solid.nitrogen}/{row.solid.phosphorus}/{row.solid.potassium}
                      </td>
                      <td className="metric-value px-3 py-2.5">{row.solid.temperature.toFixed(1)}°C</td>
                      <td
                        className={`metric-value whitespace-nowrap px-3 py-2.5 font-semibold ${
                          row.solid.moisture < config.moistureThreshold ? 'text-amber-800' : 'text-slate-800'
                        }`}
                      >
                        {row.solid.moisture.toFixed(1)}%
                        {row.solid.moisture < config.moistureThreshold && (
                          <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 font-sans text-[11px] font-bold text-amber-900">
                            Rendah
                          </span>
                        )}
                      </td>
                      <td
                        className={`metric-value whitespace-nowrap px-3 py-2.5 font-semibold ${
                          row.liquid.ph < config.phMin || row.liquid.ph > config.phMax
                            ? 'text-amber-800'
                            : 'text-slate-800'
                        }`}
                      >
                        {row.liquid.ph.toFixed(1)}
                        {row.liquid.ph < config.phMin && (
                          <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 font-sans text-[11px] font-bold text-amber-900">
                            Asam
                          </span>
                        )}
                        {row.liquid.ph > config.phMax && (
                          <span className="ml-1 rounded bg-indigo-100 px-1.5 py-0.5 font-sans text-[11px] font-bold text-indigo-900">
                            Basa
                          </span>
                        )}
                      </td>
                      <td className="metric-value px-3 py-2.5">{row.liquid.tds} ppm</td>
                      <td className="metric-value px-3 py-2.5">
                        {Math.round(tank.levelPercent)}% ({tank.volumeLiters}L)
                      </td>
                      <td className="metric-value px-3 py-2.5">{row.power.powerW.toFixed(1)} W</td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {activeActuatorsLabel(row.actuators)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span className="metric-value">
              Menampilkan {startIdx + 1} - {Math.min(startIdx + PAGE_SIZE, sortedNewest.length)} dari{' '}
              {sortedNewest.length} Log Sensor · Halaman {page} dari {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-[44px] rounded-lg border border-surface-input bg-white px-3.5 font-semibold text-slate-700 hover:bg-surface-canvas active:bg-slate-100 disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[44px] rounded-lg border border-surface-input bg-white px-3.5 font-semibold text-slate-700 hover:bg-surface-canvas active:bg-slate-100 disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600"
              >
                Berikutnya
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
