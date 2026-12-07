import { describe, expect, it } from 'vitest';
import {
  applyScenario,
  evaluateStep,
  type SimulatorState,
} from '../../services/mock/flowchartSimulator';
import type { SystemConfig } from '../../types/monitoring';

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

function createBaseState(): SimulatorState {
  return {
    device: {
      ready: true,
      errorMessage: '',
      lastHeartbeat: NOW,
      rtcTime: '2026-12-07 16:40:00',
      firmwareVersion: '1.0.0-sim',
    },
    latestSensor: {
      timestamp: NOW,
      ackReadSensorNonce: 0,
      source: 'periodic',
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
        currentA: 0.45,
        powerW: 99.6,
        energyKwh: 12.64,
      },
    },
    actuators: {
      shredder: false,
      waterPump: false,
      mixerMode: 'AUTO',
      mixerRunning: false,
      mixerTimerRemainingSec: 0,
      dosingPhUp: false,
      dosingPhDown: false,
      emergencyStop: false,
      updatedAt: NOW,
    },
    commands: {
      readSensorNonce: 0,
      shredder: false,
      mixerMode: 'AUTO',
      mixerManualRun: false,
      emergencyStop: false,
      requestedBy: 'system',
      requestedAt: NOW,
    },
    prevPhZone: 'ideal',
    simulateCommandTimeout: false,
  };
}

describe('FlowchartSimulator', () => {
  it('TC-05: activates waterPump and starts 300s AUTO mixer when moisture < moistureThreshold', () => {
    const state = createBaseState();
    state.latestSensor.solid.moisture = 44;

    const next = evaluateStep(state, config, NOW + 1000, 1);
    expect(next.actuators.waterPump).toBe(true);
    expect(next.actuators.mixerRunning).toBe(true);
    expect(next.actuators.mixerTimerRemainingSec).toBe(300);
  });

  it('TC-06: activates Dosing pH UP when pH < phMin', () => {
    const state = applyScenario(createBaseState(), 'acid_ph', config, NOW);
    expect(state.latestSensor.liquid.ph).toBeLessThan(config.phMin);
    expect(state.actuators.dosingPhUp).toBe(true);
    expect(state.actuators.dosingPhDown).toBe(false);
  });

  it('TC-07: activates Dosing pH DOWN when pH > phMax', () => {
    const state = applyScenario(createBaseState(), 'alkaline_ph', config, NOW);
    expect(state.latestSensor.liquid.ph).toBeGreaterThan(config.phMax);
    expect(state.actuators.dosingPhDown).toBe(true);
    expect(state.actuators.dosingPhUp).toBe(false);
  });

  it('TC-08: turns off dosing and triggers 300s mixer when pH returns to ideal 6..8, then stops after 300s', () => {
    const acidState = applyScenario(createBaseState(), 'acid_ph', config, NOW);
    expect(acidState.prevPhZone).toBe('acid');

    const idealState = applyScenario(acidState, 'ideal_ph', config, NOW + 5_000);
    expect(idealState.actuators.dosingPhUp).toBe(false);
    expect(idealState.actuators.dosingPhDown).toBe(false);
    expect(idealState.actuators.mixerRunning).toBe(true);
    expect(idealState.actuators.mixerTimerRemainingSec).toBe(300);

    const afterDone = evaluateStep(idealState, config, NOW + 306_000, 300);
    expect(afterDone.actuators.mixerTimerRemainingSec).toBe(0);
    expect(afterDone.actuators.mixerRunning).toBe(false);
  });

  it('TC-09: honors MANUAL override on shared Motor Pengaduk regardless of AUTO conditions', () => {
    const state = createBaseState();
    state.commands.mixerMode = 'MANUAL';
    state.commands.mixerManualRun = true;

    const next = evaluateStep(state, config, NOW + 1000, 1);
    expect(next.actuators.mixerMode).toBe('MANUAL');
    expect(next.actuators.mixerRunning).toBe(true);
  });

  it('TC-11: stops all 5 actuators and clears mixer timer when Emergency Stop is true', () => {
    const state = applyScenario(createBaseState(), 'low_moisture', config, NOW);
    state.commands.shredder = true;
    state.commands.emergencyStop = true;

    const next = evaluateStep(state, config, NOW + 1000, 1);
    expect(next.actuators.emergencyStop).toBe(true);
    expect(next.actuators.shredder).toBe(false);
    expect(next.actuators.waterPump).toBe(false);
    expect(next.actuators.mixerRunning).toBe(false);
    expect(next.actuators.dosingPhUp).toBe(false);
    expect(next.actuators.dosingPhDown).toBe(false);
    expect(next.actuators.mixerTimerRemainingSec).toBe(0);
  });
});
