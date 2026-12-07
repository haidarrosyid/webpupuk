import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
} from 'firebase/auth';
import {
  endAt,
  get,
  limitToLast,
  onValue,
  orderByChild,
  query,
  ref,
  serverTimestamp,
  set,
  startAt,
  update,
  type Database,
} from 'firebase/database';
import {
  createDefaultActuatorCommands,
  createDefaultActuatorState,
  createDefaultDeviceStatus,
  createDefaultSensorSnapshot,
  DEFAULT_SYSTEM_CONFIG,
} from '../../config/defaultState';
import { FIREBASE_PATHS } from '../../config/firebasePaths';
import {
  assertValidCreateBatchInput,
  assertValidHarvestBatchInput,
  assertValidSystemConfig,
  resolveCommandDomainKeys,
} from '../../domain/validators';
import type {
  ActuatorCommandPatch,
  ActuatorCommands,
  ActuatorReportedState,
  Batch,
  BatchNote,
  CreateBatchInput,
  DataSourceMode,
  DeviceStatus,
  HarvestBatchInput,
  SensorLog,
  SensorSnapshot,
  SystemConfig,
  UserProfile,
} from '../../types/monitoring';
import type {
  MonitoringRepository,
  Unsubscribe,
  UpsertUserInput,
} from '../repository/MonitoringRepository';

interface PendingWaiter {
  timeoutId: ReturnType<typeof setTimeout>;
  unsub?: Unsubscribe;
  reject: (err: Error) => void;
}

const FALLBACK_DEVICE: DeviceStatus = createDefaultDeviceStatus(
  'Menunggu data perangkat ESP32...',
);
const FALLBACK_SENSOR: SensorSnapshot = createDefaultSensorSnapshot();
const FALLBACK_ACTUATORS: ActuatorReportedState = createDefaultActuatorState();
const FALLBACK_COMMANDS: ActuatorCommands = createDefaultActuatorCommands();

function normalizeBatch(id: string, raw: Partial<Batch>): Batch {
  const inputUnit = raw.inputUnit === 'L' ? 'L' : 'kg';
  const harvestUnit = raw.harvestUnit === 'L' ? 'L' : raw.harvestUnit === 'kg' ? 'kg' : inputUnit;
  const notes: BatchNote[] = Array.isArray(raw.notes)
    ? raw.notes
    : raw.notes && typeof raw.notes === 'object'
      ? Object.values(raw.notes as Record<string, BatchNote>)
      : [];

  return {
    id: raw.id || id,
    code: raw.code ?? id,
    type: raw.type === 'liquid' ? 'liquid' : 'solid',
    status: raw.status === 'harvested' || raw.status === 'cancelled' ? raw.status : 'active',
    startDate: typeof raw.startDate === 'number' ? raw.startDate : 0,
    targetHarvestDate: typeof raw.targetHarvestDate === 'number' ? raw.targetHarvestDate : 0,
    actualHarvestDate: typeof raw.actualHarvestDate === 'number' ? raw.actualHarvestDate : null,
    inputMaterialDesc: raw.inputMaterialDesc ?? '',
    inputAmount: typeof raw.inputAmount === 'number' ? raw.inputAmount : 0,
    inputUnit,
    harvestYield: typeof raw.harvestYield === 'number' ? raw.harvestYield : null,
    harvestUnit,
    createdBy: raw.createdBy ?? '',
    notes,
  };
}

export class FirebaseMonitoringRepository implements MonitoringRepository {
  private auth: Auth;
  private db: Database;
  private commandTimeoutMs: number;
  private activeUnsubs = new Set<Unsubscribe>();
  private pendingWaiters = new Map<string, PendingWaiter>();
  private latestReportedActuators: ActuatorReportedState = { ...FALLBACK_ACTUATORS };
  private latestSensorTimestamp = 0;

  constructor(auth: Auth, db: Database, commandTimeoutMs = 10_000) {
    this.auth = auth;
    this.db = db;
    this.commandTimeoutMs = commandTimeoutMs;
  }

  getMode(): DataSourceMode {
    return 'firebase';
  }

  private trackUnsub(unsub: Unsubscribe): Unsubscribe {
    this.activeUnsubs.add(unsub);
    return () => {
      this.activeUnsubs.delete(unsub);
      unsub();
    };
  }

  private clearWaiter(key: string, rejectReason?: string): void {
    const waiter = this.pendingWaiters.get(key);
    if (!waiter) return;
    clearTimeout(waiter.timeoutId);
    if (waiter.unsub) {
      waiter.unsub();
    }
    this.pendingWaiters.delete(key);
    if (rejectReason) {
      waiter.reject(new Error(rejectReason));
    }
  }

