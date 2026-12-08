import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createDefaultActuatorCommands,
  createDefaultActuatorState,
  createDefaultDeviceStatus,
  createDefaultSensorSnapshot,
  DEFAULT_SYSTEM_CONFIG,
} from '../config/defaultState';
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
  telemetryLoading: boolean;
  batchesLoading: boolean;
  usersLoading: boolean;
  pendingFields: Record<string, boolean>;
  lastError: string | null;
  clearError: () => void;
  requestManualRead: () => Promise<void>;
  sendCommand: (patch: ActuatorCommandPatch) => Promise<void>;
  triggerEmergencyStop: () => Promise<void>;
  resetEmergencyStop: () => Promise<void>;
}

const INITIAL_DEVICE: DeviceStatus = createDefaultDeviceStatus();
const INITIAL_SENSOR: SensorSnapshot = createDefaultSensorSnapshot();
const INITIAL_ACTUATORS: ActuatorReportedState = createDefaultActuatorState();
const INITIAL_COMMANDS: ActuatorCommands = createDefaultActuatorCommands();

const MonitoringContext = createContext<MonitoringContextValue | null>(null);
const MonitoringClockContext = createContext<number>(Date.now());

function isSupersededOrEstopCancellation(message: string): boolean {
  return (
    message.includes('Emergency Stop ditekan') ||
    message.includes('digantikan oleh perintah terbaru') ||
    message.includes('digantikan oleh permintaan baru') ||
    message.includes('Koneksi Firebase ditutup') ||
    message.includes('Repository simulasi ditutup')
  );
}

