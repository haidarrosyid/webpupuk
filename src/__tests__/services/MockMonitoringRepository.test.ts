import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MOCK_STORAGE_KEY,
  MockMonitoringRepository,
} from '../../services/mock/MockMonitoringRepository';
import type { ActuatorCommands, Batch } from '../../types/monitoring';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('MockMonitoringRepository', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-07T09:40:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('authenticates valid demo accounts and rejects wrong password or inactive accounts', async () => {
    const repo = new MockMonitoringRepository({
      storage: createMemoryStorage(),
      commandAckDelayMs: 50,
    });

    const admin = await repo.login('admin@tpst.id', 'admin123');
    expect(admin.role).toBe('admin');

    await repo.logout();
    const op = await repo.login('operator@tpst.id', 'operator123');
    expect(op.role).toBe('operator');

    await expect(repo.login('operator@tpst.id', 'salah')).rejects.toThrow(/sandi/i);

    await repo.toggleUserActive(op.uid, false);
    await expect(repo.login('operator@tpst.id', 'operator123')).rejects.toThrow(/nonaktif/i);

    repo.dispose();
  });

  it('handles manual sensor read with matching ackReadSensorNonce and appends a SensorLog', async () => {
    const repo = new MockMonitoringRepository({
      storage: createMemoryStorage(),
      commandAckDelayMs: 50,
    });

    const beforeLogs = await repo.getSensorLogs(0, Date.now() + 60_000);
    const readPromise = repo.requestManualSensorRead('uid_operator_01');
    await vi.advanceTimersByTimeAsync(100);
    const snapshot = await readPromise;

    let latestCmds: ActuatorCommands | null = null;
    const unsub = repo.subscribeCommands((c) => {
      latestCmds = c;
    });
    unsub();

    expect(snapshot.source).toBe('manual');
    expect(snapshot.ackReadSensorNonce).toBe(latestCmds!.readSensorNonce);

    const afterLogs = await repo.getSensorLogs(0, Date.now() + 60_000);
    expect(afterLogs.length).toBe(beforeLogs.length + 1);

    repo.dispose();
  });

  it('enforces max 1 active batch per type (parallel solid + liquid) and immutable inputAmount on notes', async () => {
    const repo = new MockMonitoringRepository({
      storage: createMemoryStorage(),
      commandAckDelayMs: 20,
    });

    let batches: Batch[] = [];
    repo.subscribeBatches((list) => {
      batches = list;
    });

    const activeSolid = batches.find((b) => b.type === 'solid' && b.status === 'active')!;
    const activeLiquid = batches.find((b) => b.type === 'liquid' && b.status === 'active')!;
    expect(activeSolid).toBeDefined();
    expect(activeLiquid).toBeDefined();

    await expect(
      repo.createBatch({
        code: 'PDT-2026-999',
        type: 'solid',
        startDate: Date.now(),
        targetHarvestDate: Date.now() + 14 * 86_400_000,
        inputMaterialDesc: 'Sampah baru',
        inputAmount: 50,
        inputUnit: 'kg',
        createdBy: 'Operator TPST 1',
      }),
    ).rejects.toThrow(/masih aktif/i);

    const originalInput = activeSolid.inputAmount;
    const updated = await repo.addBatchNote(activeSolid.id, 'Operator TPST 1', 'Suhu normal 36C');
    expect(updated.inputAmount).toBe(originalInput);
    expect(updated.notes[updated.notes.length - 1].text).toBe('Suhu normal 36C');

    repo.dispose();
  });

  it('rolls back shredder after 10s timeout and cancels old rollback timer on Emergency Stop race (Review Focus #2)', async () => {
    const repo = new MockMonitoringRepository({
      storage: createMemoryStorage(),
      commandAckDelayMs: 50,
      commandTimeoutMs: 10_000,
    });

    let latestCommands: ActuatorCommands | null = null;
    repo.subscribeCommands((c) => {
      latestCommands = c;
    });

    await repo.triggerSimulationScenario('command_timeout');

    const timeoutPromise = repo.sendActuatorCommand({ shredder: true }, 'uid_operator_01');
    const rejectionExpectation = expect(timeoutPromise).rejects.toThrow(/10 detik|timeout/i);
    await vi.advanceTimersByTimeAsync(10_100);
    await rejectionExpectation;
    expect(latestCommands!.shredder).toBe(false);

    // Race test: start command, then press Emergency Stop at t=3s, advance past 10s
    const racePromise = repo.sendActuatorCommand({ shredder: true }, 'uid_operator_01');
    const raceCatch = racePromise.catch((err: unknown) => err);
    await vi.advanceTimersByTimeAsync(3_000);
    await repo.triggerEmergencyStop('uid_operator_01');
    await vi.advanceTimersByTimeAsync(8_000);

    const raceError = await raceCatch;
    expect(raceError).toBeInstanceOf(Error);
    expect(latestCommands!.emergencyStop).toBe(true);
    expect(latestCommands!.shredder).toBe(false);

    // Timeout with active 5s periodic heartbeat tick must NOT leak unacknowledged shredder=true into actuators (Critical #4)
    const repoTick = new MockMonitoringRepository({
      storage: createMemoryStorage(),
      commandAckDelayMs: 50,
      commandTimeoutMs: 10_000,
      heartbeatIntervalMs: 5_000,
    });
    let reportedShredder = false;
    repoTick.subscribeActuators((a) => {
      reportedShredder = a.shredder;
    });
    await repoTick.triggerSimulationScenario('command_timeout');
    const tickCmd = repoTick.sendActuatorCommand({ shredder: true }, 'uid_operator_01');
    const tickExpect = expect(tickCmd).rejects.toThrow(/10 detik|timeout/i);
    await vi.advanceTimersByTimeAsync(5_100);
    expect(reportedShredder).toBe(false);
    await vi.advanceTimersByTimeAsync(5_100);
    await tickExpect;
    expect(reportedShredder).toBe(false);
    repoTick.dispose();

    repo.dispose();
  });

  it('recovers automatically from corrupted, partial, or incomplete localStorage without crashing (Review Focus #3)', async () => {
    const badJsonStorage = createMemoryStorage();
    badJsonStorage.setItem(MOCK_STORAGE_KEY, '{broken-json');

    const repo1 = new MockMonitoringRepository({ storage: badJsonStorage });
    const logs1 = await repo1.getSensorLogs(0, Date.now() + 60_000);
    expect(logs1.length).toBeGreaterThan(10);
    repo1.dispose();

    const partialNestedStorage = createMemoryStorage();
    partialNestedStorage.setItem(
      MOCK_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        device: { ready: true },
        latestSensor: { solid: {}, liquid: {}, power: {} },
        actuators: { emergencyStop: false },
        commands: { emergencyStop: false },
        config: { moistureThreshold: 50 },
        batches: [{ id: 'broken' }],
        sensorLogs: [],
        users: [{ uid: 'x' }],
      }),
    );

    const repo2 = new MockMonitoringRepository({ storage: partialNestedStorage });
    let batches: Batch[] = [];
    repo2.subscribeBatches((b) => {
      batches = b;
    });
    expect(Array.isArray(batches)).toBe(true);
    expect(batches.some((b) => b.code === 'PDT-2026-001' && Array.isArray(b.notes))).toBe(true);

    await repo2.resetSimulationData();
    expect(batches.some((b) => b.code === 'PDT-2026-001')).toBe(true);
    repo2.dispose();
  });
});
