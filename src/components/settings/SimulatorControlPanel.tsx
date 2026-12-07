import { FlaskConical } from 'lucide-react';
import { useState } from 'react';
import type { SimulationScenario } from '../../types/monitoring';

export interface SimulatorControlPanelProps {
  onTriggerScenario: (scenario: SimulationScenario) => Promise<void>;
}

const SCENARIOS: Array<{
  id: SimulationScenario;
  label: string;
  tone: 'emerald' | 'amber' | 'cyan' | 'red';
}> = [
  { id: 'normal', label: 'TC-01: Kondisi Normal (READY)', tone: 'emerald' },
  { id: 'low_moisture', label: 'TC-05: Kelembapan Rendah (<50%)', tone: 'amber' },
  { id: 'acid_ph', label: 'TC-06: pH Asam (5.3 -> pH UP)', tone: 'amber' },
  { id: 'alkaline_ph', label: 'TC-07: pH Basa (8.6 -> pH DOWN)', tone: 'amber' },
  { id: 'ideal_ph', label: 'TC-08: pH Ideal (7.0 -> Aduk 5m)', tone: 'cyan' },
  { id: 'stale_reading', label: 'Pembacaan Usang (> 60 dtk)', tone: 'amber' },
  { id: 'device_offline', label: 'TC-02: Perangkat Offline (Lock)', tone: 'red' },
  { id: 'command_timeout', label: 'Uji Timeout Rollback 10 Detik', tone: 'amber' },
];

const TONE_CLASSES: Record<'emerald' | 'amber' | 'cyan' | 'red', string> = {
  emerald: 'border-brand-500/50 bg-brand-50 text-brand-800 hover:bg-brand-100',
  amber: 'border-amber-400 bg-amber-50 text-amber-950 hover:bg-amber-100',
  cyan: 'border-hydro-200 bg-hydro-50 text-hydro-900 hover:bg-hydro-200/40',
  red: 'border-red-300 bg-red-50 text-red-900 hover:bg-red-100',
};

export function SimulatorControlPanel({ onTriggerScenario }: SimulatorControlPanelProps) {
  const [lastTriggered, setLastTriggered] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
    <section className="pro-card border-2 border-amber-400/70 p-5">
      <div className="flex items-center gap-2">
        <FlaskConical className="h-5 w-5 text-amber-700" aria-hidden="true" />
        <h2 className="text-base font-extrabold text-amber-950">
          2. Panel Skenario Simulator Flowchart (Mode Simulasi)
        </h2>
      </div>
      <p className="mt-1 text-xs text-slate-600">
        Picu skenario TC-01 s.d. TC-11 untuk demo sidang dan verifikasi sebelum Firebase partner
        siap.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {SCENARIOS.map((sc) => (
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
