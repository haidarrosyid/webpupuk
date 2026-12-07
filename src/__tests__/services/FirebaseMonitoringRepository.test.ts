import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Auth } from 'firebase/auth';
import type { Database } from 'firebase/database';
import { FIREBASE_PATHS } from '../../config/firebasePaths';
import type { AppEnv } from '../../config/env';

const SERVER_TS_SENTINEL = { '.sv': 'timestamp' };

const dbMocks = vi.hoisted(() => ({
  ref: vi.fn((_db: unknown, path: string) => ({ path })),
  onValue: vi.fn(),
  update: vi.fn().mockResolvedValue(undefined),
  set: vi.fn().mockResolvedValue(undefined),
  get: vi.fn(),
  query: vi.fn((...args: unknown[]) => ({ _query: args })),
  orderByChild: vi.fn((child: string) => ({ _orderByChild: child })),
  startAt: vi.fn((val: number) => ({ _startAt: val })),
  endAt: vi.fn((val: number) => ({ _endAt: val })),
  limitToLast: vi.fn((limit: number) => ({ _limitToLast: limit })),
  serverTimestamp: vi.fn(() => SERVER_TS_SENTINEL),
}));

const authMocks = vi.hoisted(() => ({
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn().mockResolvedValue(undefined),
  onAuthStateChanged: vi.fn(() => vi.fn()),
}));

vi.mock('firebase/database', () => dbMocks);
vi.mock('firebase/auth', () => authMocks);

import { FirebaseMonitoringRepository } from '../../services/firebase/FirebaseMonitoringRepository';
import type { MonitoringRepository } from '../../services/repository/MonitoringRepository';
import {
  DATA_SOURCE_STORAGE_KEY,
  resolveInitialDataSourceMode,
} from '../../services/repository/createRepository';

const mockAuth = {} as Auth;
const mockDb = {} as Database;

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.get(k) ?? null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, v);
    },
  };
}

