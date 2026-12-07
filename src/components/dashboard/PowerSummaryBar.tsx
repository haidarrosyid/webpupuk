import { Zap } from 'lucide-react';
import type { PowerReading } from '../../types/monitoring';

export interface PowerSummaryBarProps {
  power: PowerReading;
}

export function PowerSummaryBar({ power }: PowerSummaryBarProps) {
  const metrics = [
    { label: 'Tegangan AC', value: `${power.voltageV.toFixed(1)} V` },
    { label: 'Arus Beban', value: `${power.currentA.toFixed(2)} A` },
    { label: 'Daya Aktif', value: `${power.powerW.toFixed(1)} W` },
    { label: 'Energi Akumulasi', value: `${power.energyKwh.toFixed(2)} kWh` },
  ];

  return (
    <section className="pro-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-amber-700" aria-hidden="true" />
          <h2 className="text-sm font-extrabold text-[#0F1F16]">
            Monitoring Daya Listrik (PZEM-004T)
          </h2>
        </div>
        <span className="text-xs text-slate-600">
          Pencatatan energi sistem TPST (fokus monitoring v1, tanpa alert overload)
        </span>
      </div>

      <div className="mt-3.5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-surface-border bg-surface-canvas/70 px-4 py-3"
          >
            <div className="text-xs font-medium text-slate-600">{item.label}</div>
            <div className="metric-value mt-1 text-lg font-extrabold text-[#0F1F16]">
              {item.value}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
