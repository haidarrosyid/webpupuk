import { FlaskConical } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export function SimulationBanner() {
  const { dataSourceMode } = useAuth();
  if (dataSourceMode !== 'mock') return null;

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs font-semibold text-amber-950"
    >
      <FlaskConical className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
      <span>
        MODE SIMULASI AKTIF: Sumber data dari simulator flowchart lokal (hilang otomatis pada
        produksi Firebase Live)
      </span>
    </div>
  );
}
