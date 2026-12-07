import { useMemo, useState } from 'react';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { AlertBannerList } from '../components/dashboard/AlertBannerList';
import { LiquidFertilizerCard } from '../components/dashboard/LiquidFertilizerCard';
import { PowerSummaryBar } from '../components/dashboard/PowerSummaryBar';
import { SharedMixerPanel } from '../components/dashboard/SharedMixerPanel';
import { SolidFertilizerCard } from '../components/dashboard/SolidFertilizerCard';
import { SystemStatusHeader } from '../components/dashboard/SystemStatusHeader';
import { useMonitoring } from '../contexts/MonitoringContext';
import { resolveActuatorCapabilities } from '../domain/actuatorPriority';
import { evaluateAlerts, evaluateDeviceConnectivity } from '../domain/alertRules';
import type { MixerMode } from '../types/monitoring';

export function DashboardPage() {
  const {
    device,
    latestSensor,
    actuators,
    commands,
    config,
    batches,
    telemetryLoading,
    nowMs,
    pendingFields,
    lastError,
    clearError,
    requestManualRead,
    sendCommand,
    triggerEmergencyStop,
    resetEmergencyStop,
  } = useMonitoring();

  const [shredderConfirmOpen, setShredderConfirmOpen] = useState(false);
  const [resetEstopConfirmOpen, setResetEstopConfirmOpen] = useState(false);

  const connectivity = useMemo(
    () => evaluateDeviceConnectivity(device, latestSensor, config, nowMs),
    [device, latestSensor, config, nowMs],
  );

  const alerts = useMemo(
    () => evaluateAlerts(device, latestSensor, actuators, config, nowMs, commands),
    [device, latestSensor, actuators, config, nowMs, commands],
  );

  const capabilities = useMemo(
    () => resolveActuatorCapabilities(device, latestSensor, actuators, config, nowMs, commands),
    [device, latestSensor, actuators, config, nowMs, commands],
  );

  const effectiveActuators = useMemo(
    () =>
      capabilities.isEmergencyStopActive && !actuators.emergencyStop
        ? { ...actuators, emergencyStop: true }
        : actuators,
    [actuators, capabilities.isEmergencyStopActive],
  );

  const activeSolidBatch = useMemo(
    () => batches.find((b) => b.type === 'solid' && b.status === 'active') ?? null,
    [batches],
  );
  const activeLiquidBatch = useMemo(
    () => batches.find((b) => b.type === 'liquid' && b.status === 'active') ?? null,
    [batches],
  );

  const handleRequestShredderToggle = (nextOn: boolean) => {
    if (nextOn) {
      setShredderConfirmOpen(true);
      return;
    }
    void sendCommand({ shredder: false });
  };

  const handleConfirmShredderOn = async () => {
    setShredderConfirmOpen(false);
    await sendCommand({ shredder: true });
  };

  const handleChangeMixerMode = (mode: MixerMode) => {
    if (mode === 'AUTO') {
      void sendCommand({ mixerMode: 'AUTO', mixerManualRun: false });
    } else {
      void sendCommand({ mixerMode: 'MANUAL', mixerManualRun: false });
    }
  };

  const handleConfirmResetEmergencyStop = async () => {
    setResetEstopConfirmOpen(false);
    await resetEmergencyStop();
  };

  return (
    <div className="space-y-4">
      <SystemStatusHeader
        device={device}
        actuators={effectiveActuators}
        connectivity={connectivity}
        capabilities={capabilities}
        manualReadPending={Boolean(pendingFields.manualRead)}
        onManualRead={() => void requestManualRead()}
        onEmergencyStop={() => void triggerEmergencyStop()}
        onRequestResetEmergencyStop={() => setResetEstopConfirmOpen(true)}
      />

      {telemetryLoading && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-hydro-200 bg-hydro-50 px-4 py-3 text-sm font-semibold text-hydro-900"
        >
          Memuat data telemetri awal dari perangkat ESP32 dan Firebase RTDB...
        </div>
      )}

      {!telemetryLoading && (
        <AlertBannerList alerts={alerts} lastError={lastError} onClearError={clearError} />
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SolidFertilizerCard
          solid={latestSensor.solid}
          actuators={effectiveActuators}
          config={config}
          activeBatch={activeSolidBatch}
          nowMs={nowMs}
          capabilities={capabilities}
          shredderPending={Boolean(pendingFields.shredder)}
          onRequestShredderToggle={handleRequestShredderToggle}
        />

        <LiquidFertilizerCard
          liquid={latestSensor.liquid}
          actuators={effectiveActuators}
          config={config}
          activeBatch={activeLiquidBatch}
          nowMs={nowMs}
        />
      </div>

      <SharedMixerPanel
        actuators={effectiveActuators}
        latestSensor={latestSensor}
        config={config}
        capabilities={capabilities}
        mixerPending={Boolean(pendingFields.mixerMode || pendingFields.mixerManualRun)}
        onChangeMode={handleChangeMixerMode}
        onToggleManualRun={(nextRun) => void sendCommand({ mixerMode: 'MANUAL', mixerManualRun: nextRun })}
      />

      <PowerSummaryBar power={latestSensor.power} />

      <ConfirmModal
        open={shredderConfirmOpen}
        title="Nyalakan Motor Pencacah?"
        description="Pastikan area hopper pencacah bebas dari tangan Operator TPST dan benda keras sebelum menyalakan motor. Perintah dikirim dengan pengaman timeout rollback 10 detik."
        confirmLabel="Ya, Nyalakan Motor Pencacah"
        badgeLabel="Konfirmasi Pengaman"
        variant="warning"
        loading={Boolean(pendingFields.shredder)}
        onConfirm={() => void handleConfirmShredderOn()}
        onCancel={() => setShredderConfirmOpen(false)}
      />

      <ConfirmModal
        open={resetEstopConfirmOpen}
        title="Lepas Status Emergency Stop?"
        description="Setelah Emergency Stop dilepas, Motor Pencacah dan Motor Pengaduk manual tetap berada di posisi MATI (anti-restart otomatis) sampai dinyalakan ulang secara sadar. Otomasi Pompa Air dan Dosing pH kembali berjalan normal."
        confirmLabel="Ya, Reset Emergency Stop"
        badgeLabel="Konfirmasi Pengaman"
        variant="danger"
        loading={Boolean(pendingFields.emergencyStop)}
        onConfirm={() => void handleConfirmResetEmergencyStop()}
        onCancel={() => setResetEstopConfirmOpen(false)}
      />
    </div>
  );
}