  private clearAllWaiters(reason: string): void {
    for (const key of Array.from(this.pendingWaiters.keys())) {
      this.clearWaiter(key, reason);
    }
  }

  private async fetchUserProfile(uid: string, fallbackEmail: string): Promise<UserProfile> {
    const snap = await get(ref(this.db, FIREBASE_PATHS.userById(uid)));
    if (!snap.exists()) {
      await signOut(this.auth);
      throw new Error('Profil peran pengguna belum terdaftar di Firebase RTDB (/users).');
    }
    const val = snap.val() as Partial<UserProfile>;
    if (val.active !== true) {
      await signOut(this.auth);
      throw new Error('Akun ini berstatus nonaktif. Hubungi Admin TPST.');
    }
    return {
      uid,
      name: val.name ?? fallbackEmail,
      email: val.email ?? fallbackEmail,
      role: val.role === 'admin' ? 'admin' : 'operator',
      active: true,
    };
  }

  async login(email: string, password: string): Promise<UserProfile> {
    const cred = await signInWithEmailAndPassword(this.auth, email.trim(), password);
    try {
      return await this.fetchUserProfile(cred.user.uid, cred.user.email ?? email.trim());
    } catch (err) {
      await signOut(this.auth).catch(() => {});
      throw err;
    }
  }

  async logout(): Promise<void> {
    await signOut(this.auth);
  }

  subscribeAuth(callback: (user: UserProfile | null) => void): Unsubscribe {
    const rawUnsub = onAuthStateChanged(this.auth, (fbUser) => {
      if (!fbUser) {
        callback(null);
        return;
      }
      this.fetchUserProfile(fbUser.uid, fbUser.email ?? '')
        .then((profile) => callback(profile))
        .catch(() => callback(null));
    });
    return this.trackUnsub(rawUnsub);
  }

  subscribeDeviceStatus(callback: (status: DeviceStatus) => void): Unsubscribe {
    const rawUnsub = onValue(
      ref(this.db, FIREBASE_PATHS.deviceStatus),
      (snap) => {
        const val = snap.exists() ? (snap.val() as Partial<DeviceStatus>) : {};
        callback({ ...FALLBACK_DEVICE, ...val });
      },
      () => callback({ ...FALLBACK_DEVICE }),
    );
    return this.trackUnsub(rawUnsub);
  }

  subscribeLatestSensor(callback: (snapshot: SensorSnapshot) => void): Unsubscribe {
    const rawUnsub = onValue(
      ref(this.db, FIREBASE_PATHS.latestSensor),
      (snap) => {
        const val = snap.exists() ? (snap.val() as Partial<SensorSnapshot>) : {};
        const merged: SensorSnapshot = {
          ...FALLBACK_SENSOR,
          ...val,
          solid: { ...FALLBACK_SENSOR.solid, ...(val.solid ?? {}) },
          liquid: { ...FALLBACK_SENSOR.liquid, ...(val.liquid ?? {}) },
          power: { ...FALLBACK_SENSOR.power, ...(val.power ?? {}) },
        };
        this.latestSensorTimestamp = merged.timestamp;
        callback(merged);
      },
      () => callback({ ...FALLBACK_SENSOR }),
    );
    return this.trackUnsub(rawUnsub);
  }

  subscribeActuators(callback: (state: ActuatorReportedState) => void): Unsubscribe {
    const rawUnsub = onValue(
      ref(this.db, FIREBASE_PATHS.reportedActuators),
      (snap) => {
        const val = snap.exists() ? (snap.val() as Partial<ActuatorReportedState>) : {};
        this.latestReportedActuators = { ...FALLBACK_ACTUATORS, ...val };
        callback({ ...this.latestReportedActuators });
      },
      () => callback({ ...FALLBACK_ACTUATORS }),
    );
    return this.trackUnsub(rawUnsub);
  }

  subscribeCommands(callback: (commands: ActuatorCommands) => void): Unsubscribe {
    const rawUnsub = onValue(
      ref(this.db, FIREBASE_PATHS.commands),
      (snap) => {
        const val = snap.exists() ? (snap.val() as Partial<ActuatorCommands>) : {};
        callback({ ...FALLBACK_COMMANDS, ...val });
      },
      () => callback({ ...FALLBACK_COMMANDS }),
    );
    return this.trackUnsub(rawUnsub);
  }

