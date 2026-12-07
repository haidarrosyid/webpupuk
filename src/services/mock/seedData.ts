import type {
  ActuatorCommands,
  ActuatorReportedState,
  Batch,
  DeviceStatus,
  PhZone,
  SensorLog,
  SensorSnapshot,
  SystemConfig,
  UserProfile,
} from '../../types/monitoring';

export interface StoredMockUser extends UserProfile {
  password: string;
}

export interface MockPersistedState {
  version: number;
  device: DeviceStatus;
  latestSensor: SensorSnapshot;
  actuators: ActuatorReportedState;
  commands: ActuatorCommands;
  config: SystemConfig;
  batches: Batch[];
  sensorLogs: SensorLog[];
  users: StoredMockUser[];
  currentUserUid: string | null;
  prevPhZone: PhZone;
  simulateCommandTimeout: boolean;
}

export const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  moistureThreshold: 50,
  phMin: 6.0,
  phMax: 8.0,
  tankEmptyDistanceCm: 120,
  tankFullDistanceCm: 20,
  tankCapacityLiters: 200,
  staleTimeoutSec: 60,
};

export function formatRtcWib(timestampMs: number): string {
  const wib = new Date(timestampMs + 7 * 60 * 60 * 1000);
  const yyyy = wib.getUTCFullYear();
  const mm = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(wib.getUTCDate()).padStart(2, '0');
  const hh = String(wib.getUTCHours()).padStart(2, '0');
  const min = String(wib.getUTCMinutes()).padStart(2, '0');
  const sec = String(wib.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${sec}`;
}

export function createSeedState(nowMs: number = Date.now()): MockPersistedState {
  const dayMs = 86_400_000;
  const hourMs = 3_600_000;

  const users: StoredMockUser[] = [
    {
      uid: 'uid_admin_01',
      name: 'Muchammad Haidar Rosyid',
      email: 'admin@tpst.id',
      role: 'admin',
      active: true,
      password: 'admin123',
    },
    {
      uid: 'uid_operator_01',
      name: 'Operator TPST 1',
      email: 'operator@tpst.id',
      role: 'operator',
      active: true,
      password: 'operator123',
    },
  ];

  const batches: Batch[] = [
    {
      id: 'batch_solid_001',
      code: 'PDT-2026-001',
      type: 'solid',
      status: 'active',
      startDate: nowMs - 6 * dayMs,
      targetHarvestDate: nowMs + 8 * dayMs,
      actualHarvestDate: null,
      inputMaterialDesc: 'Sampah organik pasar + serbuk gergaji + bioaktivator EM4',
      inputAmount: 85,
      inputUnit: 'kg',
      harvestYield: null,
      harvestUnit: 'kg',
      createdBy: 'Operator TPST 1',
      notes: [
        {
          id: 'note_s1',
          timestamp: nowMs - 3 * dayMs,
          author: 'Operator TPST 1',
          text: 'Pembalikan media manual selesai, suhu stabil 35.8 C.',
        },
        {
          id: 'note_s2',
          timestamp: nowMs - 6 * hourMs,
          author: 'Operator TPST 1',
          text: 'Aroma fermentasi normal, warna mulai coklat gelap.',
        },
      ],
    },
    {
      id: 'batch_liquid_001',
      code: 'CIR-2026-001',
      type: 'liquid',
      status: 'active',
      startDate: nowMs - 4 * dayMs,
      targetHarvestDate: nowMs + 6 * dayMs,
      actualHarvestDate: null,
      inputMaterialDesc: 'Lindi organik + molase + bioaktivator EM4',
      inputAmount: 160,
      inputUnit: 'L',
      harvestYield: null,
      harvestUnit: 'L',
      createdBy: 'Operator TPST 1',
      notes: [
        {
          id: 'note_l1',
          timestamp: nowMs - 24 * hourMs,
          author: 'Operator TPST 1',
          text: 'pH stabil di 6.8, larutan tidak berbusa berlebih.',
        },
      ],
    },
    {
      id: 'batch_solid_000',
      code: 'PDT-2026-000',
      type: 'solid',
      status: 'harvested',
      startDate: nowMs - 20 * dayMs,
      targetHarvestDate: nowMs - 6 * dayMs,
      actualHarvestDate: nowMs - 6 * dayMs,
      inputMaterialDesc: 'Sampah daun kampus UNDIP + sekam bakar + EM4',
      inputAmount: 90,
      inputUnit: 'kg',
      harvestYield: 54,
      harvestUnit: 'kg',
      createdBy: 'Operator TPST 1',
      notes: [
        {
          id: 'note_s0',
          timestamp: nowMs - 6 * dayMs,
          author: 'Operator TPST 1',
          text: 'Panen berhasil, tekstur remah dan bau seperti tanah.',
        },
      ],
    },
    {
      id: 'batch_liquid_000',
      code: 'CIR-2026-000',
      type: 'liquid',
      status: 'harvested',
      startDate: nowMs - 17 * dayMs,
      targetHarvestDate: nowMs - 7 * dayMs,
      actualHarvestDate: nowMs - 7 * dayMs,
      inputMaterialDesc: 'Sisa buah kantin + air cucian beras + molase',
      inputAmount: 150,
      inputUnit: 'L',
      harvestYield: 132,
      harvestUnit: 'L',
      createdBy: 'Muchammad Haidar Rosyid',
      notes: [
        {
          id: 'note_l0',
          timestamp: nowMs - 7 * dayMs,
          author: 'Muchammad Haidar Rosyid',
          text: 'Pupuk Cair dipanen jernih kecoklatan, pH akhir 6.9.',
        },
      ],
    },
  ];

  const sensorLogs: SensorLog[] = [];
  const totalLogs = 48;
  for (let i = 0; i < totalLogs; i++) {
    const offsetHours = (totalLogs - 1 - i) * 3;
    const ts = nowMs - offsetHours * hourMs - 12_000;
    const isDip = i === totalLogs - 5 || i === totalLogs - 1;
    const isAcidBlip = i === totalLogs - 16;

    const moisture = isDip
      ? Number((46.2 + (i === totalLogs - 5 ? 1.1 : 0)).toFixed(1))
      : Number((52.5 + Math.sin(i * 0.45) * 4.2).toFixed(1));
    const temperature = Number((35.2 + Math.cos(i * 0.3) * 1.6).toFixed(1));
    const ph = isAcidBlip ? 5.6 : Number((6.8 + Math.sin(i * 0.35) * 0.4).toFixed(2));
    const tds = Math.round(910 + i * 0.9 + Math.sin(i * 0.5) * 18);
    const distanceCm = Number((44 + Math.sin(i * 0.25) * 3.5).toFixed(1));

    const waterPump = moisture < DEFAULT_SYSTEM_CONFIG.moistureThreshold;
    const dosingPhUp = ph < DEFAULT_SYSTEM_CONFIG.phMin;
    const dosingPhDown = ph > DEFAULT_SYSTEM_CONFIG.phMax;
    const mixerRunning = waterPump;
    const powerW = Number(
      (42 + (waterPump ? 120 : 0) + (mixerRunning ? 152.5 : 0) + (dosingPhUp ? 25 : 0)).toFixed(1),
    );
    const voltageV = Number((220.4 + Math.sin(i * 0.2) * 1.4).toFixed(1));
    const currentA = Number((powerW / voltageV).toFixed(2));
    const energyKwh = Number((8.4 + i * 0.09).toFixed(2));

    sensorLogs.push({
      id: `seed_log_${String(i + 1).padStart(3, '0')}`,
      timestamp: ts,
      source: i === totalLogs - 1 ? 'manual' : waterPump || dosingPhUp ? 'auto' : 'periodic',
      solid: {
        nitrogen: Math.round(138 + i * 0.15),
        phosphorus: Math.round(58 + i * 0.09),
        potassium: Math.round(172 + i * 0.17),
        temperature,
        moisture,
      },
      liquid: {
        ph,
        tds,
        distanceCm,
      },
      power: {
        voltageV,
        currentA,
        powerW,
        energyKwh,
      },
      actuators: {
        shredder: false,
        waterPump,
        mixerRunning,
        dosingPhUp,
        dosingPhDown,
      },
    });
  }

  const lastLog = sensorLogs[sensorLogs.length - 1];
  const latestSensor: SensorSnapshot = {
    timestamp: nowMs - 12_000,
    ackReadSensorNonce: 0,
    source: 'manual',
    solid: {
      nitrogen: 145,
      phosphorus: 62,
      potassium: 180,
      temperature: 36.4,
      moisture: 54.2,
    },
    liquid: {
      ph: 6.8,
      tds: 950,
      distanceCm: 45.0,
    },
    power: {
      voltageV: 221.5,
      currentA: 0.42,
      powerW: 93.0,
      energyKwh: lastLog.power.energyKwh,
    },
  };

  return {
    version: 1,
    device: {
      ready: true,
      errorMessage: '',
      lastHeartbeat: nowMs - 8_000,
      rtcTime: formatRtcWib(nowMs - 8_000),
      firmwareVersion: '1.0.0-sim',
    },
    latestSensor,
    actuators: {
      shredder: false,
      waterPump: false,
      mixerMode: 'AUTO',
      mixerRunning: false,
      mixerTimerRemainingSec: 0,
      dosingPhUp: false,
      dosingPhDown: false,
      emergencyStop: false,
      updatedAt: nowMs - 8_000,
    },
    commands: {
      readSensorNonce: 0,
      shredder: false,
      mixerMode: 'AUTO',
      mixerManualRun: false,
      emergencyStop: false,
      requestedBy: 'system',
      requestedAt: nowMs - 8_000,
    },
    config: { ...DEFAULT_SYSTEM_CONFIG },
    batches,
    sensorLogs,
    users,
    currentUserUid: null,
    prevPhZone: 'ideal',
    simulateCommandTimeout: false,
  };
}
