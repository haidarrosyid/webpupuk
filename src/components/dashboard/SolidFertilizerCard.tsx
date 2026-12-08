import { Droplets, Leaf, Power, ShieldOff } from 'lucide-react';
import type { ActuatorCapabilities } from '../../domain/actuatorPriority';
import type {
  ActuatorReportedState,
  Batch,
  SolidSensorReading,
  SystemConfig,
} from '../../types/monitoring';
import { getBatchProgressLabel } from '../../utils/dateFormatting';

export interface SolidFertilizerCardProps {
  solid: SolidSensorReading;
  actuators: ActuatorReportedState;
  config: SystemConfig;
  activeBatch: Batch | null;
  nowMs: number;
  capabilities: ActuatorCapabilities;
  shredderPending: boolean;
  onRequestShredderToggle: (nextOn: boolean) => void;
}

export function SolidFertilizerCard({
  solid,
  actuators,
  config,
  activeBatch,
  nowMs,
  capabilities,
  shredderPending,
  onRequestShredderToggle,
}: SolidFertilizerCardProps) {
  const isMoistureLow = solid.moisture < config.moistureThreshold;
  const clampedMoisture = Math.min(100, Math.max(0, solid.moisture));
  const clampedTarget = Math.min(100, Math.max(0, config.moistureThreshold));

  // Semi-circle SVG arc geometry (center 60,60, radius 44, circumference half = PI * 44 ~= 138.23)
  const arcHalfLen = Math.PI * 44;
  const arcFillLen = (clampedMoisture / 100) * arcHalfLen;
  const targetRotateDeg = (clampedTarget - 50) * 1.8;

  const npkItems = [
    { label: 'Nitrogen (N)', value: solid.nitrogen, target: 150, max: 220, color: 'bg-brand-700' },
    { label: 'Fosfor (P)', value: solid.phosphorus, target: 80, max: 140, color: 'bg-brand-500' },
    { label: 'Kalium (K)', value: solid.potassium, target: 175, max: 240, color: 'bg-brand-800' },
  ];

  return (
    <article className="pro-card flex flex-col gap-4 p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Leaf className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#0F1F16]">Pupuk Padat</h2>
            <p className="text-xs text-slate-600">Sensor NPK 6-in-1 · Pencacah &amp; Pompa Air</p>
          </div>
        </div>
        <span className="metric-value rounded-full border border-brand-500/40 bg-brand-50 px-3 py-1 text-xs font-bold text-brand-800">
          {getBatchProgressLabel(activeBatch, nowMs)}
        </span>
      </div>

      {/* Top Row: Moisture Arc Gauge + Temperature */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div
          className={`rounded-xl border p-4 ${
            isMoistureLow
              ? 'border-amber-400 bg-amber-50/70'
              : 'border-surface-border bg-surface-canvas/70'
          }`}
        >
          <div className="text-center text-xs font-bold text-slate-700">
            Kelembapan Media (Ambang {config.moistureThreshold}%)
          </div>
          <div className="relative mx-auto mt-2 flex w-36 flex-col items-center">
            <svg viewBox="0 0 120 72" className="h-20 w-36" aria-hidden="true">
              <path
                d="M 16 60 A 44 44 0 0 1 104 60"
                fill="none"
                stroke={isMoistureLow ? '#FDE68A' : '#DCE9E0'}
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d="M 16 60 A 44 44 0 0 1 104 60"
                fill="none"
                stroke={isMoistureLow ? '#D97706' : '#15803D'}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={`${arcFillLen} ${arcHalfLen}`}
              />
              <rect
                data-testid="moisture-target-tick"
                x="58.5"
                y="7"
                width="3"
                height="18"
                rx="1.5"
                fill="#0F1F16"
                transform={`rotate(${targetRotateDeg} 60 60)`}
              >
                <title>{`Target Ambang Batas ${config.moistureThreshold}%`}</title>
              </rect>
            </svg>
            <div className="metric-value -mt-8 text-2xl font-extrabold text-[#0F1F16]">
              {solid.moisture.toFixed(1)}%
            </div>
            <div
              className={`mt-1 text-[11px] font-bold ${
                isMoistureLow ? 'text-amber-800' : 'text-brand-700'
              }`}
            >
              {isMoistureLow ? `RENDAH (< ${config.moistureThreshold}%)` : `Optimal (Target ${config.moistureThreshold}%)`}
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-surface-border bg-surface-canvas/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700">Suhu Fermentasi</span>
            <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-bold text-brand-800">
              {solid.temperature >= 30 && solid.temperature <= 50 ? 'Optimal' : 'Pantau'}
            </span>
          </div>
          <div className="metric-value my-3 text-3xl font-extrabold text-[#0F1F16]">
            {solid.temperature.toFixed(1)} °C
          </div>
          <p className="text-[11px] text-slate-600">
            Rentang aktif fermentasi: 30 - 50 °C
            {solid.ec !== undefined ? ` · EC ${solid.ec} uS/cm` : ''}
          </p>
        </div>
      </div>

      {/* NPK 6-in-1 Bullet Charts */}
      <div className="rounded-xl border border-surface-border bg-surface-canvas/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-[#0F1F16]">Profil Nutrisi NPK 6-in-1</div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-100 ring-1 ring-amber-400" aria-hidden="true" />
              Rendah
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-100 ring-1 ring-emerald-300" aria-hidden="true" />
              Sedang
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-200 ring-1 ring-emerald-400" aria-hidden="true" />
              Optimal
            </span>
          </div>
        </div>
        <div className="mt-3 space-y-2.5">
          {npkItems.map((item) => {
            const pct = Math.min(100, Math.max(0, (item.value / item.max) * 100));
            const targetPct = Math.min(98, (item.target / item.max) * 100);
            return (
              <div
                key={item.label}
                className="grid grid-cols-[84px_1fr_84px] items-center gap-2 sm:grid-cols-[96px_1fr_88px] sm:gap-3"
              >
                <span className="text-xs font-semibold text-slate-700">{item.label}</span>
                <div className="relative h-3 rounded-full bg-surface-muted">
                  {/* Qualitative background range bands */}
                  <div
                    className="absolute inset-0 flex overflow-hidden rounded-full"
                    aria-hidden="true"
                  >
                    <div className="h-full w-[35%] bg-amber-100/90" />
                    <div className="h-full w-[35%] bg-emerald-100/75" />
                    <div className="h-full w-[30%] bg-emerald-200/80" />
                  </div>
                  <div
                    className={`relative top-[3px] h-1.5 rounded-full ${item.color}`}
                    style={{ width: `${pct}%` }}
                  />
                  <span
                    className="absolute -top-0.5 h-4 w-0.5 bg-[#0F1F16]"
                    style={{ left: `${targetPct}%` }}
                    title={`Target ${item.target} mg/kg`}
                  />
                </div>
                <span className="metric-value whitespace-nowrap text-right text-xs font-bold text-[#0F1F16]">
                  {item.value} mg/kg
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Motor Pencacah Manual Control */}
      <div className="flex flex-col gap-3 rounded-xl border border-surface-border bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-sm font-bold text-[#0F1F16]">Motor Pencacah</div>
          <div className="text-xs text-slate-600">Manual · Wajib Konfirmasi Pengaman</div>
        </div>
        <div className="flex items-center gap-2.5">
          <span
            className={`rounded-full px-3 py-1 text-xs font-extrabold ${
              actuators.shredder
                ? 'bg-brand-100 text-brand-800'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            {actuators.shredder ? 'ON' : 'MATI'}
          </span>
          <button
            type="button"
            disabled={!capabilities.canControlShredder || shredderPending}
            onClick={() => onRequestShredderToggle(!actuators.shredder)}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              capabilities.isEmergencyStopActive || actuators.emergencyStop
                ? 'border border-slate-300 bg-slate-100 text-slate-600'
                : actuators.shredder
                  ? 'bg-slate-800 text-white hover:bg-slate-900 active:bg-black disabled:border disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600'
                  : 'bg-brand-700 text-white hover:bg-brand-800 active:bg-shell-bg disabled:border disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600'
            }`}
          >
            <Power className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {capabilities.isEmergencyStopActive || actuators.emergencyStop
                ? 'Dikunci (E-Stop)'
                : shredderPending
                  ? 'Menunggu konfirmasi alat...'
                  : actuators.shredder
                    ? 'Matikan Pencacah'
                    : 'Nyalakan Pencacah'}
            </span>
          </button>
        </div>
      </div>

      {/* Pompa Air Auto Status / E-Stop Lock */}
      {capabilities.isEmergencyStopActive || actuators.emergencyStop ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-red-400 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-800">
          <ShieldOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Pompa Air DIHENTIKAN (Emergency Stop) · Kontrol Manual Dikunci</span>
        </div>
      ) : (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            actuators.waterPump
              ? 'border-brand-500/40 bg-brand-50 text-brand-800'
              : 'border-surface-border bg-surface-canvas text-slate-700'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Droplets className="h-4 w-4 text-brand-700" aria-hidden="true" />
            <span>
              Pompa Air (Otomatis &lt; {config.moistureThreshold}%) ·{' '}
              {actuators.waterPump
                ? `Menyala karena kelembapan ${solid.moisture.toFixed(1)}%`
                : 'Siaga (kelembapan mencukupi)'}
            </span>
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
              actuators.waterPump
                ? 'bg-brand-700 text-white'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            {actuators.waterPump ? 'AKTIF AUTO' : 'SIAGA · MATI'}
          </span>
        </div>
      )}
    </article>
  );
}
