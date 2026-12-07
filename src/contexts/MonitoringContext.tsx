import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { DEFAULT_SYSTEM_CONFIG } from '../services/mock/seedData';
import type {
  ActuatorCommandPatch,
  ActuatorCommands,
  ActuatorReportedState,
  Batch,
  DeviceStatus,
  SensorSnapshot,
  SystemConfig,
  UserProfile,
} from '../types/monitoring';
import { useAuth } from './AuthContext';

export interface MonitoringContextValue {
  device: DeviceStatus;
  latestSensor: SensorSnapshot;
  actuators: ActuatorReportedState;
  commands: ActuatorCommands;
  config: SystemConfig;
  batches: Batch[];
  users: UserProfile[];
  nowMs: number;
  pendingFields: Record<string, boolean>;
  lastError: string | null;
  clearError: () => void;
  requestManualRead: () => Promise<void>;
  sendCommand: (patch: ActuatorCommandPatch) => Promise<void>;
  triggerEmergencyStop: () => Promise<void>;
  resetEmergencyStop: () => Promise<void>;
}

const INITIAL_DEVICE: DeviceStatus = {
  ready: false,
  errorMessage: '',
  lastHeartbeat: 0,
  rtcTime: '-',
  firmwareVersion: '-',
};

const INITIAL_SENSOR: SensorSnapshot = {
  timestamp: 0,
  source: 'periodic',
  solid: { nitrogen: 0, phosphorus: 0, potassium: 0, temperature: 0, moisture: 0 },
  liquid: { ph: 7, tds: 0, distanceCm: 120 },
  power: { voltageV: 0, currentA: 0, powerW: 0, energyKwh: 0 },
};

const INITIAL_ACTUATORS: ActuatorReportedState = {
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

const INITIAL_COMMANDS: ActuatorCommands = {
  readSensorNonce: 0,
  shredder: false,
  mixerMode: 'AUTO',
  mixerManualRun: false,
  emergencyStop: false,
  requestedBy: '',
  requestedAt: 0,
};

const MonitoringContext = createContext<MonitoringContextValue | null>(null);

export function MonitoringProvider({ children }: { children: ReactNode }) {
  const { repository, user } = useAuth();

  const [device, setDevice] = useState<DeviceStatus>(INITIAL_DEVICE);
  const [latestSensor, setLatestSensor] = useState<SensorSnapshot>(INITIAL_SENSOR);
  const [actuators, setActuators] = useState<ActuatorReportedState>(INITIAL_ACTUATORS);
  const [commands, setCommands] = useState<ActuatorCommands>(INITIAL_COMMANDS);
  const [config, setConfig] = useState<SystemConfig>(DEFAULT_SYSTEM_CONFIG);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [pendingFields, setPendingFields] = useState<Record<string, boolean>>({});
  const [lastError, setLastError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setDevice(INITIAL_DEVICE);
      setLatestSensor(INITIAL_SENSOR);
      setActuators(INITIAL_ACTUATORS);
      setCommands(INITIAL_COMMANDS);
      setConfig(DEFAULT_SYSTEM_CONFIG);
      setBatches([]);
      setUsers([]);
      setPendingFields({});
      setLastError(null);
      return;
    }

    const unsubs = [
      repository.subscribeDeviceStatus(setDevice),
      repository.subscribeLatestSensor(setLatestSensor),
      repository.subscribeActuators(setActuators),
      repository.subscribeCommands(setCommands),
      repository.subscribeConfig(setConfig),
      repository.subscribeBatches(setBatches),
    ];

    if (user.role === 'admin') {
      unsubs.push(repository.subscribeUsers(setUsers));
    } else {
      setUsers([]);
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [repository, user?.uid, user?.role]);

  useEffect(() => {
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const clearError = useCallback(() => setLastError(null), []);

  const setPending = useCallback((keys: string[], active: boolean) => {
    setPendingFields((prev) => {
      const next = { ...prev };
      for (const k of keys) {
        if (active) {
          next[k] = true;
        } else {
          delete next[k];
        }
      }
      return next;
    });
  }, []);

  const requestManualRead = useCallback(async () => {
    const actor = user?.uid ?? 'operator';
    setLastError(null);
    setPending(['manualRead'], true);
    try {
      await repository.requestManualSensorRead(actor);
    } catch (err) {
      setLastError(err instanceof Error ? err.message : 'Gagal membaca sensor manual.');
    } finally {
      setPending(['manualRead'], false);
    }
  }, [repository, setPending, user?.uid]);

  const sendCommand = useCallback(
    async (patch: ActuatorCommandPatch) => {
      const actor = user?.uid ?? 'operator';
      const keys = Object.keys(patch);
      setLastError(null);
      setPending(keys, true);
      try {
        await repository.sendActuatorCommand(patch, actor);
      } catch (err) {
        setLastError(err instanceof Error ? err.message : 'Gagal mengirim perintah aktuator.');
      } finally {
        setPending(keys, false);
      }
    },
    [repository, setPending, user?.uid],
  );

  const triggerEmergencyStop = useCallback(async () => {
    const actor = user?.uid ?? 'operator';
    setLastError(null);
    setPending(['emergencyStop'], true);
    try {
      await repository.triggerEmergencyStop(actor);
    } catch (err) {
      setLastError(err instanceof Error ? err.message : 'Gagal memicu Emergency Stop.');
    } finally {
      setPending(['emergencyStop'], false);
    }
  }, [repository, setPending, user?.uid]);

  const resetEmergencyStop = useCallback(async () => {
    const actor = user?.uid ?? 'operator';
    setLastError(null);
    setPending(['emergencyStop'], true);
    try {
      await repository.resetEmergencyStop(actor);
    } catch (err) {
      setLastError(err instanceof Error ? err.message : 'Gagal melepas Emergency Stop.');
    } finally {
      setPending(['emergencyStop'], false);
    }
  }, [repository, setPending, user?.uid]);

  const value = useMemo<MonitoringContextValue>(
    () => ({
      device,
      latestSensor,
      actuators,
      commands,
      config,
      batches,
      users,
      nowMs,
      pendingFields,
      lastError,
      clearError,
      requestManualRead,
      sendCommand,
      triggerEmergencyStop,
      resetEmergencyStop,
    }),
    [
      device,
      latestSensor,
      actuators,
      commands,
      config,
      batches,
      users,
      nowMs,
      pendingFields,
      lastError,
      clearError,
      requestManualRead,
      sendCommand,
      triggerEmergencyStop,
      resetEmergencyStop,
    ],
  );

  return <MonitoringContext.Provider value={value}>{children}</MonitoringContext.Provider>;
}

export function useMonitoring(): MonitoringContextValue {
  const ctx = useContext(MonitoringContext);
  if (!ctx) {
    throw new Error('useMonitoring harus digunakan di dalam MonitoringProvider.');
  }
  return ctx;
}