  subscribeConfig(callback: (config: SystemConfig) => void): Unsubscribe {
    const rawUnsub = onValue(
      ref(this.db, FIREBASE_PATHS.config),
      (snap) => {
        const val = snap.exists() ? (snap.val() as Partial<SystemConfig>) : {};
        callback({ ...DEFAULT_SYSTEM_CONFIG, ...val });
      },
      () => callback({ ...DEFAULT_SYSTEM_CONFIG }),
    );
    return this.trackUnsub(rawUnsub);
  }

  subscribeBatches(callback: (batches: Batch[]) => void): Unsubscribe {
    const rawUnsub = onValue(
      ref(this.db, FIREBASE_PATHS.batches),
      (snap) => {
        if (!snap.exists()) {
          callback([]);
          return;
        }
        const map = snap.val() as Record<string, Partial<Batch>>;
        const list = Object.entries(map)
          .map(([id, item]) => normalizeBatch(id, item ?? {}))
          .sort((a, b) => b.startDate - a.startDate);
        callback(list);
      },
      () => callback([]),
    );
    return this.trackUnsub(rawUnsub);
  }

  subscribeUsers(callback: (users: UserProfile[]) => void): Unsubscribe {
    const rawUnsub = onValue(
      ref(this.db, FIREBASE_PATHS.users),
      (snap) => {
        if (!snap.exists()) {
          callback([]);
          return;
        }
        const map = snap.val() as Record<string, Partial<Omit<UserProfile, 'uid'>>>;
        const list = Object.entries(map).map(([uid, item]) => ({
          uid,
          name: item?.name ?? uid,
          email: item?.email ?? '',
          role: item?.role === 'admin' ? ('admin' as const) : ('operator' as const),
          active: item?.active === true,
        }));
        callback(list);
      },
      () => callback([]),
    );
    return this.trackUnsub(rawUnsub);
  }

  async requestManualSensorRead(requestedBy: string): Promise<SensorSnapshot> {
    const nonce = Date.now();
    const prevTimestamp = this.latestSensorTimestamp;
    const waiterKey = 'readSensorNonce';
    this.clearWaiter(
      waiterKey,
      'Permintaan Baca Sensor Manual sebelumnya digantikan oleh permintaan baru.',
    );

    await update(ref(this.db, FIREBASE_PATHS.commands), {
      readSensorNonce: nonce,
      requestedBy,
      requestedAt: serverTimestamp(),
    });

    return new Promise<SensorSnapshot>((resolve, reject) => {
      let settled = false;
      let unsub: Unsubscribe | undefined;

      const cleanup = () => {
        this.pendingWaiters.delete(waiterKey);
        if (unsub) unsub();
      };

      unsub = onValue(
        ref(this.db, FIREBASE_PATHS.latestSensor),
        (snap) => {
          if (settled || !snap.exists()) return;
          const raw = snap.val() as Partial<SensorSnapshot>;
          const merged: SensorSnapshot = {
            ...FALLBACK_SENSOR,
            ...raw,
            solid: { ...FALLBACK_SENSOR.solid, ...(raw.solid ?? {}) },
            liquid: { ...FALLBACK_SENSOR.liquid, ...(raw.liquid ?? {}) },
            power: { ...FALLBACK_SENSOR.power, ...(raw.power ?? {}) },
          };
          const hasAckNonce =
            raw.ackReadSensorNonce !== undefined && raw.ackReadSensorNonce !== null;
          const isAcknowledged = hasAckNonce
            ? raw.ackReadSensorNonce === nonce
            : merged.timestamp > prevTimestamp;

          if (isAcknowledged) {
            settled = true;
            this.latestSensorTimestamp = merged.timestamp;
            const existing = this.pendingWaiters.get(waiterKey);
            if (existing) clearTimeout(existing.timeoutId);
            cleanup();
            resolve(merged);
          }
        },
        (err) => {
          if (settled) return;
          settled = true;
          const existing = this.pendingWaiters.get(waiterKey);
          if (existing) clearTimeout(existing.timeoutId);
          cleanup();
          reject(err);
        },
      );

      if (settled) {
        if (unsub) unsub();
        return;
      }

      const timeoutId = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error('Pembacaan sensor manual timeout setelah 10 detik.'));
      }, this.commandTimeoutMs);

