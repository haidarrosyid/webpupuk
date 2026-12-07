import { describe, expect, it } from 'vitest';
import {
  getMixerEffectiveReason,
  resolveActuatorCapabilities,
} from '../../domain/actuatorPriority';
import type {
  ActuatorReportedState,
  DeviceStatus,
  SensorSnapshot,
  SystemConfig,
} from '../../types/monitoring';

const NOW = 1_796_600_000_000;

const config: SystemConfig = {
  moistureThreshold: 50,
  phMin: 6.0,
  phMax: 8.0,
  tankEmptyDistanceCm: 120,
  tankFullDistanceCm: 20,
  tankCapacityLiters: 200,
  staleTimeoutSec: 60,
};

const onlineDevice: DeviceStatus = {
  ready: true,
  errorMessage: '',
  lastHeartbeat: NOW - 5_000,
  rtcTime: '2026-12-07 16:40:00',
  firmwareVersion: '1.0.0',
};

const freshSensor: SensorSnapshot = {
  timestamp: NOW - 5_000,
  source: 'manual',
  solid: { nitrogen: 145, phosphorus: 62, potassium: 180, temperature: 36.4, moisture: 54 },
  liquid: { ph: 6.8, tds: 950, distanceCm: 45 },
  power: { voltageV: 221.5, currentA: 1.42, powerW: 314.5, energyKwh: 12.64 },
};

const idleActuators: ActuatorReportedState = {
  shredder: false,
  waterPump: false,
  mixerMode: 'AUTO',
  mixerRunning: false,
  mixerTimerRemainingSec: 0,
  dosingPhUp: false,
  dosingPhDown: false,
  emergencyStop: false,
  updatedAt: NOW - 5_000,
};

describe('resolveActuatorCapabilities', () => {
  it('locks shredder and mixer when Emergency Stop is active, allowing reset and re-trigger', () => {
    const cap = resolveActuatorCapabilities(
      onlineDevice,
      freshSensor,
      { ...idleActuators, emergencyStop: true },
      config,
      NOW,
    );
    expect(cap.canControlShredder).toBe(false);
    expect(cap.canControlMixer).toBe(false);
    expect(cap.canResetEmergencyStop).toBe(true);
    expect(cap.canTriggerEmergencyStop).toBe(true);
    expect(cap.lockReason).toContain('Emergency Stop');

    const offlineEstop = resolveActuatorCapabilities(
      { ...onlineDevice, ready: false },
      freshSensor,
      { ...idleActuators, emergencyStop: true },
      config,
      NOW,
    );
    expect(offlineEstop.canResetEmergencyStop).toBe(false);
    expect(offlineEstop.canTriggerEmergencyStop).toBe(true);
  });

  it('locks manual controls and manual read when Perangkat Offline, but keeps Emergency Stop enabled', () => {
    const cap = resolveActuatorCapabilities(
      { ...onlineDevice, lastHeartbeat: NOW - 90_000 },
      freshSensor,
      idleActuators,
      config,
      NOW,
    );
    expect(cap.canControlShredder).toBe(false);
    expect(cap.canControlMixer).toBe(false);
    expect(cap.canTriggerManualRead).toBe(false);
    expect(cap.canTriggerEmergencyStop).toBe(true);
    expect(cap.lockReason).toContain('Perangkat Offline');
  });

  it('does NOT lock manual controls on Pembacaan Usang when ESP32 is online and ready', () => {
    const cap = resolveActuatorCapabilities(
      onlineDevice,
      { ...freshSensor, timestamp: NOW - 90_000 },
      idleActuators,
      config,
      NOW,
    );
    expect(cap.canControlShredder).toBe(true);
    expect(cap.canControlMixer).toBe(true);
    expect(cap.canTriggerManualRead).toBe(true);
    expect(cap.lockReason).toBeNull();
  });

  it('reflects RTDB-latched Emergency Stop from commands.emergencyStop even when reported.emergencyStop is still false', () => {
    const offlineLatched = resolveActuatorCapabilities(
      { ...onlineDevice, ready: false },
      freshSensor,
      { ...idleActuators, emergencyStop: false },
      config,
      NOW,
      { emergencyStop: true },
    );
    expect(offlineLatched.isEmergencyStopActive).toBe(true);
    expect(offlineLatched.isEmergencyStopPendingAck).toBe(true);
    expect(offlineLatched.canControlShredder).toBe(false);
    expect(offlineLatched.canControlMixer).toBe(false);
    expect(offlineLatched.canResetEmergencyStop).toBe(false);
    expect(offlineLatched.lockReason).toContain('RTDB');

    const onlinePendingAck = resolveActuatorCapabilities(
      onlineDevice,
      freshSensor,
      { ...idleActuators, emergencyStop: false },
      config,
      NOW,
      { emergencyStop: true },
    );
    expect(onlinePendingAck.isEmergencyStopActive).toBe(true);
    expect(onlinePendingAck.canResetEmergencyStop).toBe(true);
  });
});

describe('getMixerEffectiveReason', () => {
  it('distinguishes Emergency Stop, Override Manual, Otomatis aktif, and Siaga', () => {
    expect(
      getMixerEffectiveReason({ ...idleActuators, emergencyStop: true }, freshSensor, config),
    ).toContain('Emergency Stop');

    expect(
      getMixerEffectiveReason(
        { ...idleActuators, mixerMode: 'MANUAL', mixerRunning: true },
        freshSensor,
        config,
      ),
    ).toContain('Override Manual Aktif');

    expect(
      getMixerEffectiveReason(
        { ...idleActuators, mixerMode: 'AUTO', mixerRunning: true, waterPump: true },
        freshSensor,
        config,
      ),
    ).toContain('Pompa Air');

    expect(
      getMixerEffectiveReason(
        { ...idleActuators, mixerMode: 'AUTO', mixerRunning: true, waterPump: false },
        freshSensor,
        config,
      ),
    ).toContain('pH ideal');

    expect(getMixerEffectiveReason(idleActuators, freshSensor, config)).toContain('Siaga');
  });
});
