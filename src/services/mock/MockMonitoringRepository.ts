import { filterLogsByRange } from '../../domain/csvExport';
import type {
  ActuatorCommandPatch,
  ActuatorCommands,
  ActuatorReportedState,
  Batch,
  CreateBatchInput,
  DataSourceMode,
  DeviceStatus,
  HarvestBatchInput,
  SensorLog,
  SensorSnapshot,
  SimulationScenario,
  SystemConfig,
  UserProfile,
} from '../../types/monitoring';
import type {
  MonitoringRepository,
  Unsubscribe,
  UpsertUserInput,
} from '../repository/MonitoringRepository';
import { applyScenario, evaluateStep, type SimulatorState } from './flowchartSimulator';
import {
  createSeedState,
  formatRtcWib,
  type MockPersistedState,
  type StoredMockUser,
} from './seedData';

export const MOCK_STORAGE_KEY = 'tpst_webta_mock_state_v1';

export interface MockRepositoryOptions {
  storage?: Storage | null;
  commandAckDelayMs?: number;
  commandTimeoutMs?: number;
  heartbeatIntervalMs?: number;
}

interface PendingCommandHandle {
  timeoutId: ReturnType<typeof setTimeout>;
  ackId?: ReturnType<typeof setTimeout>;
  reject: (err: Error) => void;
}

