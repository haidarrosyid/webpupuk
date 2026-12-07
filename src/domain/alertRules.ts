import type {
  ActuatorCommands,
  ActuatorReportedState,
  AlertItem,
  DeviceStatus,
  PhZone,
  SensorSnapshot,
  SystemConfig,
} from '../types/monitoring';
import { calculateTankLevel } from './tankCalculations';

export interface DeviceConnectivityStatus {
  isOffline: boolean;
  isStaleReading: boolean;
  heartbeatAgeSec: number;
  readingAgeSec: number;
}

export function evaluatePhZone(
  ph: number,
  config: Pick<SystemConfig, 'phMin' | 'phMax'>,
): PhZone {
  if (ph < config.phMin) return 'acid';
  if (ph > config.phMax) return 'alkaline';
  return 'ideal';
}

export function evaluateDeviceConnectivity(
  device: DeviceStatus,
  latestSensor: SensorSnapshot,
  config: Pick<SystemConfig, 'staleTimeoutSec'>,
  nowMs: number,
): DeviceConnectivityStatus {
  const timeoutSec = Math.max(1, config.staleTimeoutSec);
  const heartbeatAgeSec = Math.max(0, Math.floor((nowMs - device.lastHeartbeat) / 1000));
  const readingAgeSec = Math.max(0, Math.floor((nowMs - latestSensor.timestamp) / 1000));

  const isOffline = !device.ready || nowMs - device.lastHeartbeat > timeoutSec * 1000;
  const isStaleReading = !isOffline && nowMs - latestSensor.timestamp > timeoutSec * 1000;

  return {
    isOffline,
    isStaleReading,
    heartbeatAgeSec,
    readingAgeSec,
  };
}

export function evaluateAlerts(
  device: DeviceStatus,
  latestSensor: SensorSnapshot,
  actuators: ActuatorReportedState,
  config: SystemConfig,
  nowMs: number,
  commands?: Pick<ActuatorCommands, 'emergencyStop'>,
): AlertItem[] {
  const alerts: AlertItem[] = [];
  const connectivity = evaluateDeviceConnectivity(device, latestSensor, config, nowMs);
  const isReportedEstop = actuators.emergencyStop;
  const isCommandedEstop = Boolean(commands?.emergencyStop);

  if (isReportedEstop) {
    alerts.push({
      id: 'emergency-stop',
      severity: 'critical',
      title: 'Emergency Stop Aktif',
      message:
        'Seluruh aktuator dihentikan dan kontrol manual dikunci. Lakukan Reset Emergency Stop melalui Konfirmasi Pengaman setelah kondisi lapangan aman.',
    });
  } else if (isCommandedEstop) {
    alerts.push({
      id: 'emergency-stop',
      severity: 'critical',
      title: 'Emergency Stop Terkunci (RTDB)',
      message:
        'Perintah Emergency Stop sudah terkunci di Firebase RTDB dan menunggu konfirmasi perangkat ESP32 saat kembali online. Seluruh kontrol manual dikunci.',
    });
  }

  if (connectivity.isOffline) {
    const detail = device.errorMessage
      ? `Perangkat melaporkan kendala: ${device.errorMessage}.`
      : `Heartbeat terakhir ${connectivity.heartbeatAgeSec} detik lalu (batas ${config.staleTimeoutSec} detik).`;
    alerts.push({
      id: 'device-offline',
      severity: 'critical',
      title: 'Perangkat Offline',
      message: `${detail} Kontrol manual dikunci kecuali tombol Emergency Stop.`,
    });
  } else if (connectivity.isStaleReading) {
    alerts.push({
      id: 'stale-reading',
      severity: 'warning',
      title: 'Pembacaan Usang',
      message: `Data sensor terakhir diperbarui ${connectivity.readingAgeSec} detik lalu. Klik Baca Sensor Manual untuk menyegarkan nilai sensor.`,
    });
  }

  if (latestSensor.solid.moisture < config.moistureThreshold) {
    alerts.push({
      id: 'moisture-low',
      severity: 'warning',
      title: 'Kelembapan Pupuk Padat Rendah',
      message: `Kelembapan media ${latestSensor.solid.moisture.toFixed(1)}% di bawah Ambang Batas ${config.moistureThreshold}%: Pompa Air aktif otomatis dan Motor Pengaduk menjalankan timer 5 menit.`,
    });
  }

  const phZone = evaluatePhZone(latestSensor.liquid.ph, config);
  if (phZone === 'acid') {
    alerts.push({
      id: 'ph-acid',
      severity: 'warning',
      title: 'pH Pupuk Cair Asam',
      message: `pH terukur ${latestSensor.liquid.ph.toFixed(2)} (< ${config.phMin.toFixed(1)}): Dosing pH UP aktif otomatis hingga kembali ke rentang ideal.`,
    });
  } else if (phZone === 'alkaline') {
    alerts.push({
      id: 'ph-alkaline',
      severity: 'warning',
      title: 'pH Pupuk Cair Basa',
      message: `pH terukur ${latestSensor.liquid.ph.toFixed(2)} (> ${config.phMax.toFixed(1)}): Dosing pH DOWN aktif otomatis hingga kembali ke rentang ideal.`,
    });
  }

  const tank = calculateTankLevel(latestSensor.liquid.distanceCm, config);
  if (!tank.isValidConfig) {
    alerts.push({
      id: 'tank-config-invalid',
      severity: 'warning',
      title: 'Konfigurasi Dimensi Tangki Tidak Valid',
      message:
        'Jarak kosong tangki JSN-SR04T harus lebih besar dari jarak penuh (blind zone) dan kapasitas harus lebih dari 0 liter.',
    });
  } else if (tank.levelPercent < 15) {
    alerts.push({
      id: 'tank-low',
      severity: 'warning',
      title: 'Level Tangki Pupuk Cair Hampir Habis',
      message: `Level tangki tersisa ${tank.levelPercent}% (~${tank.volumeLiters} L). Periksa suplai larutan Pupuk Cair.`,
    });
  } else if (tank.levelPercent > 95 || tank.isBlindZone) {
    alerts.push({
      id: 'tank-high',
      severity: 'warning',
      title: 'Level Tangki Pupuk Cair Hampir Penuh',
      message: tank.isBlindZone
        ? `Permukaan cairan memasuki area blind zone sensor (< ${config.tankFullDistanceCm} cm) pada 100% (~${tank.volumeLiters} L). Waspadai potensi meluap.`
        : `Level tangki mencapai ${tank.levelPercent}% (~${tank.volumeLiters} L). Waspadai potensi meluap.`,
    });
  }

  return alerts;
}
