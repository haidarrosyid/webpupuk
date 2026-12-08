export type UserRole = 'admin' | 'operator';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
}

export interface DeviceStatus {
  ready: boolean;
  errorMessage: string;
  lastHeartbeat: number;
  rtcTime: string;
  firmwareVersion: string;
}

export interface SolidSensorReading {
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  temperature: number;
  moisture: number;
  ec?: number;
}

export interface LiquidSensorReading {
  ph: number;
  tds: number;
  distanceCm: number;
}

export interface PowerReading {
  voltageV: number;
  currentA: number;
  powerW: number;
  energyKwh: number;
}

export type ReadingSource = 'manual' | 'auto' | 'periodic';

export interface SensorSnapshot {
  timestamp: number;
  ackReadSensorNonce?: number;
  source: ReadingSource;
  solid: SolidSensorReading;
  liquid: LiquidSensorReading;
  power: PowerReading;
}

export type MixerMode = 'AUTO' | 'MANUAL';

export interface ActuatorReportedState {
  shredder: boolean;
  waterPump: boolean;
  mixerMode: MixerMode;
  mixerRunning: boolean;
  mixerTimerRemainingSec: number;
  dosingPhUp: boolean;
  dosingPhDown: boolean;
  emergencyStop: boolean;
  updatedAt: number;
}

export interface ActuatorCommands {
  readSensorNonce: number;
  shredder: boolean;
  mixerMode: MixerMode;
  mixerManualRun: boolean;
  emergencyStop: boolean;
  requestedBy: string;
  requestedAt: number;
}

export type ActuatorCommandPatch = Partial<
  Pick<ActuatorCommands, 'shredder' | 'mixerMode' | 'mixerManualRun'>
>;

export interface SystemConfig {
  moistureThreshold: number;
  phMin: number;
  phMax: number;
  tankEmptyDistanceCm: number;
  tankFullDistanceCm: number;
  tankCapacityLiters: number;
  staleTimeoutSec: number;
}

export type BatchType = 'solid' | 'liquid';
export type BatchStatus = 'active' | 'harvested' | 'cancelled';

export interface BatchNote {
  id: string;
  timestamp: number;
  author: string;
  text: string;
}

export interface Batch {
  id: string;
  code: string;
  type: BatchType;
  status: BatchStatus;
  startDate: number;
  targetHarvestDate: number;
  actualHarvestDate: number | null;
  inputMaterialDesc: string;
  inputAmount: number;
  inputUnit: string;
  harvestYield: number | null;
  harvestUnit: string;
  createdBy: string;
  createdByName?: string;
  notes: BatchNote[];
}

export interface CreateBatchInput {
  code: string;
  type: BatchType;
  startDate: number;
  targetHarvestDate: number;
  inputMaterialDesc: string;
  inputAmount: number;
  inputUnit: string;
  createdBy: string;
  createdByName?: string;
}

export interface HarvestBatchInput {
  harvestYield: number;
  actualHarvestDate: number;
  harvestNote?: string;
  author?: string;
}

export interface SensorLogActuators {
  shredder: boolean;
  waterPump: boolean;
  mixerRunning: boolean;
  dosingPhUp: boolean;
  dosingPhDown: boolean;
}

export interface SensorLog {
  id: string;
  timestamp: number;
  source: ReadingSource;
  solid: SolidSensorReading;
  liquid: LiquidSensorReading;
  power: PowerReading;
  actuators: SensorLogActuators;
}

export type DataSourceMode = 'mock' | 'firebase';

export type AlertSeverity = 'critical' | 'warning' | 'info';

export interface AlertItem {
  id: string;
  severity: AlertSeverity;
  title: string;
  message: string;
}

export type PhZone = 'acid' | 'ideal' | 'alkaline';

export interface TankLevelResult {
  levelPercent: number;
  volumeLiters: number;
  liquidHeightCm: number;
  isBlindZone: boolean;
  isValidConfig: boolean;
}

export type SimulationScenario =
  | 'normal'
  | 'low_moisture'
  | 'acid_ph'
  | 'alkaline_ph'
  | 'ideal_ph'
  | 'device_offline'
  | 'stale_reading'
  | 'command_timeout';
