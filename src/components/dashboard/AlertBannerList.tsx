import { AlertTriangle, OctagonAlert, X } from 'lucide-react';
import type { AlertItem } from '../../types/monitoring';

export interface AlertBannerListProps {
  alerts: AlertItem[];
  lastError: string | null;
  onClearError: () => void;
}

export function AlertBannerList({ alerts, lastError, onClearError }: AlertBannerListProps) {
  if (alerts.length === 0 && !lastError) return null;

  return (
    <div className="space-y-2.5">
      {lastError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border-2 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <div className="font-bold">Gagal Eksekusi Perintah</div>
              <p className="mt-0.5 text-xs sm:text-sm">{lastError}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup pesan error"
            onClick={onClearError}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-amber-800 hover:bg-amber-100 active:bg-amber-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {alerts.map((alert) => {
        const isCritical = alert.severity === 'critical';
        const isEmergencyStop = alert.id === 'emergency-stop';
        return (
          <div
            key={alert.id}
            role={isEmergencyStop ? 'alert' : 'region'}
            aria-label={isEmergencyStop ? undefined : alert.title}
            className={`flex flex-col gap-2 rounded-xl px-4 py-3 text-sm sm:flex-row sm:items-center sm:gap-3 ${
              isEmergencyStop
                ? 'bg-red-600 text-white shadow-sm'
                : isCritical
                  ? 'border-2 border-red-500 bg-red-50 text-red-950'
                  : 'border border-amber-400 bg-amber-50 text-amber-950'
            }`}
          >
            <span
              className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                isEmergencyStop
                  ? 'bg-white text-red-700'
                  : isCritical
                    ? 'bg-red-600 text-white'
                    : 'bg-amber-700 text-white'
              }`}
            >
              {isCritical ? (
                <OctagonAlert className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{alert.title}</span>
            </span>
            <p className={`text-xs font-medium sm:text-sm ${isEmergencyStop ? 'text-white' : ''}`}>
              {alert.message}
            </p>
          </div>
        );
      })}
    </div>
  );
}