function toPublicUser(user: StoredMockUser): UserProfile {
  return {
    uid: user.uid,
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.active,
  };
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isValidPersistedState(raw: unknown): raw is MockPersistedState {
  if (!raw || typeof raw !== 'object') return false;
  const c = raw as Partial<MockPersistedState>;
  if (typeof c.version !== 'number') return false;
  if (
    !c.device ||
    typeof c.device.ready !== 'boolean' ||
    !isFiniteNum(c.device.lastHeartbeat) ||
    typeof c.device.rtcTime !== 'string'
  ) {
    return false;
  }
  if (
    !c.latestSensor ||
    !isFiniteNum(c.latestSensor.timestamp) ||
    !c.latestSensor.solid ||
    !isFiniteNum(c.latestSensor.solid.nitrogen) ||
    !isFiniteNum(c.latestSensor.solid.phosphorus) ||
    !isFiniteNum(c.latestSensor.solid.potassium) ||
    !isFiniteNum(c.latestSensor.solid.temperature) ||
    !isFiniteNum(c.latestSensor.solid.moisture) ||
    !c.latestSensor.liquid ||
    !isFiniteNum(c.latestSensor.liquid.ph) ||
    !isFiniteNum(c.latestSensor.liquid.tds) ||
    !isFiniteNum(c.latestSensor.liquid.distanceCm) ||
    !c.latestSensor.power ||
    !isFiniteNum(c.latestSensor.power.voltageV) ||
    !isFiniteNum(c.latestSensor.power.currentA) ||
    !isFiniteNum(c.latestSensor.power.powerW) ||
    !isFiniteNum(c.latestSensor.power.energyKwh)
  ) {
    return false;
  }
  if (
    !c.actuators ||
    typeof c.actuators.emergencyStop !== 'boolean' ||
    typeof c.actuators.shredder !== 'boolean' ||
    typeof c.actuators.mixerRunning !== 'boolean' ||
    !isFiniteNum(c.actuators.mixerTimerRemainingSec)
  ) {
    return false;
  }
  if (!c.commands || typeof c.commands.emergencyStop !== 'boolean') {
    return false;
  }
  if (
    !c.config ||
    !isFiniteNum(c.config.moistureThreshold) ||
    !isFiniteNum(c.config.phMin) ||
    !isFiniteNum(c.config.phMax) ||
    !isFiniteNum(c.config.tankEmptyDistanceCm) ||
    !isFiniteNum(c.config.tankFullDistanceCm) ||
    !isFiniteNum(c.config.tankCapacityLiters) ||
    !isFiniteNum(c.config.staleTimeoutSec)
  ) {
    return false;
  }
  if (!Array.isArray(c.batches) || !Array.isArray(c.sensorLogs) || !Array.isArray(c.users)) {
    return false;
  }
  if (c.users.length === 0) return false;

  const batchesValid = c.batches.every(
    (b) =>
      Boolean(b) &&
      typeof b.id === 'string' &&
      typeof b.code === 'string' &&
      (b.type === 'solid' || b.type === 'liquid') &&
      (b.status === 'active' || b.status === 'harvested' || b.status === 'cancelled') &&
      isFiniteNum(b.startDate) &&
      isFiniteNum(b.targetHarvestDate) &&
      isFiniteNum(b.inputAmount) &&
      Array.isArray(b.notes),
  );
  if (!batchesValid) return false;

  const usersValid = c.users.every(
    (u) =>
      Boolean(u) &&
      typeof u.uid === 'string' &&
      typeof u.name === 'string' &&
      typeof u.email === 'string' &&
      (u.role === 'admin' || u.role === 'operator') &&
      typeof u.active === 'boolean' &&
      typeof u.password === 'string',
  );
  return usersValid;
}

function resolveCommandDomainKeys(patch: ActuatorCommandPatch): string[] {
  const keys: string[] = [];
  if (patch.shredder !== undefined) keys.push('shredder');
  if (patch.mixerMode !== undefined || patch.mixerManualRun !== undefined) keys.push('mixer');
  return keys.length > 0 ? keys : ['actuator'];
}

export class MockMonitoringRepository implements MonitoringRepository {
  private storage: Storage | null;
  private commandAckDelayMs: number;
  private commandTimeoutMs: number;
  private heartbeatIntervalMs: number;
  private state: MockPersistedState;
  private disposed = false;

  private authListeners = new Set<(user: UserProfile | null) => void>();
  private deviceListeners = new Set<(status: DeviceStatus) => void>();
  private sensorListeners = new Set<(snapshot: SensorSnapshot) => void>();
  private actuatorListeners = new Set<(state: ActuatorReportedState) => void>();
  private commandListeners = new Set<(commands: ActuatorCommands) => void>();
  private configListeners = new Set<(config: SystemConfig) => void>();
  private batchListeners = new Set<(batches: Batch[]) => void>();
  private userListeners = new Set<(users: UserProfile[]) => void>();

  private pendingCommands = new Map<string, PendingCommandHandle>();
  private tickIntervalId: ReturnType<typeof setInterval> | null = null;

  constructor(options: MockRepositoryOptions = {}) {
    if (options.storage !== undefined) {
      this.storage = options.storage;
    } else if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      this.storage = window.localStorage;
    } else {
      this.storage = null;
    }

    this.commandAckDelayMs = options.commandAckDelayMs ?? 350;
    this.commandTimeoutMs = options.commandTimeoutMs ?? 10_000;
    this.heartbeatIntervalMs = options.heartbeatIntervalMs ?? 5_000;
    this.state = this.loadState();

    this.ensureTickRunning();
  }

  private ensureTickRunning(): void {
    this.disposed = false;
    if (this.heartbeatIntervalMs > 0 && this.tickIntervalId === null) {
      this.tickIntervalId = setInterval(
        () => this.handlePeriodicTick(this.heartbeatIntervalMs / 1000),
        this.heartbeatIntervalMs,
      );
    }
  }

  getMode(): DataSourceMode {
    return 'mock';
  }

  private loadState(): MockPersistedState {
    if (!this.storage) {
      return createSeedState();
    }
    try {
      const raw = this.storage.getItem(MOCK_STORAGE_KEY);
      if (!raw) {
        const fresh = createSeedState();
        this.saveState(fresh);
        return fresh;
      }
      const parsed: unknown = JSON.parse(raw);
      if (!isValidPersistedState(parsed)) {
        const fresh = createSeedState();
        this.saveState(fresh);
        return fresh;
      }
      return parsed;
    } catch {
      const fresh = createSeedState();
      this.saveState(fresh);
      return fresh;
    }
  }

  private saveState(target: MockPersistedState = this.state): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(MOCK_STORAGE_KEY, JSON.stringify(target));
    } catch {
      // Ignore storage quota errors in restricted browsers.
    }
  }

  private getCurrentUser(): UserProfile | null {
    if (!this.state.currentUserUid) return null;
    const found = this.state.users.find((u) => u.uid === this.state.currentUserUid);
    if (!found || !found.active) return null;
    return toPublicUser(found);
  }

  private emitAuth(): void {
    const user = this.getCurrentUser();
    this.authListeners.forEach((cb) => cb(user));
  }

  private emitTelemetry(): void {
    this.deviceListeners.forEach((cb) => cb({ ...this.state.device }));
    this.sensorListeners.forEach((cb) =>
      cb({
        ...this.state.latestSensor,
        solid: { ...this.state.latestSensor.solid },
        liquid: { ...this.state.latestSensor.liquid },
        power: { ...this.state.latestSensor.power },
      }),
    );
    this.actuatorListeners.forEach((cb) => cb({ ...this.state.actuators }));
    this.commandListeners.forEach((cb) => cb({ ...this.state.commands }));
  }

  private emitConfig(): void {
    this.configListeners.forEach((cb) => cb({ ...this.state.config }));
  }

  private emitBatches(): void {
    this.batchListeners.forEach((cb) =>
      cb(this.state.batches.map((b) => ({ ...b, notes: [...b.notes] }))),
    );
  }

  private emitUsers(): void {
    this.userListeners.forEach((cb) => cb(this.state.users.map(toPublicUser)));
  }

  private emitAll(): void {
    this.emitTelemetry();
    this.emitConfig();
    this.emitBatches();
    this.emitUsers();
  }

  private toSimState(): SimulatorState {
    return {
      device: this.state.device,
      latestSensor: this.state.latestSensor,
      actuators: this.state.actuators,
      commands: this.state.commands,
      prevPhZone: this.state.prevPhZone,
      simulateCommandTimeout: this.state.simulateCommandTimeout,
    };
  }

  private applySimState(sim: SimulatorState): void {
    this.state.device = sim.device;
    this.state.latestSensor = sim.latestSensor;
    this.state.actuators = sim.actuators;
    this.state.commands = sim.commands;
    this.state.prevPhZone = sim.prevPhZone;
    this.state.simulateCommandTimeout = sim.simulateCommandTimeout;
  }

  private appendCurrentLog(source: SensorLog['source'], timestampMs: number): void {
    const log: SensorLog = {
      id: `log_${timestampMs}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: timestampMs,
      source,
      solid: { ...this.state.latestSensor.solid },
      liquid: { ...this.state.latestSensor.liquid },
      power: { ...this.state.latestSensor.power },
      actuators: {
        shredder: this.state.actuators.shredder,
        waterPump: this.state.actuators.waterPump,
        mixerRunning: this.state.actuators.mixerRunning,
        dosingPhUp: this.state.actuators.dosingPhUp,
        dosingPhDown: this.state.actuators.dosingPhDown,
      },
    };
    this.state.sensorLogs.push(log);
    if (this.state.sensorLogs.length > 2500) {
      this.state.sensorLogs = this.state.sensorLogs.slice(this.state.sensorLogs.length - 2500);
    }
  }

  private handlePeriodicTick(elapsedSec: number): void {
    if (this.disposed) return;
    if (!this.state.device.ready) return;

    const now = Date.now();
    this.state.device.lastHeartbeat = now;
    this.state.device.rtcTime = formatRtcWib(now);

    const hasPendingActuator =
      this.pendingCommands.has('shredder') ||
      this.pendingCommands.has('mixer') ||
      this.pendingCommands.has('actuator');
    const applyManualCommands = !this.state.simulateCommandTimeout && !hasPendingActuator;

    const next = evaluateStep(this.toSimState(), this.state.config, now, elapsedSec, {
      applyManualCommands,
    });
    this.applySimState(next);
    this.saveState();
    this.emitTelemetry();
  }

  private cancelPendingCommand(key: string, reason: string): void {
    const handle = this.pendingCommands.get(key);
    if (!handle) return;
    clearTimeout(handle.timeoutId);
    if (handle.ackId !== undefined) {
      clearTimeout(handle.ackId);
    }
    this.pendingCommands.delete(key);
    handle.reject(new Error(reason));
  }

  private cancelAllPendingCommands(reason: string): void {
    const keys = Array.from(this.pendingCommands.keys());
    for (const key of keys) {
      this.cancelPendingCommand(key, reason);
    }
  }

  async login(email: string, password: string): Promise<UserProfile> {
    const normalized = email.trim().toLowerCase();
    const user = this.state.users.find((u) => u.email.toLowerCase() === normalized);
    if (!user || user.password !== password) {
      throw new Error('Email atau kata sandi salah.');
    }
    if (!user.active) {
      throw new Error('Akun ini berstatus nonaktif. Hubungi Admin TPST.');
    }
    this.state.currentUserUid = user.uid;
    this.saveState();
    this.emitAuth();
    return toPublicUser(user);
  }

  async logout(): Promise<void> {
    this.state.currentUserUid = null;
    this.saveState();
    this.emitAuth();
  }

  subscribeAuth(callback: (user: UserProfile | null) => void): Unsubscribe {
    this.ensureTickRunning();
    this.authListeners.add(callback);
    callback(this.getCurrentUser());
    return () => {
      this.authListeners.delete(callback);
    };
  }

  subscribeDeviceStatus(callback: (status: DeviceStatus) => void): Unsubscribe {
    this.ensureTickRunning();
    this.deviceListeners.add(callback);
    callback({ ...this.state.device });
    return () => {
      this.deviceListeners.delete(callback);
    };
  }

  subscribeLatestSensor(callback: (snapshot: SensorSnapshot) => void): Unsubscribe {
    this.sensorListeners.add(callback);
    callback({
      ...this.state.latestSensor,
      solid: { ...this.state.latestSensor.solid },
      liquid: { ...this.state.latestSensor.liquid },
      power: { ...this.state.latestSensor.power },
    });
    return () => {
      this.sensorListeners.delete(callback);
    };
  }

  subscribeActuators(callback: (state: ActuatorReportedState) => void): Unsubscribe {
    this.actuatorListeners.add(callback);
    callback({ ...this.state.actuators });
    return () => {
      this.actuatorListeners.delete(callback);
    };
  }

  subscribeCommands(callback: (commands: ActuatorCommands) => void): Unsubscribe {
    this.commandListeners.add(callback);
    callback({ ...this.state.commands });
    return () => {
      this.commandListeners.delete(callback);
    };
  }

  subscribeConfig(callback: (config: SystemConfig) => void): Unsubscribe {
    this.configListeners.add(callback);
    callback({ ...this.state.config });
    return () => {
      this.configListeners.delete(callback);
    };
  }

  subscribeBatches(callback: (batches: Batch[]) => void): Unsubscribe {
    this.batchListeners.add(callback);
    callback(this.state.batches.map((b) => ({ ...b, notes: [...b.notes] })));
    return () => {
      this.batchListeners.delete(callback);
    };
  }

  subscribeUsers(callback: (users: UserProfile[]) => void): Unsubscribe {
    this.userListeners.add(callback);
    callback(this.state.users.map(toPublicUser));
    return () => {
      this.userListeners.delete(callback);
    };
  }

  async requestManualSensorRead(requestedBy: string): Promise<SensorSnapshot> {
    if (!this.state.device.ready) {
      throw new Error('Perangkat Offline: tidak dapat membaca sensor manual saat ini.');
    }

    const nonce = Date.now();
    this.state.commands = {
      ...this.state.commands,
      readSensorNonce: nonce,
      requestedBy,
      requestedAt: nonce,
    };
    this.saveState();
    this.emitTelemetry();

    return new Promise<SensorSnapshot>((resolve, reject) => {
      const timerKey = 'readSensorNonce';
      this.cancelPendingCommand(
        timerKey,
        'Permintaan Baca Sensor Manual sebelumnya digantikan oleh permintaan baru.',
      );

      const timeoutId = setTimeout(() => {
        this.pendingCommands.delete(timerKey);
        reject(new Error('Pembacaan sensor manual timeout setelah 10 detik.'));
      }, this.commandTimeoutMs);

      const handle: PendingCommandHandle = { timeoutId, reject };
      if (!this.state.simulateCommandTimeout) {
        handle.ackId = setTimeout(() => {
          clearTimeout(timeoutId);
          this.pendingCommands.delete(timerKey);
          const now = Date.now();
          this.state.device.lastHeartbeat = now;
          this.state.device.rtcTime = formatRtcWib(now);
          this.state.latestSensor = {
            ...this.state.latestSensor,
            timestamp: now,
            ackReadSensorNonce: nonce,
            source: 'manual',
            solid: {
              ...this.state.latestSensor.solid,
              temperature: Number(
                (this.state.latestSensor.solid.temperature + 0.1).toFixed(1),
              ),
            },
          };
          const sim = evaluateStep(this.toSimState(), this.state.config, now, 0);
          this.applySimState(sim);
          this.appendCurrentLog('manual', now);
          this.saveState();
          this.emitTelemetry();
          resolve({ ...this.state.latestSensor });
        }, this.commandAckDelayMs);
      }

      this.pendingCommands.set(timerKey, handle);
    });
  }

  async sendActuatorCommand(
    patch: ActuatorCommandPatch,
    requestedBy: string,
  ): Promise<ActuatorReportedState> {
    if (this.state.actuators.emergencyStop) {
      throw new Error('Emergency Stop aktif: reset Emergency Stop sebelum mengontrol aktuator.');
    }
    if (!this.state.device.ready) {
      throw new Error('Perangkat Offline: perintah aktuator ditolak.');
    }

    const previousSnapshot = {
      shredder: this.state.actuators.shredder,
      mixerMode: this.state.actuators.mixerMode,
      mixerManualRun:
        this.state.actuators.mixerMode === 'MANUAL' ? this.state.actuators.mixerRunning : false,
    };

    const now = Date.now();
    this.state.commands = {
      ...this.state.commands,
      ...patch,
      requestedBy,
      requestedAt: now,
    };
    this.saveState();
    this.emitTelemetry();

    const domainKeys = resolveCommandDomainKeys(patch);

    return new Promise<ActuatorReportedState>((resolve, reject) => {
      for (const k of domainKeys) {
        this.cancelPendingCommand(k, 'Perintah sebelumnya digantikan oleh perintah terbaru.');
      }

      const timeoutId = setTimeout(() => {
        for (const k of domainKeys) {
          this.pendingCommands.delete(k);
        }
        if (!this.state.commands.emergencyStop) {
          this.state.commands = {
            ...this.state.commands,
            ...(patch.shredder !== undefined ? { shredder: previousSnapshot.shredder } : {}),
            ...(patch.mixerMode !== undefined ? { mixerMode: previousSnapshot.mixerMode } : {}),
            ...(patch.mixerManualRun !== undefined
              ? { mixerManualRun: previousSnapshot.mixerManualRun }
              : {}),
            requestedAt: Date.now(),
          };
          this.saveState();
          this.emitTelemetry();
        }
        reject(
          new Error(
            'Perangkat tidak merespons dalam 10 detik. Perintah dibatalkan (rollback) demi keamanan.',
          ),
        );
      }, this.commandTimeoutMs);

      const handle: PendingCommandHandle = { timeoutId, reject };
      if (!this.state.simulateCommandTimeout) {
        handle.ackId = setTimeout(() => {
          clearTimeout(timeoutId);
          for (const k of domainKeys) {
            this.pendingCommands.delete(k);
          }
          const ackNow = Date.now();
          this.state.device.lastHeartbeat = ackNow;
          this.state.device.rtcTime = formatRtcWib(ackNow);
          const sim = evaluateStep(this.toSimState(), this.state.config, ackNow, 0);
          this.applySimState(sim);
          this.appendCurrentLog('auto', ackNow);
          this.saveState();
          this.emitTelemetry();
          resolve({ ...this.state.actuators });
        }, this.commandAckDelayMs);
      }

      for (const k of domainKeys) {
        this.pendingCommands.set(k, handle);
      }
    });
  }

  async triggerEmergencyStop(requestedBy: string): Promise<void> {
    this.cancelAllPendingCommands('Perintah dibatalkan karena Emergency Stop ditekan.');
    const now = Date.now();
    this.state.commands = {
      ...this.state.commands,
      emergencyStop: true,
      shredder: false,
      mixerManualRun: false,
      requestedBy,
      requestedAt: now,
    };
    const sim = evaluateStep(this.toSimState(), this.state.config, now, 0);
    this.applySimState(sim);
    this.appendCurrentLog('auto', now);
    this.saveState();
    this.emitTelemetry();
  }

  async resetEmergencyStop(requestedBy: string): Promise<void> {
    const now = Date.now();
    this.state.commands = {
      ...this.state.commands,
      emergencyStop: false,
      shredder: false,
      mixerManualRun: false,
      requestedBy,
      requestedAt: now,
    };
    const sim = evaluateStep(this.toSimState(), this.state.config, now, 0);
    this.applySimState(sim);
    this.saveState();
    this.emitTelemetry();
  }

  async updateConfig(config: SystemConfig): Promise<void> {
    if (!isFiniteNum(config.moistureThreshold) || config.moistureThreshold < 0 || config.moistureThreshold > 100) {
      throw new Error('Ambang Batas kelembapan harus berada antara 0% hingga 100%.');
    }
    if (!isFiniteNum(config.phMin) || !isFiniteNum(config.phMax) || config.phMin < 0 || config.phMax > 14 || config.phMin >= config.phMax) {
      throw new Error('Rentang pH harus berada antara 0 hingga 14 dengan pH Minimum < pH Maksimum.');
    }
    if (!isFiniteNum(config.tankFullDistanceCm) || config.tankFullDistanceCm < 0) {
      throw new Error('Jarak tangki penuh (blind zone) tidak boleh negatif.');
    }
    if (!isFiniteNum(config.tankEmptyDistanceCm) || config.tankEmptyDistanceCm <= config.tankFullDistanceCm) {
      throw new Error('Jarak tangki kosong harus lebih besar dari jarak tangki penuh (blind zone).');
    }
    if (!isFiniteNum(config.tankCapacityLiters) || config.tankCapacityLiters <= 0) {
      throw new Error('Kapasitas tangki harus lebih dari 0 liter.');
    }
    if (!isFiniteNum(config.staleTimeoutSec) || config.staleTimeoutSec < 10) {
      throw new Error('Batas timeout offline/usang minimal 10 detik.');
    }

    this.state.config = { ...config };
    const sim = evaluateStep(this.toSimState(), this.state.config, Date.now(), 0);
    this.applySimState(sim);
    this.saveState();
    this.emitConfig();
    this.emitTelemetry();
  }

  async createBatch(input: CreateBatchInput): Promise<Batch> {
    const existingActive = this.state.batches.find(
      (b) => b.type === input.type && b.status === 'active',
    );
    if (existingActive) {
      const label = input.type === 'solid' ? 'Pupuk Padat' : 'Pupuk Cair';
      throw new Error(
        `Batch Produksi ${label} (${existingActive.code}) masih aktif. Selesaikan atau batalkan batch aktif terlebih dahulu.`,
      );
    }
    if (input.inputAmount <= 0) {
      throw new Error('Jumlah bahan masuk harus lebih dari 0.');
    }
    if (input.targetHarvestDate <= input.startDate) {
      throw new Error('Target tanggal panen harus lebih besar dari tanggal mulai.');
    }

    const batch: Batch = {
      id: `batch_${input.type}_${Date.now()}`,
      code: input.code.trim(),
      type: input.type,
      status: 'active',
      startDate: input.startDate,
      targetHarvestDate: input.targetHarvestDate,
      actualHarvestDate: null,
      inputMaterialDesc: input.inputMaterialDesc.trim(),
      inputAmount: input.inputAmount,
      inputUnit: input.inputUnit,
      harvestYield: null,
      harvestUnit: input.inputUnit,
      createdBy: input.createdBy,
      notes: [],
    };
    this.state.batches = [batch, ...this.state.batches];
    this.saveState();
    this.emitBatches();
    return { ...batch, notes: [] };
  }

  async addBatchNote(batchId: string, author: string, text: string): Promise<Batch> {
    const trimmed = text.trim();
    if (!trimmed) {
      throw new Error('Catatan Batch tidak boleh kosong.');
    }
    const idx = this.state.batches.findIndex((b) => b.id === batchId);
    if (idx === -1) {
      throw new Error('Batch Produksi tidak ditemukan.');
    }
    const target = this.state.batches[idx];
    const updated: Batch = {
      ...target,
      notes: [
        ...target.notes,
        {
          id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: Date.now(),
          author,
          text: trimmed,
        },
      ],
    };
    this.state.batches[idx] = updated;
    this.saveState();
    this.emitBatches();
    return { ...updated, notes: [...updated.notes] };
  }

  async harvestBatch(batchId: string, input: HarvestBatchInput): Promise<Batch> {
    if (input.harvestYield < 0 || !Number.isFinite(input.harvestYield)) {
      throw new Error('Jumlah hasil panen tidak valid.');
    }
    const idx = this.state.batches.findIndex((b) => b.id === batchId);
    if (idx === -1) {
      throw new Error('Batch Produksi tidak ditemukan.');
    }
    const target = this.state.batches[idx];
    if (input.actualHarvestDate < target.startDate) {
      throw new Error('Tanggal panen aktual tidak boleh lebih awal dari tanggal mulai batch.');
    }
    const notes = [...target.notes];
    if (input.harvestNote && input.harvestNote.trim()) {
      notes.push({
        id: `note_harvest_${Date.now()}`,
        timestamp: input.actualHarvestDate,
        author: input.author ?? target.createdBy,
        text: `Panen: ${input.harvestNote.trim()}`,
      });
    }
    const updated: Batch = {
      ...target,
      status: 'harvested',
      actualHarvestDate: input.actualHarvestDate,
      harvestYield: input.harvestYield,
      notes,
    };
    this.state.batches[idx] = updated;
    this.saveState();
    this.emitBatches();
    return { ...updated, notes: [...updated.notes] };
  }

  async cancelBatch(batchId: string, reason?: string, author?: string): Promise<Batch> {
    const idx = this.state.batches.findIndex((b) => b.id === batchId);
    if (idx === -1) {
      throw new Error('Batch Produksi tidak ditemukan.');
    }
    const target = this.state.batches[idx];
    const now = Date.now();
    const notes = [...target.notes];
    if (reason && reason.trim()) {
      notes.push({
        id: `note_cancel_${now}`,
        timestamp: now,
        author: author ?? target.createdBy,
        text: `Dibatalkan: ${reason.trim()}`,
      });
    }
    const updated: Batch = {
      ...target,
      status: 'cancelled',
      actualHarvestDate: now,
      notes,
    };
    this.state.batches[idx] = updated;
    this.saveState();
    this.emitBatches();
    return { ...updated, notes: [...updated.notes] };
  }

  async getSensorLogs(
    startMs: number,
    endMs: number,
    maxRecords = 2000,
  ): Promise<SensorLog[]> {
    return filterLogsByRange(this.state.sensorLogs, startMs, endMs, maxRecords);
  }

  async upsertUser(input: UpsertUserInput): Promise<UserProfile> {
    const email = input.email.trim().toLowerCase();
    if (!input.name.trim() || !email) {
      throw new Error('Nama dan email pengguna wajib diisi.');
    }

    const existingIdx = this.state.users.findIndex(
      (u) => (input.uid && u.uid === input.uid) || u.email.toLowerCase() === email,
    );

    if (existingIdx >= 0) {
      const existing = this.state.users[existingIdx];
      const updated: StoredMockUser = {
        ...existing,
        name: input.name.trim(),
        email,
        role: input.role,
        active: input.active,
        password: input.password && input.password.trim() ? input.password : existing.password,
      };
      this.state.users[existingIdx] = updated;
      this.saveState();
      this.emitUsers();
      return toPublicUser(updated);
    }

    const created: StoredMockUser = {
      uid: input.uid ?? `uid_user_${Date.now()}`,
      name: input.name.trim(),
      email,
      role: input.role,
      active: input.active,
      password: input.password && input.password.trim() ? input.password : 'operator123',
    };
    this.state.users.push(created);
    this.saveState();
    this.emitUsers();
    return toPublicUser(created);
  }

  async toggleUserActive(uid: string, active: boolean): Promise<UserProfile> {
    const idx = this.state.users.findIndex((u) => u.uid === uid);
    if (idx === -1) {
      throw new Error('Akun pengguna tidak ditemukan.');
    }
    this.state.users[idx] = { ...this.state.users[idx], active };
    this.saveState();
    this.emitUsers();
    if (!active && this.state.currentUserUid === uid) {
      this.emitAuth();
    }
    return toPublicUser(this.state.users[idx]);
  }

  async triggerSimulationScenario(scenario: SimulationScenario): Promise<void> {
    const now = Date.now();
    const sim = applyScenario(this.toSimState(), scenario, this.state.config, now);
    this.applySimState(sim);
    if (
      scenario === 'low_moisture' ||
      scenario === 'acid_ph' ||
      scenario === 'alkaline_ph' ||
      scenario === 'ideal_ph' ||
      scenario === 'normal'
    ) {
      this.appendCurrentLog('auto', now);
    }
    this.saveState();
    this.emitTelemetry();
  }

  async resetSimulationData(): Promise<void> {
    this.cancelAllPendingCommands('Data simulasi di-reset ke kondisi awal.');
    const activeUid = this.state.currentUserUid;
    this.state = createSeedState();
    this.state.currentUserUid = activeUid;
    this.saveState();
    this.emitAll();
  }

  dispose(): void {
    this.disposed = true;
    if (this.tickIntervalId !== null) {
      clearInterval(this.tickIntervalId);
      this.tickIntervalId = null;
    }
    this.cancelAllPendingCommands('Repository simulasi ditutup.');
    this.authListeners.clear();
    this.deviceListeners.clear();
    this.sensorListeners.clear();
    this.actuatorListeners.clear();
    this.commandListeners.clear();
    this.configListeners.clear();
    this.batchListeners.clear();
    this.userListeners.clear();
  }
}