export function MonitoringProvider({ children }: { children: ReactNode }) {
  const { repository, user } = useAuth();

  const [device, setDevice] = useState<DeviceStatus>(INITIAL_DEVICE);
  const [latestSensor, setLatestSensor] = useState<SensorSnapshot>(INITIAL_SENSOR);
  const [actuators, setActuators] = useState<ActuatorReportedState>(INITIAL_ACTUATORS);
  const [commands, setCommands] = useState<ActuatorCommands>(INITIAL_COMMANDS);
  const [config, setConfig] = useState<SystemConfig>(DEFAULT_SYSTEM_CONFIG);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [telemetryLoading, setTelemetryLoading] = useState<boolean>(false);
  const [batchesLoading, setBatchesLoading] = useState<boolean>(false);
  const [usersLoading, setUsersLoading] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [pendingFields, setPendingFields] = useState<Record<string, boolean>>({});
  const [lastError, setLastError] = useState<string | null>(null);

  const serverTimeOffsetRef = useRef<number>(0);
  const pendingCountsRef = useRef<Record<string, number>>({});
  const sessionEpochRef = useRef<number>(0);
  const estopEpochRef = useRef<number>(0);

  useEffect(() => {
    sessionEpochRef.current += 1;
    pendingCountsRef.current = {};
    setPendingFields({});
    setLastError(null);

    if (!user) {
      serverTimeOffsetRef.current = 0;
      setDevice(INITIAL_DEVICE);
      setLatestSensor(INITIAL_SENSOR);
      setActuators(INITIAL_ACTUATORS);
      setCommands(INITIAL_COMMANDS);
      setConfig(DEFAULT_SYSTEM_CONFIG);
      setBatches([]);
      setUsers([]);
      setTelemetryLoading(false);
      setBatchesLoading(false);
      setUsersLoading(false);
      return;
    }

    setTelemetryLoading(true);
    setBatchesLoading(true);
    let deviceLoaded = false;
    let sensorLoaded = false;
    let actuatorsLoaded = false;
    let commandsLoaded = false;

    const markReady = () => {
      if (deviceLoaded && sensorLoaded && actuatorsLoaded && commandsLoaded) {
        setTelemetryLoading(false);
      }
    };

    const unsubs = [
      repository.subscribeDeviceStatus((next) => {
        setDevice(next);
        deviceLoaded = true;
        markReady();
      }),
      repository.subscribeLatestSensor((next) => {
        setLatestSensor(next);
        sensorLoaded = true;
        markReady();
      }),
      repository.subscribeActuators((next) => {
        setActuators(next);
        actuatorsLoaded = true;
        markReady();
      }),
      repository.subscribeCommands((next) => {
        setCommands(next);
        commandsLoaded = true;
        markReady();
      }),
      repository.subscribeConfig(setConfig),
      repository.subscribeBatches((next) => {
        setBatches(next);
        setBatchesLoading(false);
      }),
    ];

    if (repository.subscribeServerTimeOffset) {
      unsubs.push(
        repository.subscribeServerTimeOffset((offsetMs) => {
          serverTimeOffsetRef.current = Number.isFinite(offsetMs) ? offsetMs : 0;
          setNowMs(Date.now() + serverTimeOffsetRef.current);
        }),
      );
    } else {
      serverTimeOffsetRef.current = 0;
    }

    if (user.role === 'admin') {
      setUsersLoading(true);
      unsubs.push(
        repository.subscribeUsers((next) => {
          setUsers(next);
          setUsersLoading(false);
        }),
      );
    } else {
      setUsers([]);
      setUsersLoading(false);
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [repository, user?.uid, user?.role]);

  useEffect(() => {
    const id = setInterval(() => {
      setNowMs(Date.now() + serverTimeOffsetRef.current);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const clearError = useCallback(() => setLastError(null), []);

  const adjustPending = useCallback((keys: string[], delta: 1 | -1) => {
    const counts = pendingCountsRef.current;
    for (const k of keys) {
      const nextCount = Math.max(0, (counts[k] ?? 0) + delta);
      if (nextCount === 0) {
        delete counts[k];
      } else {
        counts[k] = nextCount;
      }
    }
    const nextFlags: Record<string, boolean> = {};
    for (const k of Object.keys(counts)) {
      nextFlags[k] = true;
    }
    setPendingFields(nextFlags);
  }, []);

  const requestManualRead = useCallback(async () => {
    const actor = user?.uid ?? 'operator';
    const sessionAtStart = sessionEpochRef.current;
    const estopAtStart = estopEpochRef.current;
    setLastError(null);
    adjustPending(['manualRead'], 1);
    try {
      await repository.requestManualSensorRead(actor);
    } catch (err) {
      if (sessionEpochRef.current !== sessionAtStart) return;
      const msg = err instanceof Error ? err.message : 'Gagal membaca sensor manual.';
      if (estopEpochRef.current !== estopAtStart || isSupersededOrEstopCancellation(msg)) {
        return;
      }
      setLastError(msg);
    } finally {
      if (sessionEpochRef.current === sessionAtStart) {
        adjustPending(['manualRead'], -1);
      }
    }
  }, [adjustPending, repository, user?.uid]);

  const sendCommand = useCallback(
    async (patch: ActuatorCommandPatch) => {
      const actor = user?.uid ?? 'operator';
      const keys = Object.keys(patch);
      const sessionAtStart = sessionEpochRef.current;
      const estopAtStart = estopEpochRef.current;
      setLastError(null);
      adjustPending(keys, 1);
      try {
        await repository.sendActuatorCommand(patch, actor);
      } catch (err) {
        if (sessionEpochRef.current !== sessionAtStart) return;
        const msg = err instanceof Error ? err.message : 'Gagal mengirim perintah aktuator.';
        if (estopEpochRef.current !== estopAtStart || isSupersededOrEstopCancellation(msg)) {
          return;
        }
        setLastError(msg);
      } finally {
        if (sessionEpochRef.current === sessionAtStart) {
          adjustPending(keys, -1);
        }
      }
    },
    [adjustPending, repository, user?.uid],
  );

  const triggerEmergencyStop = useCallback(async () => {
    const actor = user?.uid ?? 'operator';
    const sessionAtStart = sessionEpochRef.current;
    estopEpochRef.current += 1;
    setLastError(null);
    adjustPending(['emergencyStop'], 1);
    try {
      await repository.triggerEmergencyStop(actor);
    } catch (err) {
      if (sessionEpochRef.current !== sessionAtStart) return;
      setLastError(err instanceof Error ? err.message : 'Gagal memicu Emergency Stop.');
    } finally {
      if (sessionEpochRef.current === sessionAtStart) {
        adjustPending(['emergencyStop'], -1);
      }
    }
  }, [adjustPending, repository, user?.uid]);

  const resetEmergencyStop = useCallback(async () => {
    const actor = user?.uid ?? 'operator';
    const sessionAtStart = sessionEpochRef.current;
    setLastError(null);
    adjustPending(['emergencyStop'], 1);
    try {
      await repository.resetEmergencyStop(actor);
    } catch (err) {
      if (sessionEpochRef.current !== sessionAtStart) return;
      setLastError(err instanceof Error ? err.message : 'Gagal melepas Emergency Stop.');
    } finally {
      if (sessionEpochRef.current === sessionAtStart) {
        adjustPending(['emergencyStop'], -1);
      }
    }
  }, [adjustPending, repository, user?.uid]);

  const value = useMemo<MonitoringContextValue>(
    () => ({
      device,
      latestSensor,
      actuators,
      commands,
      config,
      batches,
      users,
      telemetryLoading,
      batchesLoading,
      usersLoading,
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
      telemetryLoading,
      batchesLoading,
      usersLoading,
      pendingFields,
      lastError,
      clearError,
      requestManualRead,
      sendCommand,
      triggerEmergencyStop,
      resetEmergencyStop,
    ],
  );

  return (
    <MonitoringContext.Provider value={value}>
      <MonitoringClockContext.Provider value={nowMs}>{children}</MonitoringClockContext.Provider>
    </MonitoringContext.Provider>
  );
}

export function useMonitoring(): MonitoringContextValue {
  const ctx = useContext(MonitoringContext);
  if (!ctx) {
    throw new Error('useMonitoring harus digunakan di dalam MonitoringProvider.');
  }
  return ctx;
}

export function useNowMs(): number {
  return useContext(MonitoringClockContext);
}