      this.pendingWaiters.set(waiterKey, { timeoutId, unsub, reject });
    });
  }

  async sendActuatorCommand(
    patch: ActuatorCommandPatch,
    requestedBy: string,
  ): Promise<ActuatorReportedState> {
    const prev = { ...this.latestReportedActuators };
    const domainKeys = resolveCommandDomainKeys(patch);
    for (const key of domainKeys) {
      this.clearWaiter(key, 'Perintah sebelumnya digantikan oleh perintah terbaru.');
    }

    await update(ref(this.db, FIREBASE_PATHS.commands), {
      ...patch,
      requestedBy,
      requestedAt: serverTimestamp(),
    });

    return new Promise<ActuatorReportedState>((resolve, reject) => {
      let settled = false;
      let unsub: Unsubscribe | undefined;

      const cleanup = () => {
        for (const k of domainKeys) {
          const w = this.pendingWaiters.get(k);
          if (w) clearTimeout(w.timeoutId);
          this.pendingWaiters.delete(k);
        }
        if (unsub) unsub();
      };

      unsub = onValue(
        ref(this.db, FIREBASE_PATHS.reportedActuators),
        (snap) => {
          if (settled || !snap.exists()) return;
          const rep = { ...FALLBACK_ACTUATORS, ...(snap.val() as Partial<ActuatorReportedState>) };
          this.latestReportedActuators = rep;

          const shredderOk = patch.shredder === undefined || rep.shredder === patch.shredder;
          const modeOk = patch.mixerMode === undefined || rep.mixerMode === patch.mixerMode;
          const manualOk =
            patch.mixerManualRun === undefined ||
            patch.mixerMode === 'AUTO' ||
            (rep.mixerMode === 'MANUAL' && rep.mixerRunning === patch.mixerManualRun);

          if (shredderOk && modeOk && manualOk) {
            settled = true;
            cleanup();
            resolve(rep);
          }
        },
        (err) => {
          if (settled) return;
          settled = true;
          cleanup();
          reject(err);
        },
      );

      if (settled) {
        if (unsub) unsub();
        return;
      }

      const timeoutId = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        const rollbackPayload: Record<string, unknown> = {
          requestedBy,
          requestedAt: serverTimestamp(),
        };
        if (patch.shredder !== undefined) rollbackPayload.shredder = prev.shredder;
        if (patch.mixerMode !== undefined) rollbackPayload.mixerMode = prev.mixerMode;
        if (patch.mixerManualRun !== undefined) {
          rollbackPayload.mixerManualRun = prev.mixerMode === 'MANUAL' ? prev.mixerRunning : false;
        }
        void update(ref(this.db, FIREBASE_PATHS.commands), rollbackPayload);
        reject(
          new Error(
            'Perangkat tidak merespons dalam 10 detik. Perintah dibatalkan (rollback) demi keamanan.',
          ),
        );
      }, this.commandTimeoutMs);

      const waiter: PendingWaiter = { timeoutId, unsub, reject };
      for (const k of domainKeys) {
        this.pendingWaiters.set(k, waiter);
      }
    });
  }

  async triggerEmergencyStop(requestedBy: string): Promise<void> {
    this.clearAllWaiters('Perintah dibatalkan karena Emergency Stop ditekan.');
    await update(ref(this.db, FIREBASE_PATHS.commands), {
      emergencyStop: true,
      shredder: false,
      mixerManualRun: false,
      requestedBy,
      requestedAt: serverTimestamp(),
    });
  }

  async resetEmergencyStop(requestedBy: string): Promise<void> {
    await update(ref(this.db, FIREBASE_PATHS.commands), {
      emergencyStop: false,
      shredder: false,
      mixerManualRun: false,
      requestedBy,
      requestedAt: serverTimestamp(),
    });
  }

  async updateConfig(config: SystemConfig): Promise<void> {
    assertValidSystemConfig(config);
    await set(ref(this.db, FIREBASE_PATHS.config), config);
  }

  async createBatch(input: CreateBatchInput): Promise<Batch> {
    assertValidCreateBatchInput(input);
    const existingSnap = await get(ref(this.db, FIREBASE_PATHS.batches));
    if (existingSnap.exists()) {
      const existing = Object.values(existingSnap.val() as Record<string, Batch>);
      const activeSameType = existing.find((b) => b.type === input.type && b.status === 'active');
      if (activeSameType) {
        const label = input.type === 'solid' ? 'Pupuk Padat' : 'Pupuk Cair';
        throw new Error(
          `Batch Produksi ${label} (${activeSameType.code}) masih aktif. Selesaikan atau batalkan batch aktif terlebih dahulu.`,
        );
      }
    }

    const id = `batch_${input.type}_${Date.now()}`;
    const batch: Batch = {
      id,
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
    await set(ref(this.db, FIREBASE_PATHS.batchById(id)), batch);
    return batch;
  }

  async addBatchNote(batchId: string, author: string, text: string): Promise<Batch> {
    const trimmed = text.trim();
    if (!trimmed) {
      throw new Error('Catatan Batch tidak boleh kosong.');
    }
    const batchRef = ref(this.db, FIREBASE_PATHS.batchById(batchId));
    const snap = await get(batchRef);
    if (!snap.exists()) {
      throw new Error('Batch Produksi tidak ditemukan.');
    }
    const existing = normalizeBatch(batchId, snap.val() as Partial<Batch>);
    const notes = [
      ...existing.notes,
      {
        id: `note_${Date.now()}`,
        timestamp: Date.now(),
        author,
        text: trimmed,
      },
    ];
    await update(batchRef, { notes });
    return { ...existing, id: batchId, notes };
  }

  async harvestBatch(batchId: string, input: HarvestBatchInput): Promise<Batch> {
    const batchRef = ref(this.db, FIREBASE_PATHS.batchById(batchId));
    const snap = await get(batchRef);
    if (!snap.exists()) {
      throw new Error('Batch Produksi tidak ditemukan.');
    }
    const existing = normalizeBatch(batchId, snap.val() as Partial<Batch>);
    assertValidHarvestBatchInput(input, existing.startDate);
    const notes = [...existing.notes];
    if (input.harvestNote && input.harvestNote.trim()) {
      notes.push({
        id: `note_harvest_${Date.now()}`,
        timestamp: input.actualHarvestDate,
        author: input.author ?? existing.createdBy,
        text: `Panen: ${input.harvestNote.trim()}`,
      });
    }
    const patch = {
      status: 'harvested' as const,
      actualHarvestDate: input.actualHarvestDate,
      harvestYield: input.harvestYield,
      notes,
    };
    await update(batchRef, patch);
    return { ...existing, ...patch, id: batchId };
  }

  async cancelBatch(batchId: string, reason?: string, author?: string): Promise<Batch> {
    const batchRef = ref(this.db, FIREBASE_PATHS.batchById(batchId));
    const snap = await get(batchRef);
    if (!snap.exists()) {
      throw new Error('Batch Produksi tidak ditemukan.');
    }
    const existing = normalizeBatch(batchId, snap.val() as Partial<Batch>);
    const now = Date.now();
    const notes = [...existing.notes];
    if (reason && reason.trim()) {
      notes.push({
        id: `note_cancel_${now}`,
        timestamp: now,
        author: author ?? existing.createdBy,
        text: `Dibatalkan: ${reason.trim()}`,
      });
    }
    const patch = {
      status: 'cancelled' as const,
      actualHarvestDate: now,
      notes,
    };
    await update(batchRef, patch);
    return { ...existing, ...patch, id: batchId };
  }

  async getSensorLogs(
    startMs: number,
    endMs: number,
    maxRecords = 2000,
  ): Promise<SensorLog[]> {
    const q = query(
      ref(this.db, FIREBASE_PATHS.sensorLogs),
      orderByChild('timestamp'),
      startAt(startMs),
      endAt(endMs),
      limitToLast(maxRecords),
    );
    const snap = await get(q);
    if (!snap.exists()) {
      return [];
    }
    const raw = snap.val() as Record<string, Omit<SensorLog, 'id'>>;
    return Object.entries(raw)
      .map(([id, item]) => ({ ...item, id }))
      .sort((a, b) => a.timestamp - b.timestamp);
  }

  async upsertUser(input: UpsertUserInput): Promise<UserProfile> {
    const uid = input.uid?.trim();
    if (!uid) {
      throw new Error(
        'Pada Mode Firebase Live, buat akun autentikasi baru terlebih dahulu di Firebase Console lalu daftarkan UID-nya di sini.',
      );
    }
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();
    if (!name || !email) {
      throw new Error('Nama dan email pengguna wajib diisi.');
    }
    const profile: Omit<UserProfile, 'uid'> = {
      name,
      email,
      role: input.role,
      active: input.active,
    };
    await update(ref(this.db, FIREBASE_PATHS.userById(uid)), profile);
    return { uid, ...profile };
  }

  async toggleUserActive(uid: string, active: boolean): Promise<UserProfile> {
    const userRef = ref(this.db, FIREBASE_PATHS.userById(uid));
    const snap = await get(userRef);
    if (!snap.exists()) {
      throw new Error('Akun pengguna tidak ditemukan di Firebase RTDB.');
    }
    const existing = snap.val() as Omit<UserProfile, 'uid'>;
    await update(userRef, { active });
    return { ...existing, uid, active };
  }

  dispose(): void {
    this.clearAllWaiters('Koneksi Firebase ditutup.');
    this.activeUnsubs.forEach((unsub) => unsub());
    this.activeUnsubs.clear();
  }
}