describe('FirebaseMonitoringRepository', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    dbMocks.onValue.mockImplementation(() => vi.fn());
    dbMocks.update.mockResolvedValue(undefined);
    dbMocks.set.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('writes atomic Emergency Stop payload using serverTimestamp to FIREBASE_PATHS.commands', async () => {
    const repo = new FirebaseMonitoringRepository(mockAuth, mockDb);
    await repo.triggerEmergencyStop('uid_op');

    expect(dbMocks.ref).toHaveBeenCalledWith(mockDb, FIREBASE_PATHS.commands);
    expect(dbMocks.update).toHaveBeenCalledWith(
      { path: FIREBASE_PATHS.commands },
      {
        emergencyStop: true,
        shredder: false,
        mixerManualRun: false,
        requestedBy: 'uid_op',
        requestedAt: SERVER_TS_SENTINEL,
      },
    );
    const asInterface: MonitoringRepository = repo;
    expect(asInterface.resetSimulationData).toBeUndefined();
    expect(asInterface.triggerSimulationScenario).toBeUndefined();
    repo.dispose();
  });

  it('rolls back shredder command after 10s without reported ack and cancels rollback on Emergency Stop race (Review Focus #2)', async () => {
    const repo = new FirebaseMonitoringRepository(mockAuth, mockDb, 10_000);

    const pending = repo.sendActuatorCommand({ shredder: true }, 'uid_op');
    const expectReject = expect(pending).rejects.toThrow(/10 detik|timeout/i);

    expect(dbMocks.update).toHaveBeenCalledWith(
      { path: FIREBASE_PATHS.commands },
      expect.objectContaining({
        shredder: true,
        requestedBy: 'uid_op',
        requestedAt: SERVER_TS_SENTINEL,
      }),
    );

    await vi.advanceTimersByTimeAsync(10_100);
    await expectReject;

    // Rollback update sets shredder back to false
    expect(dbMocks.update).toHaveBeenLastCalledWith(
      { path: FIREBASE_PATHS.commands },
      expect.objectContaining({
        shredder: false,
      }),
    );

    // Race check: start command, then trigger E-Stop at 3s, advance past 10s
    dbMocks.update.mockClear();
    const racePromise = repo.sendActuatorCommand({ shredder: true }, 'uid_op');
    const raceCatch = racePromise.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(3_000);
    await repo.triggerEmergencyStop('uid_op');
    const callsAfterEstop = dbMocks.update.mock.calls.length;

    await vi.advanceTimersByTimeAsync(8_000);
    expect(await raceCatch).toBeInstanceOf(Error);
    // No stale rollback update should fire after Emergency Stop cancelled the timer
    expect(dbMocks.update.mock.calls.length).toBe(callsAfterEstop);

    repo.dispose();
  });

  it('acknowledges returning Motor Pengaduk from MANUAL to AUTO without timing out (Critical #1)', async () => {
    dbMocks.onValue.mockImplementation((_refObj: unknown, cb: (snap: unknown) => void) => {
      cb({
        exists: () => true,
        val: () => ({
          shredder: false,
          waterPump: false,
          mixerMode: 'AUTO',
          mixerRunning: true,
          mixerTimerRemainingSec: 250,
          dosingPhUp: false,
          dosingPhDown: false,
          emergencyStop: false,
          updatedAt: Date.now(),
        }),
      });
      return vi.fn();
    });

    const repo = new FirebaseMonitoringRepository(mockAuth, mockDb, 10_000);
    const res = await repo.sendActuatorCommand(
      { mixerMode: 'AUTO', mixerManualRun: false },
      'uid_op',
    );
    expect(res.mixerMode).toBe('AUTO');

    // Advancing past 10s must NOT trigger phantom rollback after synchronous ack (Important #2)
    const callsAfterAck = dbMocks.update.mock.calls.length;
    await vi.advanceTimersByTimeAsync(11_000);
    expect(dbMocks.update.mock.calls.length).toBe(callsAfterAck);
    repo.dispose();
  });

  it('queries indexed /sensorLogs by timestamp range with limitToLast(2000) (ADR-0002)', async () => {
    dbMocks.get.mockResolvedValue({
      exists: () => true,
      val: () => ({
        log_b: {
          timestamp: 2000,
          source: 'manual',
          solid: { nitrogen: 140, phosphorus: 60, potassium: 170, temperature: 36, moisture: 52 },
          liquid: { ph: 6.8, tds: 920, distanceCm: 45 },
          power: { voltageV: 220, currentA: 1.1, powerW: 242, energyKwh: 10 },
          actuators: {
            shredder: false,
            waterPump: false,
            mixerRunning: false,
            dosingPhUp: false,
            dosingPhDown: false,
          },
        },
        log_a: {
          timestamp: 1000,
          source: 'periodic',
          solid: { nitrogen: 138, phosphorus: 59, potassium: 168, temperature: 35.8, moisture: 53 },
          liquid: { ph: 6.7, tds: 910, distanceCm: 46 },
          power: { voltageV: 220, currentA: 0.4, powerW: 88, energyKwh: 9.9 },
          actuators: {
            shredder: false,
            waterPump: false,
            mixerRunning: false,
            dosingPhUp: false,
            dosingPhDown: false,
          },
        },
      }),
    });

    const repo = new FirebaseMonitoringRepository(mockAuth, mockDb);
    const logs = await repo.getSensorLogs(500, 3000, 2000);

    expect(dbMocks.ref).toHaveBeenCalledWith(mockDb, FIREBASE_PATHS.sensorLogs);
    expect(dbMocks.orderByChild).toHaveBeenCalledWith('timestamp');
    expect(dbMocks.startAt).toHaveBeenCalledWith(500);
    expect(dbMocks.endAt).toHaveBeenCalledWith(3000);
    expect(dbMocks.limitToLast).toHaveBeenCalledWith(2000);
    expect(logs.map((l) => l.id)).toEqual(['log_a', 'log_b']);
    repo.dispose();
  });
});

describe('resolveInitialDataSourceMode', () => {
  const fullFirebaseEnv: AppEnv = {
    dataSource: 'firebase',
    firebase: {
      apiKey: 'k',
      authDomain: 'a.firebaseapp.com',
      databaseURL: 'https://a.firebasedatabase.app',
      projectId: 'a',
      storageBucket: 'a.appspot.com',
      messagingSenderId: '1',
      appId: '1:1:web:1',
    },
  };

  it('always returns firebase when VITE_DATA_SOURCE=firebase even if localStorage has mock', () => {
    const storage = createMemoryStorage();
    storage.setItem(DATA_SOURCE_STORAGE_KEY, 'mock');
    expect(resolveInitialDataSourceMode(fullFirebaseEnv, storage)).toBe('firebase');
  });

  it('falls back to mock when firebase credentials are incomplete', () => {
    const storage = createMemoryStorage();
    storage.setItem(DATA_SOURCE_STORAGE_KEY, 'firebase');
    const incompleteEnv: AppEnv = {
      dataSource: 'mock',
      firebase: {
        apiKey: '',
        authDomain: '',
        databaseURL: '',
        projectId: '',
        storageBucket: '',
        messagingSenderId: '',
        appId: '',
      },
    };
    expect(resolveInitialDataSourceMode(incompleteEnv, storage)).toBe('mock');
  });
});
