import { OctagonAlert, RefreshCw, ShieldAlert } from 'lucide-react';
import type { ActuatorCapabilities } from '../../domain/actuatorPriority';
import type { DeviceConnectivityStatus } from '../../domain/alertRules';
import type { ActuatorReportedState, DeviceStatus } from '../../types/monitoring';

export interface SystemStatusHeaderProps {
  device: DeviceStatus;
  actuators: ActuatorReportedState;
  connectivity: DeviceConnectivityStatus;
  capabilities: ActuatorCapabilities;
  manualReadPending: boolean;
  onManualRead: () => void;
  onEmergencyStop: () => void;
  onRequestResetEmergencyStop: () => void;
}

export function SystemStatusHeader({
  device,
  actuators,
  connectivity,
  capabilities,
  manualReadPending,
  onManualRead,
  onEmergencyStop,
  onRequestResetEmergencyStop,
}: SystemStatusHeaderProps) {
  return (
    <section className="pro-card flex flex-col gap-4 p-4 xl:flex-row xl:items-center xl:justify-between xl:p-5">
      <div className="min-w-0">
        <h1 className="text-xl font-extrabold tracking-tight text-[#0F1F16] sm:text-2xl">
          Dashboard Operasional TPST
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          {connectivity.isOffline ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-3 py-1 font-bold text-red-800">
              <span className="h-2 w-2 rounded-full bg-red-600" aria-hidden="true" />
              Perangkat Offline
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-500/40 bg-brand-50 px-3 py-1 font-bold text-brand-800">
              <span className="h-2 w-2 rounded-full bg-brand-500" aria-hidden="true" />
              ESP32 READY
            </span>
          )}
          {capabilities.isEmergencyStopPendingAck && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400 bg-red-600 px-3 py-1 font-bold text-white">
              E-Stop Terkunci di RTDB
            </span>
          )}
          <span className="metric-value rounded-md bg-surface-canvas px-2 py-0.5 text-slate-700">
            RTC: {device.rtcTime}
          </span>
          <span className="rounded-md bg-surface-canvas px-2 py-0.5 text-slate-700">
            Pembacaan terakhir{' '}
            <span className="metric-value">{connectivity.readingAgeSec}</span> dtk lalu
          </span>
          {device.firmwareVersion && device.firmwareVersion !== '-' && (
            <span className="metric-value rounded-md border border-surface-border bg-surface-canvas px-2 py-0.5 text-[11px] font-semibold text-slate-700">
              FW v{device.firmwareVersion.replace(/^v/i, '')}
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
        <button
          type="button"
          disabled={!capabilities.canTriggerManualRead || manualReadPending}
          onClick={onManualRead}
          className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border-2 border-brand-700 bg-white px-4 py-2.5 text-sm font-bold text-brand-800 transition-colors hover:bg-brand-50 active:bg-brand-100 disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600"
        >
          <RefreshCw
            className={`h-4 w-4 shrink-0 ${manualReadPending ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{manualReadPending ? 'Membaca Sensor...' : 'Baca Sensor Manual'}</span>
        </button>

        {capabilities.isEmergencyStopActive || actuators.emergencyStop ? (
          <button
            type="button"
            disabled={!capabilities.canResetEmergencyStop}
            onClick={onRequestResetEmergencyStop}
            title={
              capabilities.canResetEmergencyStop
                ? 'Lepas status Emergency Stop melalui Konfirmasi Pengaman'
                : 'Menunggu perangkat ESP32 kembali online untuk melepas Emergency Stop'
            }
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border-2 border-red-300 bg-red-800 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-red-900 active:bg-red-950 disabled:cursor-not-allowed disabled:bg-red-900/75"
          >
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {connectivity.isOffline ? 'E-Stop Terkunci (Offline)' : 'Reset Emergency Stop'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            disabled={!capabilities.canTriggerEmergencyStop}
            onClick={onEmergencyStop}
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-red-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-red-700 active:bg-red-800"
          >
            <OctagonAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Emergency Stop</span>
          </button>
        )}
      </div>
    </section>
  );
}
