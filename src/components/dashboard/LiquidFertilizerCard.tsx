import { Droplet } from 'lucide-react';
import { evaluatePhZone } from '../../domain/alertRules';
import { calculateTankLevel } from '../../domain/tankCalculations';
import type {
  ActuatorReportedState,
  Batch,
  LiquidSensorReading,
  SystemConfig,
} from '../../types/monitoring';
import { getBatchProgressLabel } from '../../utils/dateFormatting';

export interface LiquidFertilizerCardProps {
  liquid: LiquidSensorReading;
  actuators: ActuatorReportedState;
  config: SystemConfig;
  activeBatch: Batch | null;
  nowMs: number;
}

export function LiquidFertilizerCard({
  liquid,
  actuators,
  config,
  activeBatch,
  nowMs,
}: LiquidFertilizerCardProps) {
  const phZone = evaluatePhZone(liquid.ph, config);
  const tank = calculateTankLevel(liquid.distanceCm, config);
  const clampedPhPercent = Math.min(98, Math.max(2, (liquid.ph / 14) * 100));

  const phZoneBadge =
    phZone === 'ideal'
      ? { label: `Ideal (${config.phMin.toFixed(0)}-${config.phMax.toFixed(0)})`, cls: 'bg-hydro-600 text-white' }
      : phZone === 'acid'
        ? { label: `Asam (< ${config.phMin.toFixed(1)})`, cls: 'bg-amber-600 text-white' }
        : { label: `Basa (> ${config.phMax.toFixed(1)})`, cls: 'bg-indigo-600 text-white' };

  return (
    <article className="pro-card flex flex-col gap-4 p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-hydro-50 text-hydro-600">
            <Droplet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#0F1F16]">Pupuk Cair</h2>
            <p className="text-xs text-slate-600">pH, TDS (ADS1115), JSN-SR04T &amp; Dosing pH</p>
          </div>
        </div>
        <span className="metric-value rounded-full border border-hydro-200 bg-hydro-50 px-3 py-1 text-xs font-bold text-hydro-900">
          {getBatchProgressLabel(activeBatch, nowMs)}
        </span>
      </div>

      {/* Main Split: Left (pH Spectrum + TDS) | Right (Tank Cutaway) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-3">
          {/* pH Spectrum Card */}
          <div className="rounded-xl border border-hydro-200 bg-hydro-50/50 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-hydro-900">pH Larutan Pupuk Cair</span>
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${phZoneBadge.cls}`}>
                {phZoneBadge.label}
              </span>
            </div>

            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="metric-value text-3xl font-extrabold text-[#0F1F16]">
                {liquid.ph.toFixed(1)}
              </span>
              <span className="text-xs font-semibold text-hydro-700">
                {actuators.emergencyStop
                  ? 'Dihentikan (Emergency Stop)'
                  : phZone === 'ideal'
                    ? 'Stabil · Dosing mati'
                    : phZone === 'acid'
                      ? 'Asam · Dosing pH UP aktif'
                      : 'Basa · Dosing pH DOWN aktif'}
              </span>
            </div>

            {/* 0..14 Spectrum Bar */}
            <div className="relative mt-4 pt-3">
              <div
                className="absolute top-0 -translate-x-1/2 text-[10px] font-black text-[#0F1F16]"
                style={{ left: `${clampedPhPercent}%` }}
                aria-hidden="true"
              >
                ▼
              </div>
              <div className="flex h-2.5 overflow-hidden rounded-full">
                <div
                  className="bg-orange-400"
                  style={{ width: `${Math.max(0, Math.min(100, (config.phMin / 14) * 100))}%` }}
                />
                <div
                  className="bg-emerald-500"
                  style={{
                    width: `${Math.max(0, Math.min(100, ((config.phMax - config.phMin) / 14) * 100))}%`,
                  }}
                />
                <div className="flex-1 bg-indigo-400" />
              </div>
              <div className="mt-1.5 flex justify-between text-[10px] font-semibold text-slate-600">
                <span>Asam &lt; {config.phMin.toFixed(0)}</span>
                <span className="text-emerald-700">
                  {config.phMin.toFixed(0)}-{config.phMax.toFixed(0)} Ideal
                </span>
                <span>Basa &gt; {config.phMax.toFixed(0)}</span>
              </div>
            </div>
          </div>

          {/* TDS Card */}
          <div className="rounded-xl border border-surface-border bg-surface-canvas/70 p-4">
            <div className="text-xs font-bold text-slate-700">Kepekatan Nutrisi (TDS)</div>
            <div className="metric-value mt-1.5 text-2xl font-extrabold text-[#0F1F16]">
              {liquid.tds} ppm
            </div>
            <p className="mt-1 text-[11px] text-slate-600">
              Pembacaan analog presisi via ADC ADS1115
            </p>
          </div>
        </div>

        {/* Cylindrical Tank Cutaway (JSN-SR04T) */}
        <div className="flex flex-col items-center justify-between rounded-xl border border-surface-border bg-surface-canvas/70 p-4">
          <div className="text-xs font-bold text-[#0F1F16]">Tangki JSN-SR04T</div>

          <div className="relative my-2 flex h-36 w-28 flex-col overflow-hidden rounded-2xl border-2 border-hydro-600 bg-white">
            {/* Blind Zone 20cm */}
            <div className="flex h-6 shrink-0 items-center justify-center border-b border-dashed border-amber-500 bg-amber-50 text-[10px] font-bold text-amber-900">
              Blind {config.tankFullDistanceCm}cm
            </div>
            {/* Effective Liquid Area */}
            <div className="relative flex flex-1 items-end bg-slate-50">
              {/* 95% High Safety Mark */}
              <div
                data-testid="tank-mark-95"
                className="pointer-events-none absolute inset-x-0 z-10 flex items-center justify-end border-t border-dashed border-amber-600/80 pr-1"
                style={{ bottom: '95%' }}
              >
                <span className="metric-value rounded bg-white/85 px-1 text-[9px] font-bold leading-tight text-amber-800">
                  95%
                </span>
              </div>
              {/* 15% Low Safety Mark */}
              <div
                data-testid="tank-mark-15"
                className="pointer-events-none absolute inset-x-0 z-10 flex items-center justify-end border-t border-dashed border-amber-600/80 pr-1"
                style={{ bottom: '15%' }}
              >
                <span className="metric-value rounded bg-white/85 px-1 text-[9px] font-bold leading-tight text-amber-800">
                  15%
                </span>
              </div>
              <div
                className="w-full bg-gradient-to-b from-cyan-400 to-hydro-600 transition-all duration-300"
                style={{ height: `${tank.levelPercent}%` }}
              />
              <div className="metric-value absolute inset-0 flex items-center justify-center text-lg font-extrabold text-[#0F1F16] drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]">
                {Math.round(tank.levelPercent)}%
              </div>
            </div>
          </div>

          <div className="text-center">
            <div className="metric-value text-xs font-extrabold text-hydro-900">
              ~{tank.volumeLiters} L / {config.tankCapacityLiters} L
            </div>
            <div className="mt-0.5 text-[11px] text-slate-600">
              Jarak permukaan:{' '}
              {Number.isFinite(liquid.distanceCm) ? `${liquid.distanceCm.toFixed(1)} cm` : '-'}
            </div>
            {!tank.isValidConfig && (
              <div className="mt-1 text-[11px] font-bold text-amber-800">
                Dimensi tangki perlu dikalibrasi
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dosing pH UP & Dosing pH DOWN */}
      <div className="grid grid-cols-2 gap-3">
        <div
          className={`rounded-xl border p-3.5 ${
            actuators.dosingPhUp
              ? 'border-amber-400 bg-amber-50'
              : 'border-surface-border bg-white'
          }`}
        >
          <div className="text-xs font-bold text-[#0F1F16]">Dosing pH UP</div>
          <div className="mt-0.5 text-[11px] text-slate-600">
            Otomatis aktif bila pH &lt; {config.phMin.toFixed(1)}
          </div>
          <span
            className={`mt-2.5 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
              actuators.dosingPhUp
                ? 'bg-amber-700 text-white'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            {actuators.dosingPhUp ? 'AKTIF AUTO' : 'SIAGA · MATI'}
          </span>
        </div>

        <div
          className={`rounded-xl border p-3.5 ${
            actuators.dosingPhDown
              ? 'border-indigo-400 bg-indigo-50'
              : 'border-surface-border bg-white'
          }`}
        >
          <div className="text-xs font-bold text-[#0F1F16]">Dosing pH DOWN</div>
          <div className="mt-0.5 text-[11px] text-slate-600">
            Otomatis aktif bila pH &gt; {config.phMax.toFixed(1)}
          </div>
          <span
            className={`mt-2.5 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
              actuators.dosingPhDown
                ? 'bg-indigo-700 text-white'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            {actuators.dosingPhDown ? 'AKTIF AUTO' : 'SIAGA · MATI'}
          </span>
        </div>
      </div>
    </article>
  );
}
