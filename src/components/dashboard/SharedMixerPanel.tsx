import { Power, ShieldOff } from 'lucide-react';
import { getMixerEffectiveReason, type ActuatorCapabilities } from '../../domain/actuatorPriority';
import type {
  ActuatorReportedState,
  MixerMode,
  SensorSnapshot,
  SystemConfig,
} from '../../types/monitoring';

export interface SharedMixerPanelProps {
  actuators: ActuatorReportedState;
  latestSensor: SensorSnapshot;
  config: SystemConfig;
  capabilities: ActuatorCapabilities;
  mixerPending: boolean;
  onChangeMode: (mode: MixerMode) => void;
  onToggleManualRun: (nextRun: boolean) => void;
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const min = String(Math.floor(safe / 60)).padStart(2, '0');
  const sec = String(safe % 60).padStart(2, '0');
  return `${min}:${sec}`;
}

export function SharedMixerPanel({
  actuators,
  latestSensor,
  config,
  capabilities,
  mixerPending,
  onChangeMode,
  onToggleManualRun,
}: SharedMixerPanelProps) {
  const reason = getMixerEffectiveReason(actuators, latestSensor, config);
  const timerFraction = Math.min(1, Math.max(0, actuators.mixerTimerRemainingSec / 300));
  const ringCircumference = 2 * Math.PI * 24;
  const ringStroke = timerFraction * ringCircumference;

  if (capabilities.isEmergencyStopActive || actuators.emergencyStop) {
    return (
      <section className="flex items-center justify-center gap-2.5 rounded-2xl border-2 border-red-400 bg-red-50 px-5 py-6 text-center text-sm font-bold text-red-900">
        <ShieldOff className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
        <span>
          {capabilities.canResetEmergencyStop
            ? 'Motor Pengaduk DIHENTIKAN (Emergency Stop) · Seluruh 5 Aktuator Mati · Klik "Reset Emergency Stop" di atas untuk melepas'
            : 'Motor Pengaduk DIHENTIKAN (Emergency Stop Terkunci di RTDB) · Seluruh 5 Aktuator Mati · Reset tersedia setelah perangkat ESP32 kembali online'}
        </span>
      </section>
    );
  }

  return (
    <section
      className={`pro-card flex flex-col gap-4 p-5 xl:flex-row xl:items-center xl:justify-between ${
        actuators.mixerRunning ? 'border-brand-500/60 bg-brand-50/30' : ''
      }`}
    >
      <div className="flex items-center gap-4">
        {/* Countdown Ring */}
        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
          <svg viewBox="0 0 60 60" className="h-16 w-16 -rotate-90" aria-hidden="true">
            <circle cx="30" cy="30" r="24" fill="none" stroke="#DCE9E0" strokeWidth="6" />
            <circle
              cx="30"
              cy="30"
              r="24"
              fill="none"
              stroke={actuators.mixerRunning ? '#15803D' : '#94A3B8'}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={`${actuators.mixerMode === 'MANUAL' && actuators.mixerRunning ? ringCircumference : ringStroke} ${ringCircumference}`}
            />
          </svg>
          <span className="metric-value absolute text-xs font-extrabold text-[#0F1F16]">
            {actuators.mixerMode === 'MANUAL'
              ? actuators.mixerRunning
                ? 'ON'
                : 'OFF'
              : formatTimer(actuators.mixerTimerRemainingSec)}
          </span>
        </div>

        <div className="min-w-0">
          <h2 className="text-base font-extrabold text-[#0F1F16]">
            Motor Pengaduk (1 Unit Bersama: Pupuk Padat &amp; Pupuk Cair)
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Mode Otomatis berjalan 5 menit saat Pompa Air menyala atau pH kembali ideal{' '}
            {config.phMin.toFixed(0)}-{config.phMax.toFixed(0)}.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                actuators.mixerMode === 'MANUAL'
                  ? 'bg-amber-100 text-amber-900'
                  : actuators.mixerRunning
                    ? 'bg-brand-100 text-brand-800'
                    : 'bg-slate-200 text-slate-700'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  actuators.mixerRunning ? 'bg-brand-600' : 'bg-slate-500'
                }`}
              />
              {reason}
            </span>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div
          className="inline-flex rounded-xl border border-surface-input bg-surface-canvas p-1"
          role="group"
          aria-label="Mode Motor Pengaduk"
        >
          <button
            type="button"
            aria-pressed={actuators.mixerMode === 'AUTO'}
            disabled={!capabilities.canControlMixer || mixerPending}
            onClick={() => onChangeMode('AUTO')}
            className={`min-h-[44px] rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
              actuators.mixerMode === 'AUTO'
                ? 'bg-brand-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-white active:bg-slate-100'
            } disabled:bg-slate-100 disabled:text-slate-600`}
          >
            Otomatis
          </button>
          <button
            type="button"
            aria-pressed={actuators.mixerMode === 'MANUAL'}
            disabled={!capabilities.canControlMixer || mixerPending}
            onClick={() => onChangeMode('MANUAL')}
            className={`min-h-[44px] rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
              actuators.mixerMode === 'MANUAL'
                ? 'bg-amber-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-white active:bg-slate-100'
            } disabled:bg-slate-100 disabled:text-slate-600`}
          >
            Manual
          </button>
        </div>

        <button
          type="button"
          disabled={!capabilities.canControlMixer || actuators.mixerMode !== 'MANUAL' || mixerPending}
          onClick={() => onToggleManualRun(!actuators.mixerRunning)}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
            actuators.mixerMode !== 'MANUAL'
              ? 'border border-slate-300 bg-slate-100 text-slate-600'
              : actuators.mixerRunning
                ? 'bg-slate-800 text-white hover:bg-slate-900 active:bg-black'
                : 'bg-brand-700 text-white hover:bg-brand-800 active:bg-shell-bg'
          } disabled:bg-slate-100 disabled:text-slate-600`}
        >
          <Power className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {mixerPending
              ? 'Menunggu konfirmasi alat...'
              : actuators.mixerMode !== 'MANUAL'
                ? 'Kontrol Manual (Pindah Mode)'
                : actuators.mixerRunning
                  ? 'Matikan Pengaduk'
                  : 'Nyalakan Pengaduk'}
          </span>
        </button>
      </div>
    </section>
  );
}
