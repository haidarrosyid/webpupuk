import { describe, expect, it } from 'vitest';
import {
  evaluateAlerts,
  evaluateDeviceConnectivity,
  evaluatePhZone,
} from '../../domain/alertRules';
import type {
  ActuatorReportedState,
  DeviceStatus,
  SensorSnapshot,
  SystemConfig,
} from '../../types/monitoring';

const NOW = 1_796_600_000_000;

const baseConfig: SystemConfig = {
  moistureThreshold: 50,
  phMin: 6.0,
  phMax: 8.0,
  tankEmptyDistanceCm: 120,
  tankFullDistanceCm: 20,
  tankCapacityLiters: 200,
  staleTimeoutSec: 60,
};

const baseDevice: DeviceStatus = {
  ready: true,
  errorMessage: '',
  lastHeartbeat: NOW - 10_000,
  rtcTime: '2026-12-07 16:40:00',
  firmwareVersion: '1.0.0',
};

const baseSensor: SensorSnapshot = {
  timestamp: NOW - 12_000,
  source: 'manual',
  solid: {
    nitrogen: 145,
    phosphorus: 62,
    potassium: 180,
    temperature: 36.4,
    moisture: 55,
  },
  liquid: {
    ph: 6.8,
    tds: 950,
    distanceCm: 45,
  },
  power: {
    voltageV: 221.5,
    currentA: 1.42,
    powerW: 314.5,
    energyKwh: 12.64,
  },
};

const baseActuators: ActuatorReportedState = {
  shredder: false,
  waterPump: false,
  mixerMode: 'AUTO',
  mixerRunning: false,
  mixerTimerRemainingSec: 0,
  dosingPhUp: false,
  dosingPhDown: false,
  emergencyStop: false,
  updatedAt: NOW - 10_000,
};

describe('evaluatePhZone', () => {
  it('classifies acid, ideal (inclusive bounds), and alkaline zones', () => {
    expect(evaluatePhZone(5.4, baseConfig)).toBe('acid');
    expect(evaluatePhZone(6.0, baseConfig)).toBe('ideal');
    expect(evaluatePhZone(7.0, baseConfig)).toBe('ideal');
    expect(evaluatePhZone(8.0, baseConfig)).toBe('ideal');
    expect(evaluatePhZone(8.5, baseConfig)).toBe('alkaline');
  });
});

describe('evaluateDeviceConnectivity and evaluateAlerts', () => {
  it('flags Perangkat Offline when ready is false or heartbeat exceeds timeout', () => {
    const connNotReady = evaluateDeviceConnectivity(
      { ...baseDevice, ready: false, errorMessage: 'Sensor pH gagal inisialisasi' },
      baseSensor,
      baseConfig,
      NOW,
    );
    expect(connNotReady.isOffline).toBe(true);

    const connTimeout = evaluateDeviceConnectivity(
      { ...baseDevice, lastHeartbeat: NOW - 75_000 },
      baseSensor,
      baseConfig,
      NOW,
    );
    expect(connTimeout.isOffline).toBe(true);

    const alerts = evaluateAlerts(
      { ...baseDevice, lastHeartbeat: NOW - 75_000 },
      baseSensor,
      baseActuators,
      baseConfig,
      NOW,
    );
    expect(alerts.some((a) => a.severity === 'critical' && a.title === 'Perangkat Offline')).toBe(
      true,
    );
  });

  it('flags Pembacaan Usang as warning without flagging Perangkat Offline', () => {
    const staleSensor: SensorSnapshot = { ...baseSensor, timestamp: NOW - 75_000 };
    const conn = evaluateDeviceConnectivity(baseDevice, staleSensor, baseConfig, NOW);
    expect(conn.isOffline).toBe(false);
    expect(conn.isStaleReading).toBe(true);

    const alerts = evaluateAlerts(baseDevice, staleSensor, baseActuators, baseConfig, NOW);
    expect(alerts.some((a) => a.title === 'Perangkat Offline')).toBe(false);
    expect(alerts.some((a) => a.severity === 'warning' && a.title === 'Pembacaan Usang')).toBe(
      true,
    );
  });

  it('emits alerts for low moisture (Pompa Air), acid/alkaline pH (Dosing pH UP/DOWN), and tank extremes', () => {
    const lowMoistureAlerts = evaluateAlerts(
      baseDevice,
      { ...baseSensor, solid: { ...baseSensor.solid, moisture: 42 } },
      baseActuators,
      baseConfig,
      NOW,
    );
    expect(lowMoistureAlerts.some((a) => a.message.includes('Pompa Air'))).toBe(true);

    const acidAlerts = evaluateAlerts(
      baseDevice,
      { ...baseSensor, liquid: { ...baseSensor.liquid, ph: 5.3 } },
      baseActuators,
      baseConfig,
      NOW,
    );
    expect(acidAlerts.some((a) => a.message.includes('Dosing pH UP'))).toBe(true);

    const alkalineAlerts = evaluateAlerts(
      baseDevice,
      { ...baseSensor, liquid: { ...baseSensor.liquid, ph: 8.6 } },
      baseActuators,
      baseConfig,
      NOW,
    );
    expect(alkalineAlerts.some((a) => a.message.includes('Dosing pH DOWN'))).toBe(true);

    const lowTankAlerts = evaluateAlerts(
      baseDevice,
      { ...baseSensor, liquid: { ...baseSensor.liquid, distanceCm: 112 } },
      baseActuators,
      baseConfig,
      NOW,
    );
    expect(lowTankAlerts.some((a) => a.id === 'tank-low')).toBe(true);

    const highTankAlerts = evaluateAlerts(
      baseDevice,
      { ...baseSensor, liquid: { ...baseSensor.liquid, distanceCm: 22 } },
      baseActuators,
      baseConfig,
      NOW,
    );
    expect(highTankAlerts.some((a) => a.id === 'tank-high')).toBe(true);
  });

  it('does NOT emit power overload alerts even at high PZEM-004T power (v1 scope)', () => {
    const highPowerAlerts = evaluateAlerts(
      baseDevice,
      {
        ...baseSensor,
        power: { voltageV: 235, currentA: 12.5, powerW: 2500, energyKwh: 88.2 },
      },
      baseActuators,
      baseConfig,
      NOW,
    );
    expect(highPowerAlerts).toHaveLength(0);
  });

  it('emits critical Emergency Stop Terkunci (RTDB) alert when commands.emergencyStop is latched while reported is still false (offline E-Stop)', () => {
    const alerts = evaluateAlerts(
      { ...baseDevice, ready: false },
      baseSensor,
      { ...baseActuators, emergencyStop: false },
      baseConfig,
      NOW,
      { emergencyStop: true },
    );
    expect(
      alerts.some(
        (a) =>
          a.id === 'emergency-stop' &&
          a.severity === 'critical' &&
          a.title.includes('Terkunci (RTDB)'),
      ),
    ).toBe(true);
  });
});
