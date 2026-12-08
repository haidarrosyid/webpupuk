import { FlaskConical } from 'lucide-react';
import { useState } from 'react';
import { DEFAULT_SYSTEM_CONFIG } from '../../config/defaultState';
import type { SimulationScenario, SystemConfig } from '../../types/monitoring';

export interface SimulatorControlPanelProps {
  config?: SystemConfig;
  onTriggerScenario: (scenario: SimulationScenario) => Promise<void>;
}

const TONE_CLASSES: Record<'emerald' | 'amber' | 'cyan' | 'red', string> = {
  emerald:
    'border-brand-700 bg-brand-50 text-brand-800 hover:bg-brand-100 active:bg-brand-100 disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600',
  amber:
    'border-amber-700 bg-amber-50 text-amber-950 hover:bg-amber-100 active:bg-amber-200/60 disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600',
  cyan:
    'border-hydro-700 bg-hydro-50 text-hydro-900 hover:bg-hydro-200/40 active:bg-hydro-200/60 disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600',
  red:
    'border-red-600 bg-red-50 text-red-900 hover:bg-red-100 active:bg-red-200/60 disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600',
};

export function SimulatorControlPanel({
  config = DEFAULT_SYSTEM_CONFIG,
  onTriggerScenario,
}: SimulatorControlPanelProps) {
  const [lastTriggered, setLastTriggered] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const acidPreview = (config.phMin - 0.7).toFixed(1);
  const alkPreview = (config.phMax + 0.6).toFixed(1);
  const idealPreview = ((config.phMin + config.phMax) / 2).toFixed(1);

  const scenarios: Array<{
    id: SimulationScenario;
    label: string;
    tone: 'emerald' | 'amber' | 'cyan' | 'red';
  }> = [
    { id: 'normal', label: 'TC-01: Kondisi Normal (READY)', tone: 'emerald' },
    {
      id: 'low_moisture',
      label: `TC-05: Kelembapan Rendah (<${config.moistureThreshold}%)`,
      tone: 'amber',
    },
    { id: 'acid_ph', label: `TC-06: pH Asam (${acidPreview} -> pH UP)`, tone: 'amber' },
    { id: 'alkaline_ph', label: `TC-07: pH Basa (${alkPreview} -> pH DOWN)`, tone: 'amber' },
    { id: 'ideal_ph', label: `TC-08: pH Ideal (${idealPreview} -> Aduk 5m)`, tone: 'cyan' },
    {
      id: 'stale_reading',
      label: `Pembacaan Usang (> ${config.staleTimeoutSec} dtk)`,
      tone: 'amber',
    },
    { id: 'device_offline', label: 'TC-02: Perangkat Offline (Lock)', tone: 'red' },
    { id: 'command_timeout', label: 'Uji Timeout Rollback 10 Detik', tone: 'amber' },
  ];

  const runScenario = async (id: SimulationScenario, label: string) => {
    setBusy(true);
    try {
      await onTriggerScenario(id);
      setLastTriggered(label);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="pro-card border-2 border-amber-500/80 p-5">
      <div className="flex items-center gap-2">
        <FlaskConical className="h-5 w-5 text-amber-700" aria-hidden="true" />
        <h2 className="text-base font-extrabold text-amber-950">
          2. Panel Skenario Simulator Flowchart (Mode Simulasi)
        </h2>
      </div>
      <p className="mt-1 text-xs text-slate-600">
        Picu 8 skenario simulator (TC-01, TC-02, TC-05 s.d. TC-08, Usang &amp; Timeout) untuk demo
        sidang dan verifikasi sebelum Firebase partner siap.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {scenarios.map((sc) => (
          <button
            key={sc.id}
            type="button"
            disabled={busy}
            onClick={() => void runScenario(sc.id, sc.label)}
            className={`min-h-[46px] rounded-xl border px-3 py-2.5 text-center text-xs font-bold transition-colors ${TONE_CLASSES[sc.tone]}`}
          >
            {sc.label}
          </button>
        ))}
      </div>

      {lastTriggered && (
        <p role="status" className="mt-3 text-xs font-semibold text-brand-800">
          Skenario aktif: {lastTriggered}. Buka Dashboard Realtime untuk melihat perubahan.
        </p>
      )}
    </section>
  );
}
