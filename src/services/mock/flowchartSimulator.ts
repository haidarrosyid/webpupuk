import { evaluatePhZone } from '../../domain/alertRules';
import type {
  ActuatorCommands,
  ActuatorReportedState,
  DeviceStatus,
  PhZone,
  SensorSnapshot,
  SimulationScenario,
  SystemConfig,
} from '../../types/monitoring';
import { formatRtcWib } from './seedData';

export interface SimulatorState {
  device: DeviceStatus;
  latestSensor: SensorSnapshot;
  actuators: ActuatorReportedState;
  commands: ActuatorCommands;
  prevPhZone: PhZone;
  simulateCommandTimeout: boolean;
}

const AUTO_MIXER_TIMER_SEC = 300;

function computeSimulatedPower(
  actuators: ActuatorReportedState,
  prevEnergyKwh: number,
  elapsedSec: number,
) {
  let watts = 28;
  if (actuators.shredder) watts += 480;
  if (actuators.waterPump) watts += 120;
  if (actuators.mixerRunning) watts += 155;
  if (actuators.dosingPhUp || actuators.dosingPhDown) watts += 24;

  const voltageV = 221.5;
  const currentA = Number((watts / voltageV).toFixed(2));
  const addedKwh = (watts * Math.max(0, elapsedSec)) / 3_600_000;
  return {
    voltageV,
    currentA,
    powerW: Number(watts.toFixed(1)),
    energyKwh: Number((prevEnergyKwh + addedKwh).toFixed(3)),
  };
}

export function evaluateStep(
  state: SimulatorState,
  config: SystemConfig,
  nowMs: number,
  elapsedSec = 1,
  options: { applyManualCommands?: boolean } = {},
): SimulatorState {
  const applyManualCommands = options.applyManualCommands ?? true;
  const nextDevice: DeviceStatus = { ...state.device };
  const nextSensor: SensorSnapshot = {
    ...state.latestSensor,
    solid: { ...state.latestSensor.solid },
    liquid: { ...state.latestSensor.liquid },
    power: { ...state.latestSensor.power },
  };
  const nextCommands: ActuatorCommands = { ...state.commands };
  const nextActuators: ActuatorReportedState = { ...state.actuators };

  const currentPhZone = evaluatePhZone(nextSensor.liquid.ph, config);

  if (nextCommands.emergencyStop) {
    nextActuators.emergencyStop = true;
    nextActuators.shredder = false;
    nextActuators.waterPump = false;
    nextActuators.mixerMode = applyManualCommands ? nextCommands.mixerMode : state.actuators.mixerMode;
    nextActuators.mixerRunning = false;
    nextActuators.mixerTimerRemainingSec = 0;
    nextActuators.dosingPhUp = false;
    nextActuators.dosingPhDown = false;
    nextActuators.updatedAt = nowMs;
  } else {
    nextActuators.emergencyStop = false;
    nextActuators.shredder = applyManualCommands ? nextCommands.shredder : state.actuators.shredder;
    nextActuators.waterPump = nextSensor.solid.moisture < config.moistureThreshold;
    nextActuators.dosingPhUp = currentPhZone === 'acid';
    nextActuators.dosingPhDown = currentPhZone === 'alkaline';
    nextActuators.mixerMode = applyManualCommands
      ? nextCommands.mixerMode
      : state.actuators.mixerMode;

    if (nextActuators.mixerMode === 'MANUAL') {
      nextActuators.mixerRunning = applyManualCommands
        ? nextCommands.mixerManualRun
        : state.actuators.mixerRunning;
      nextActuators.mixerTimerRemainingSec = 0;
    } else {
      const enteredIdealFromOutside = state.prevPhZone !== 'ideal' && currentPhZone === 'ideal';
      if (nextActuators.waterPump || enteredIdealFromOutside) {
        nextActuators.mixerRunning = true;
        nextActuators.mixerTimerRemainingSec = AUTO_MIXER_TIMER_SEC;
      } else if (nextActuators.mixerTimerRemainingSec > 0) {
        const remaining = Math.max(0, nextActuators.mixerTimerRemainingSec - elapsedSec);
        nextActuators.mixerTimerRemainingSec = remaining;
        nextActuators.mixerRunning = remaining > 0;
      } else {
        nextActuators.mixerRunning = false;
      }
    }

    nextActuators.updatedAt = nowMs;
  }

  nextSensor.power = computeSimulatedPower(nextActuators, nextSensor.power.energyKwh, elapsedSec);

  return {
    device: nextDevice,
    latestSensor: nextSensor,
    actuators: nextActuators,
    commands: nextCommands,
    prevPhZone: currentPhZone,
    simulateCommandTimeout: state.simulateCommandTimeout,
  };
}

