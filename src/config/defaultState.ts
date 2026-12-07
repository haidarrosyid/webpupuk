import type {
  ActuatorCommands,
  ActuatorReportedState,
  DeviceStatus,
  SensorSnapshot,
  SystemConfig,
} from '../types/monitoring';

export const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  moistureThreshold: 50,
  phMin: 6.0,
  phMax: 8.0,
  tankEmptyDistanceCm: 120,
  tankFullDistanceCm: 20,
  tankCapacityLiters: 200,
  staleTimeoutSec: 60,
};

export function createDefaultDeviceStatus(errorMessage = ''): DeviceStatus {
  return {
    ready: false,
    errorMessage,
    lastHeartbeat: 0,
    rtcTime: '-',
    firmwareVersion: '-',
  };
}

export function createDefaultSensorSnapshot(): SensorSnapshot {
  return {
    timestamp: 0,
    source: 'periodic',
    solid: { nitrogen: 0, phosphorus: 0, potassium: 0, temperature: 0, moisture: 0 },
    liquid: { ph: 7, tds: 0, distanceCm: 120 },
    power: { voltageV: 0, currentA: 0, powerW: 0, energyKwh: 0 },
  };
}

export function createDefaultActuatorState(): ActuatorReportedState {
  return {
    shredder: false,
    waterPump: false,
    mixerMode: 'AUTO',
    mixerRunning: false,
    mixerTimerRemainingSec: 0,
    dosingPhUp: false,
    dosingPhDown: false,
    emergencyStop: false,
    updatedAt: 0,
  };
}

export function createDefaultActuatorCommands(): ActuatorCommands {
  return {
    readSensorNonce: 0,
    shredder: false,
    mixerMode: 'AUTO',
    mixerManualRun: false,
    emergencyStop: false,
    requestedBy: '',
    requestedAt: 0,
  };
}
