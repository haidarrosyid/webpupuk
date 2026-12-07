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

  it('does NOT let periodic timestamp bumps bypass a stale ackReadSensorNonce, but falls back when ackReadSensorNonce is absent', async () => {
    let latestCb: ((snap: unknown) => void) | null = null;
    dbMocks.onValue.mockImplementation((_refObj: unknown, cb: (snap: unknown) => void) => {
      latestCb = cb;
      return vi.fn();
    });

    const repo = new FirebaseMonitoringRepository(mockAuth, mockDb, 10_000);
    const readPromise = repo.requestManualSensorRead('uid_op');
    await Promise.resolve();

    const sentNonce = (dbMocks.update.mock.calls[0][1] as { readSensorNonce: number })
      .readSensorNonce;

    let resolved = false;
    readPromise.then(() => {
      resolved = true;
    });

    // Periodic read arrives with higher timestamp, but carries an OLDER ackReadSensorNonce
    latestCb!({
      exists: () => true,
      val: () => ({
        timestamp: sentNonce + 500,
        ackReadSensorNonce: sentNonce - 10_000,
        source: 'periodic',
        solid: { nitrogen: 140, phosphorus: 60, potassium: 170, temperature: 36, moisture: 52 },
        liquid: { ph: 6.8, tds: 920, distanceCm: 45 },
        power: { voltageV: 220, currentA: 1.1, powerW: 242, energyKwh: 10 },
      }),
    });
    await Promise.resolve();
    expect(resolved).toBe(false);

    // Now the actual manual read arrives with matching ackReadSensorNonce
    latestCb!({
      exists: () => true,
      val: () => ({
        timestamp: sentNonce + 900,
        ackReadSensorNonce: sentNonce,
        source: 'manual',
        solid: { nitrogen: 145, phosphorus: 62, potassium: 180, temperature: 36.5, moisture: 54 },
        liquid: { ph: 6.9, tds: 950, distanceCm: 44 },
        power: { voltageV: 221, currentA: 1.2, powerW: 265, energyKwh: 10.1 },
      }),
    });
    const manualSnap = await readPromise;
    expect(manualSnap.solid.temperature).toBe(36.5);

    // Fallback check: partner firmware omits ackReadSensorNonce completely
    const fallbackPromise = repo.requestManualSensorRead('uid_op');
    await Promise.resolve();
    latestCb!({
      exists: () => true,
      val: () => ({
        timestamp: sentNonce + 2000,
        source: 'manual',
        solid: { nitrogen: 150, phosphorus: 65, potassium: 185, temperature: 37.1, moisture: 55 },
        liquid: { ph: 7.0, tds: 960, distanceCm: 43 },
        power: { voltageV: 222, currentA: 1.2, powerW: 266, energyKwh: 10.2 },
      }),
    });
    const fallbackSnap = await fallbackPromise;
    expect(fallbackSnap.solid.temperature).toBe(37.1);
    repo.dispose();
  });

  it('normalizes RTDB-omitted null keys on cancelled/active batches and enforces batch input guards', async () => {
    dbMocks.onValue.mockImplementation((_refObj: unknown, cb: (snap: unknown) => void) => {
      cb({
        exists: () => true,
        val: () => ({
          batch_cancelled_01: {
            code: 'PDT-2026-099',
            type: 'solid',
            status: 'cancelled',
            startDate: 1_796_000_000_000,
            targetHarvestDate: 1_796_800_000_000,
            inputMaterialDesc: 'Sampah organik',
            inputAmount: 80,
            inputUnit: 'kg',
            createdBy: 'Admin',
            // actualHarvestDate, harvestYield, notes omitted by Firebase RTDB null-stripping
          },
        }),
      });
      return vi.fn();
    });

    const repo = new FirebaseMonitoringRepository(mockAuth, mockDb);
    let received: Array<{ actualHarvestDate: number | null; harvestYield: number | null; notes: unknown[] }> = [];
    repo.subscribeBatches((list) => {
      received = list;
    });

    expect(received).toHaveLength(1);
    expect(received[0].actualHarvestDate).toBeNull();
    expect(received[0].harvestYield).toBeNull();
    expect(received[0].notes).toEqual([]);

    // Shared batch guard parity with Mock
    await expect(
      repo.createBatch({
        code: 'PDT-ERR',
        type: 'solid',
        startDate: 1000,
        targetHarvestDate: 2000,
        inputMaterialDesc: 'Test',
        inputAmount: 0,
        inputUnit: 'kg',
        createdBy: 'Admin',
      }),
    ).rejects.toThrow(/lebih dari 0/i);

    dbMocks.get.mockResolvedValueOnce({
      exists: () => true,
      val: () => ({ id: 'b1', startDate: 1000, createdBy: 'Admin', notes: [] }),
    });
    await expect(
      repo.harvestBatch('b1', { actualHarvestDate: 2000, harvestYield: -5 }),
    ).rejects.toThrow(/tidak valid/i);

    repo.dispose();
  });

  it('signs out Firebase Auth session when /users/{uid} is missing or active !== true (matches RTDB rules)', async () => {
    const repo = new FirebaseMonitoringRepository(mockAuth, mockDb);

    // Case 1: missing /users/{uid}
    authMocks.signInWithEmailAndPassword.mockResolvedValueOnce({
      user: { uid: 'uid_missing', email: 'ghost@tpst.id' },
    });
    dbMocks.get.mockResolvedValueOnce({ exists: () => false });
    await expect(repo.login('ghost@tpst.id', 'pw')).rejects.toThrow(/belum terdaftar/i);
    expect(authMocks.signOut).toHaveBeenCalled();

    // Case 2: /users/{uid} exists but active is undefined (not === true)
    authMocks.signOut.mockClear();
    authMocks.signInWithEmailAndPassword.mockResolvedValueOnce({
      user: { uid: 'uid_pending', email: 'pending@tpst.id' },
    });
    dbMocks.get.mockResolvedValueOnce({
      exists: () => true,
      val: () => ({ name: 'Pending User', email: 'pending@tpst.id', role: 'operator' }),
    });
    await expect(repo.login('pending@tpst.id', 'pw')).rejects.toThrow(/nonaktif/i);
    expect(authMocks.signOut).toHaveBeenCalled();

    // subscribeUsers strictly treats active === true
    dbMocks.onValue.mockImplementationOnce((_refObj: unknown, cb: (snap: unknown) => void) => {
      cb({
        exists: () => true,
        val: () => ({
          uid_a: { name: 'A', email: 'a@tpst.id', role: 'operator', active: true },
          uid_b: { name: 'B', email: 'b@tpst.id', role: 'operator' },
        }),
      });
      return vi.fn();
    });
    let list: Array<{ uid: string; active: boolean }> = [];
    repo.subscribeUsers((u) => {
      list = u;
    });
    expect(list.find((u) => u.uid === 'uid_a')?.active).toBe(true);
    expect(list.find((u) => u.uid === 'uid_b')?.active).toBe(false);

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