export function applyScenario(
  state: SimulatorState,
  scenario: SimulationScenario,
  config: SystemConfig,
  nowMs: number,
): SimulatorState {
  const base: SimulatorState = {
    device: { ...state.device },
    latestSensor: {
      ...state.latestSensor,
      solid: { ...state.latestSensor.solid },
      liquid: { ...state.latestSensor.liquid },
      power: { ...state.latestSensor.power },
    },
    actuators: { ...state.actuators },
    commands: { ...state.commands },
    prevPhZone: state.prevPhZone,
    simulateCommandTimeout: state.simulateCommandTimeout,
  };

  switch (scenario) {
    case 'normal': {
      base.simulateCommandTimeout = false;
      base.device.ready = true;
      base.device.errorMessage = '';
      base.device.lastHeartbeat = nowMs;
      base.device.rtcTime = formatRtcWib(nowMs);
      base.commands.emergencyStop = false;
      base.commands.shredder = false;
      base.commands.mixerMode = 'AUTO';
      base.commands.mixerManualRun = false;
      base.actuators.mixerTimerRemainingSec = 0;
      base.latestSensor.timestamp = nowMs;
      base.latestSensor.source = 'auto';
      base.latestSensor.solid.moisture = Math.max(config.moistureThreshold + 5, 55);
      base.latestSensor.solid.temperature = 36.2;
      base.latestSensor.liquid.ph = Number(((config.phMin + config.phMax) / 2).toFixed(1));
      base.latestSensor.liquid.distanceCm = 45;
      base.prevPhZone = 'ideal';
      return evaluateStep(base, config, nowMs, 0);
    }

    case 'low_moisture': {
      base.simulateCommandTimeout = false;
      base.device.ready = true;
      base.device.errorMessage = '';
      base.device.lastHeartbeat = nowMs;
      base.device.rtcTime = formatRtcWib(nowMs);
      base.latestSensor.timestamp = nowMs;
      base.latestSensor.source = 'auto';
      base.latestSensor.solid.moisture = Math.max(1, Number((config.moistureThreshold - 3.8).toFixed(1)));
      return evaluateStep(base, config, nowMs, 0);
    }

    case 'acid_ph': {
      base.simulateCommandTimeout = false;
      base.device.ready = true;
      base.device.errorMessage = '';
      base.device.lastHeartbeat = nowMs;
      base.device.rtcTime = formatRtcWib(nowMs);
      base.latestSensor.timestamp = nowMs;
      base.latestSensor.source = 'auto';
      base.latestSensor.liquid.ph = Number((config.phMin - 0.7).toFixed(1));
      return evaluateStep(base, config, nowMs, 0);
    }

    case 'alkaline_ph': {
      base.simulateCommandTimeout = false;
      base.device.ready = true;
      base.device.errorMessage = '';
      base.device.lastHeartbeat = nowMs;
      base.device.rtcTime = formatRtcWib(nowMs);
      base.latestSensor.timestamp = nowMs;
      base.latestSensor.source = 'auto';
      base.latestSensor.liquid.ph = Number((config.phMax + 0.6).toFixed(1));
      return evaluateStep(base, config, nowMs, 0);
    }

    case 'ideal_ph': {
      base.simulateCommandTimeout = false;
      base.device.ready = true;
      base.device.errorMessage = '';
      base.device.lastHeartbeat = nowMs;
      base.device.rtcTime = formatRtcWib(nowMs);
      base.latestSensor.timestamp = nowMs;
      base.latestSensor.source = 'auto';
      base.latestSensor.solid.moisture = Math.max(config.moistureThreshold + 4, 54);
      base.latestSensor.liquid.ph = Number(((config.phMin + config.phMax) / 2).toFixed(1));
      if (base.prevPhZone === 'ideal') {
        base.prevPhZone = 'acid';
      }
      return evaluateStep(base, config, nowMs, 0);
    }

    case 'device_offline': {
      base.device.ready = false;
      base.device.errorMessage = 'Koneksi WiFi ESP32 terputus (simulasi)';
      base.device.lastHeartbeat = nowMs - (config.staleTimeoutSec + 35) * 1000;
      return base;
    }

    case 'stale_reading': {
      base.device.ready = true;
      base.device.errorMessage = '';
      base.device.lastHeartbeat = nowMs;
      base.device.rtcTime = formatRtcWib(nowMs);
      base.latestSensor.timestamp = nowMs - (config.staleTimeoutSec + 30) * 1000;
      return base;
    }

    case 'command_timeout': {
      base.device.ready = true;
      base.device.errorMessage = '';
      base.device.lastHeartbeat = nowMs;
      base.device.rtcTime = formatRtcWib(nowMs);
      base.simulateCommandTimeout = true;
      return base;
    }
  }
}
