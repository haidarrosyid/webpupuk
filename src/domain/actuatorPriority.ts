import type {
  ActuatorCommands,
  ActuatorReportedState,
  DeviceStatus,
  SensorSnapshot,
  SystemConfig,
} from '../types/monitoring';
import { evaluateDeviceConnectivity, evaluatePhZone } from './alertRules';

export interface ActuatorCapabilities {
  canControlShredder: boolean;
  canControlMixer: boolean;
  canTriggerManualRead: boolean;
  canTriggerEmergencyStop: boolean;
  canResetEmergencyStop: boolean;
  isEmergencyStopActive: boolean;
  isEmergencyStopPendingAck: boolean;
  lockReason: string | null;
}

export function resolveActuatorCapabilities(
  device: DeviceStatus,
  latestSensor: SensorSnapshot,
  actuators: ActuatorReportedState,
  config: SystemConfig,
  nowMs: number,
  commands?: Pick<ActuatorCommands, 'emergencyStop'>,
): ActuatorCapabilities {
  const connectivity = evaluateDeviceConnectivity(device, latestSensor, config, nowMs);
  const isReportedEstop = actuators.emergencyStop;
  const isCommandedEstop = Boolean(commands?.emergencyStop);
  const isEmergencyStopActive = isReportedEstop || isCommandedEstop;
  const isEmergencyStopPendingAck = isCommandedEstop && !isReportedEstop;

  if (isEmergencyStopActive) {
    return {
      canControlShredder: false,
      canControlMixer: false,
      canTriggerManualRead: !connectivity.isOffline,
      canTriggerEmergencyStop: true,
      canResetEmergencyStop: !connectivity.isOffline,
      isEmergencyStopActive: true,
      isEmergencyStopPendingAck,
      lockReason: connectivity.isOffline
        ? isEmergencyStopPendingAck
          ? 'Emergency Stop terkunci di RTDB & Perangkat Offline: alat akan berhenti segera saat kembali online, reset tersedia setelah perangkat online.'
          : 'Emergency Stop aktif & Perangkat Offline: hubungi panel alat, reset tersedia setelah perangkat kembali online.'
        : isEmergencyStopPendingAck
          ? 'Emergency Stop terkunci di RTDB (menunggu konfirmasi perangkat): seluruh kontrol manual dikunci hingga di-reset.'
          : 'Emergency Stop aktif: seluruh kontrol manual dikunci hingga di-reset.',
    };
  }

  if (connectivity.isOffline) {
    return {
      canControlShredder: false,
      canControlMixer: false,
      canTriggerManualRead: false,
      canTriggerEmergencyStop: true,
      canResetEmergencyStop: false,
      isEmergencyStopActive: false,
      isEmergencyStopPendingAck: false,
      lockReason: 'Perangkat Offline: kontrol manual dikunci, Emergency Stop tetap dapat ditekan.',
    };
  }

  return {
    canControlShredder: true,
    canControlMixer: true,
    canTriggerManualRead: true,
    canTriggerEmergencyStop: true,
    canResetEmergencyStop: false,
    isEmergencyStopActive: false,
    isEmergencyStopPendingAck: false,
    lockReason: null,
  };
}

export function getMixerEffectiveReason(
  actuators: ActuatorReportedState,
  latestSensor: SensorSnapshot,
  config: SystemConfig,
  commands?: Pick<ActuatorCommands, 'emergencyStop'>,
): string {
  if (actuators.emergencyStop || commands?.emergencyStop) {
    return 'Dihentikan oleh Emergency Stop aktif';
  }

  if (actuators.mixerMode === 'MANUAL') {
    return actuators.mixerRunning
      ? 'Override Manual Aktif (dinyalakan Operator TPST)'
      : 'Override Manual Aktif (Mati, otomasi ditahan)';
  }

  if (actuators.mixerRunning) {
    if (actuators.waterPump) {
      return 'Otomatis aktif (pemicu: Pompa Air menyala)';
    }
    const phZone = evaluatePhZone(latestSensor.liquid.ph, config);
    if (phZone === 'ideal') {
      return `Otomatis aktif (pemicu: pH ideal ${config.phMin.toFixed(0)}-${config.phMax.toFixed(0)})`;
    }
    return 'Otomatis aktif (timer 5 menit sedang berjalan)';
  }

  return 'Siaga (Mode Otomatis)';
}
