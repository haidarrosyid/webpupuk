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
  assertValidFirebaseUid,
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
  ReadingSource,
  SensorLog,
  SensorLogActuators,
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
  keys: string[];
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
const FALLBACK_LOG_ACTUATORS: SensorLogActuators = {
  shredder: false,
  waterPump: false,
  mixerRunning: false,
  dosingPhUp: false,
  dosingPhDown: false,
};

function toFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function normalizeReadingSource(value: unknown): ReadingSource {
  if (value === 'manual' || value === 'auto' || value === 'periodic') {
    return value;
  }
  return 'periodic';
}

function normalizeSensorSnapshot(raw?: Partial<SensorSnapshot> | null): SensorSnapshot {
  const solidRaw = raw?.solid;
  const liquidRaw = raw?.liquid;
  const powerRaw = raw?.power;
  const solidEc =
    typeof solidRaw?.ec === 'number' && Number.isFinite(solidRaw.ec) ? solidRaw.ec : undefined;

  return {
    timestamp: toFiniteNumber(raw?.timestamp, FALLBACK_SENSOR.timestamp),
    ...(typeof raw?.ackReadSensorNonce === 'number' && Number.isFinite(raw.ackReadSensorNonce)
      ? { ackReadSensorNonce: raw.ackReadSensorNonce }
      : {}),
    source: normalizeReadingSource(raw?.source),
    solid: {
      nitrogen: toFiniteNumber(solidRaw?.nitrogen, FALLBACK_SENSOR.solid.nitrogen),
      phosphorus: toFiniteNumber(solidRaw?.phosphorus, FALLBACK_SENSOR.solid.phosphorus),
      potassium: toFiniteNumber(solidRaw?.potassium, FALLBACK_SENSOR.solid.potassium),
      temperature: toFiniteNumber(solidRaw?.temperature, FALLBACK_SENSOR.solid.temperature),
      moisture: toFiniteNumber(solidRaw?.moisture, FALLBACK_SENSOR.solid.moisture),
      ...(solidEc !== undefined ? { ec: solidEc } : {}),
    },
    liquid: {
      ph: toFiniteNumber(liquidRaw?.ph, FALLBACK_SENSOR.liquid.ph),
      tds: toFiniteNumber(liquidRaw?.tds, FALLBACK_SENSOR.liquid.tds),
      distanceCm: toFiniteNumber(liquidRaw?.distanceCm, FALLBACK_SENSOR.liquid.distanceCm),
    },
    power: {
      voltageV: toFiniteNumber(powerRaw?.voltageV, FALLBACK_SENSOR.power.voltageV),
      currentA: toFiniteNumber(powerRaw?.currentA, FALLBACK_SENSOR.power.currentA),
      powerW: toFiniteNumber(powerRaw?.powerW, FALLBACK_SENSOR.power.powerW),
      energyKwh: toFiniteNumber(powerRaw?.energyKwh, FALLBACK_SENSOR.power.energyKwh),
    },
  };
}

function normalizeSensorLog(id: string, raw?: Partial<Omit<SensorLog, 'id'>> | null): SensorLog {
  const base = normalizeSensorSnapshot(raw);
  const act = raw?.actuators;
  return {
    id,
    timestamp: base.timestamp,
    source: base.source,
    solid: base.solid,
    liquid: base.liquid,
    power: base.power,
    actuators: {
      shredder: typeof act?.shredder === 'boolean' ? act.shredder : FALLBACK_LOG_ACTUATORS.shredder,
      waterPump:
        typeof act?.waterPump === 'boolean' ? act.waterPump : FALLBACK_LOG_ACTUATORS.waterPump,
      mixerRunning:
        typeof act?.mixerRunning === 'boolean'
          ? act.mixerRunning
          : FALLBACK_LOG_ACTUATORS.mixerRunning,
      dosingPhUp:
        typeof act?.dosingPhUp === 'boolean' ? act.dosingPhUp : FALLBACK_LOG_ACTUATORS.dosingPhUp,
      dosingPhDown:
        typeof act?.dosingPhDown === 'boolean'
          ? act.dosingPhDown
          : FALLBACK_LOG_ACTUATORS.dosingPhDown,
    },
  };
}

function normalizeBatch(id: string, raw: Partial<Batch>): Batch {
  const inputUnit = raw.inputUnit === 'L' ? 'L' : 'kg';
  const harvestUnit = raw.harvestUnit === 'L' ? 'L' : raw.harvestUnit === 'kg' ? 'kg' : inputUnit;
  const rawNotes = Array.isArray(raw.notes)
    ? raw.notes
    : raw.notes && typeof raw.notes === 'object'
      ? Object.values(raw.notes as Record<string, BatchNote>)
      : [];
  const notes: BatchNote[] = rawNotes
    .filter((n): n is BatchNote => Boolean(n) && typeof n.text === 'string')
    .sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0));

  return {
    id: raw.id || id,
    code: raw.code ?? id,
    type: raw.type === 'liquid' ? 'liquid' : 'solid',
    status: raw.status === 'harvested' || raw.status === 'cancelled' ? raw.status : 'active',
    startDate: toFiniteNumber(raw.startDate, 0),
    targetHarvestDate: toFiniteNumber(raw.targetHarvestDate, 0),
    actualHarvestDate:
      typeof raw.actualHarvestDate === 'number' && Number.isFinite(raw.actualHarvestDate)
        ? raw.actualHarvestDate
        : null,
    inputMaterialDesc: raw.inputMaterialDesc ?? '',
    inputAmount: toFiniteNumber(raw.inputAmount, 0),
    inputUnit,
    harvestYield:
      typeof raw.harvestYield === 'number' && Number.isFinite(raw.harvestYield)
        ? raw.harvestYield
        : null,
    harvestUnit,
    createdBy: raw.createdBy ?? '',
    ...(typeof raw.createdByName === 'string' && raw.createdByName.trim()
      ? { createdByName: raw.createdByName.trim() }
      : {}),
    notes,
  };
}

function createNoteId(prefix: string, timestampMs: number): string {
  const entropy = Math.random().toString(36).slice(2, 6);
  return `${prefix}_${timestampMs}_${entropy}`;
}

export class FirebaseMonitoringRepository implements MonitoringRepository {
  private auth: Auth;
  private db: Database;
  private commandTimeoutMs: number;
  private activeUnsubs = new Set<Unsubscribe>();
  private pendingWaiters = new Map<string, PendingWaiter>();
  private latestDomainSeq = new Map<string, number>();
  private commandSeq = 0;
  private emergencyStopSeq = 0;
  private lastNonce = 0;
  private serverTimeOffsetMs = 0;
  private loginInFlight = false;
  private disposed = false;
  private latestReportedActuators: ActuatorReportedState = { ...FALLBACK_ACTUATORS };
  private latestCommandEmergencyStop = false;
  private latestSensorTimestamp = 0;

  constructor(auth: Auth, db: Database, commandTimeoutMs = 10_000) {
    this.auth = auth;
    this.db = db;
    this.commandTimeoutMs = commandTimeoutMs;
  }

  getMode(): DataSourceMode {
    return 'firebase';
  }

  private getServerNowMs(): number {
    return Date.now() + this.serverTimeOffsetMs;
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
    for (const k of waiter.keys) {
      if (this.pendingWaiters.get(k) === waiter) {
        this.pendingWaiters.delete(k);
      }
    }
    if (rejectReason) {
      waiter.reject(new Error(rejectReason));
    }
  }

  private clearAllWaiters(reason: string): void {
    const seen = new Set<PendingWaiter>();
    for (const [key, waiter] of Array.from(this.pendingWaiters.entries())) {
      if (seen.has(waiter)) {
        this.pendingWaiters.delete(key);
        continue;
      }
      seen.add(waiter);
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
    this.loginInFlight = true;
    try {
      const cred = await signInWithEmailAndPassword(this.auth, email.trim(), password);
      try {
        return await this.fetchUserProfile(cred.user.uid, cred.user.email ?? email.trim());
      } catch (err) {
        await signOut(this.auth).catch(() => {});
        throw err;
      }
    } finally {
      this.loginInFlight = false;
    }
  }

  async logout(): Promise<void> {
    await signOut(this.auth);
  }

  subscribeAuth(callback: (user: UserProfile | null) => void): Unsubscribe {
    this.disposed = false;
    let unsubscribed = false;
    let profileUnsub: Unsubscribe | null = null;

    const detachProfileListener = () => {
      if (profileUnsub) {
        profileUnsub();
        profileUnsub = null;
      }
    };

    const rawUnsub = onAuthStateChanged(this.auth, (fbUser) => {
      detachProfileListener();
      if (unsubscribed) return;

      if (!fbUser) {
        callback(null);
        return;
      }

      const uid = fbUser.uid;
      const fallbackEmail = fbUser.email ?? '';
      profileUnsub = this.trackUnsub(
        onValue(
          ref(this.db, FIREBASE_PATHS.userById(uid)),
          (snap) => {
            if (unsubscribed) return;
            if (!snap.exists()) {
              if (!this.loginInFlight) {
                void signOut(this.auth).catch(() => {});
              }
              callback(null);
              return;
            }
            const val = snap.val() as Partial<UserProfile>;
            if (val.active !== true) {
              if (!this.loginInFlight) {
                void signOut(this.auth).catch(() => {});
              }
              callback(null);
              return;
            }
            callback({
              uid,
              name: val.name ?? fallbackEmail,
              email: val.email ?? fallbackEmail,
              role: val.role === 'admin' ? 'admin' : 'operator',
              active: true,
            });
          },
          () => {
            if (unsubscribed) return;
            if (!this.loginInFlight) {
              void signOut(this.auth).catch(() => {});
            }
            callback(null);
          },
        ),
      );
    });

    const trackedAuthUnsub = this.trackUnsub(() => {
      unsubscribed = true;
      detachProfileListener();
      rawUnsub();
    });

    return trackedAuthUnsub;
  }

  subscribeServerTimeOffset(callback: (offsetMs: number) => void): Unsubscribe {
    this.disposed = false;
    const rawUnsub = onValue(
      ref(this.db, '.info/serverTimeOffset'),
      (snap) => {
        const val = snap.exists() ? snap.val() : 0;
        this.serverTimeOffsetMs = typeof val === 'number' && Number.isFinite(val) ? val : 0;
        callback(this.serverTimeOffsetMs);
      },
      () => {
        this.serverTimeOffsetMs = 0;
        callback(0);
      },
    );
    return this.trackUnsub(rawUnsub);
  }

  subscribeDeviceStatus(callback: (status: DeviceStatus) => void): Unsubscribe {
    this.disposed = false;
    const rawUnsub = onValue(
      ref(this.db, FIREBASE_PATHS.deviceStatus),
      (snap) => {
        const val = snap.exists() ? (snap.val() as Partial<DeviceStatus>) : {};
        callback({
          ...FALLBACK_DEVICE,
          ...val,
          ready: typeof val.ready === 'boolean' ? val.ready : FALLBACK_DEVICE.ready,
          lastHeartbeat: toFiniteNumber(val.lastHeartbeat, FALLBACK_DEVICE.lastHeartbeat),
        });
      },
      () => {
        callback({
          ...FALLBACK_DEVICE,
          errorMessage: 'Akses ke status perangkat ditolak atau koneksi Firebase terputus.',
        });
      },
    );
    return this.trackUnsub(rawUnsub);
  }

  subscribeLatestSensor(callback: (snapshot: SensorSnapshot) => void): Unsubscribe {
    const rawUnsub = onValue(
      ref(this.db, FIREBASE_PATHS.latestSensor),
      (snap) => {
        const val = snap.exists() ? (snap.val() as Partial<SensorSnapshot>) : {};
        const merged = normalizeSensorSnapshot(val);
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
        this.latestReportedActuators = {
          ...FALLBACK_ACTUATORS,
          ...val,
          mixerTimerRemainingSec: toFiniteNumber(
            val.mixerTimerRemainingSec,
            FALLBACK_ACTUATORS.mixerTimerRemainingSec,
          ),
          updatedAt: toFiniteNumber(val.updatedAt, FALLBACK_ACTUATORS.updatedAt),
        };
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
        const next: ActuatorCommands = {
          ...FALLBACK_COMMANDS,
          ...val,
          readSensorNonce: toFiniteNumber(val.readSensorNonce, FALLBACK_COMMANDS.readSensorNonce),
          requestedAt: toFiniteNumber(val.requestedAt, FALLBACK_COMMANDS.requestedAt),
        };
        this.latestCommandEmergencyStop = next.emergencyStop;
        callback(next);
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
    if (this.disposed) {
      throw new Error('Koneksi Firebase ditutup.');
    }
    const nonce = Math.max(Date.now(), this.lastNonce + 1);
    this.lastNonce = nonce;
    const prevTimestamp = this.latestSensorTimestamp;
    const waiterKey = 'readSensorNonce';
    const mySeq = ++this.commandSeq;
    const estopEpoch = this.emergencyStopSeq;

    this.latestDomainSeq.set(waiterKey, mySeq);
    this.clearWaiter(
      waiterKey,
      'Permintaan Baca Sensor Manual sebelumnya digantikan oleh permintaan baru.',
    );

    await update(ref(this.db, FIREBASE_PATHS.commands), {
      readSensorNonce: nonce,
      requestedBy,
      requestedAt: serverTimestamp(),
    });

    if (this.disposed) {
      throw new Error('Koneksi Firebase ditutup.');
    }
    if (this.emergencyStopSeq !== estopEpoch) {
      throw new Error('Perintah dibatalkan karena Emergency Stop ditekan.');
    }
    if (this.latestDomainSeq.get(waiterKey) !== mySeq) {
      throw new Error('Permintaan Baca Sensor Manual sebelumnya digantikan oleh permintaan baru.');
    }

    const fallbackFloorTs =
      prevTimestamp > 0 ? prevTimestamp : Math.max(0, this.getServerNowMs() - 2_000);

    return new Promise<SensorSnapshot>((resolve, reject) => {
      let settled = false;
      let trackedUnsub: Unsubscribe | undefined;

      const cleanup = () => {
        const current = this.pendingWaiters.get(waiterKey);
        if (current) {
          clearTimeout(current.timeoutId);
          this.pendingWaiters.delete(waiterKey);
        }
        if (trackedUnsub) {
          trackedUnsub();
          trackedUnsub = undefined;
        }
      };

      const rawUnsub = onValue(
        ref(this.db, FIREBASE_PATHS.latestSensor),
        (snap) => {
          if (settled || !snap.exists()) return;
          const raw = snap.val() as Partial<SensorSnapshot>;
          const merged = normalizeSensorSnapshot(raw);
          const hasAckNonce =
            raw.ackReadSensorNonce !== undefined && raw.ackReadSensorNonce !== null;
          const isAcknowledged = hasAckNonce
            ? raw.ackReadSensorNonce === nonce
            : merged.timestamp > fallbackFloorTs;

          if (isAcknowledged) {
            settled = true;
            this.latestSensorTimestamp = merged.timestamp;
            cleanup();
            resolve(merged);
          }
        },
        (err) => {
          if (settled) return;
          settled = true;
          cleanup();
          reject(err);
        },
      );
      trackedUnsub = this.trackUnsub(rawUnsub);

      if (settled) {
        trackedUnsub();
        trackedUnsub = undefined;
        return;
      }

      const timeoutId = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error('Pembacaan sensor manual timeout setelah 10 detik.'));
      }, this.commandTimeoutMs);

      this.pendingWaiters.set(waiterKey, {
        keys: [waiterKey],
        timeoutId,
        unsub: trackedUnsub,
        reject,
      });
    });
  }

  async sendActuatorCommand(
    patch: ActuatorCommandPatch,
    requestedBy: string,
  ): Promise<ActuatorReportedState> {
    if (this.disposed) {
      throw new Error('Koneksi Firebase ditutup.');
    }
    if (this.latestReportedActuators.emergencyStop || this.latestCommandEmergencyStop) {
      throw new Error('Emergency Stop aktif: reset Emergency Stop sebelum mengontrol aktuator.');
    }

    const prev = { ...this.latestReportedActuators };
    const domainKeys = resolveCommandDomainKeys(patch);
    const mySeq = ++this.commandSeq;
    const estopEpoch = this.emergencyStopSeq;

    for (const key of domainKeys) {
      this.latestDomainSeq.set(key, mySeq);
      this.clearWaiter(key, 'Perintah sebelumnya digantikan oleh perintah terbaru.');
    }

    await update(ref(this.db, FIREBASE_PATHS.commands), {
      ...patch,
      requestedBy,
      requestedAt: serverTimestamp(),
    });

    if (this.disposed) {
      throw new Error('Koneksi Firebase ditutup.');
    }
    if (
      this.emergencyStopSeq !== estopEpoch ||
      this.latestCommandEmergencyStop ||
      this.latestReportedActuators.emergencyStop
    ) {
      throw new Error('Perintah dibatalkan karena Emergency Stop ditekan.');
    }
    if (domainKeys.some((k) => this.latestDomainSeq.get(k) !== mySeq)) {
      throw new Error('Perintah sebelumnya digantikan oleh perintah terbaru.');
    }

    return new Promise<ActuatorReportedState>((resolve, reject) => {
      let settled = false;
      let trackedUnsub: Unsubscribe | undefined;

      const cleanup = () => {
        for (const k of domainKeys) {
          const w = this.pendingWaiters.get(k);
          if (w && w.reject === reject) {
            clearTimeout(w.timeoutId);
            this.pendingWaiters.delete(k);
          }
        }
        if (trackedUnsub) {
          trackedUnsub();
          trackedUnsub = undefined;
        }
      };

      const rawUnsub = onValue(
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
      trackedUnsub = this.trackUnsub(rawUnsub);

      if (settled) {
        trackedUnsub();
        trackedUnsub = undefined;
        return;
      }

      const timeoutId = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        const shouldSkipRollback =
          this.disposed ||
          this.emergencyStopSeq !== estopEpoch ||
          this.latestCommandEmergencyStop ||
          this.latestReportedActuators.emergencyStop;

        if (!shouldSkipRollback) {
          const rollbackPayload: Record<string, unknown> = {
            requestedBy,
            requestedAt: serverTimestamp(),
          };
          if (patch.shredder !== undefined) rollbackPayload.shredder = prev.shredder;
          if (patch.mixerMode !== undefined) rollbackPayload.mixerMode = prev.mixerMode;
          if (patch.mixerManualRun !== undefined) {
            rollbackPayload.mixerManualRun =
              prev.mixerMode === 'MANUAL' ? prev.mixerRunning : false;
          }
          void update(ref(this.db, FIREBASE_PATHS.commands), rollbackPayload).catch(() => {});
        }
        reject(
          new Error(
            'Perangkat tidak merespons dalam 10 detik. Perintah dibatalkan (rollback) demi keamanan.',
          ),
        );
      }, this.commandTimeoutMs);

      const waiter: PendingWaiter = {
        keys: domainKeys,
        timeoutId,
        unsub: trackedUnsub,
        reject,
      };
      for (const k of domainKeys) {
        this.pendingWaiters.set(k, waiter);
      }
    });
  }

  async triggerEmergencyStop(requestedBy: string): Promise<void> {
    this.emergencyStopSeq += 1;
    this.latestCommandEmergencyStop = true;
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
    this.latestCommandEmergencyStop = false;
  }

  async updateConfig(config: SystemConfig): Promise<void> {
    assertValidSystemConfig(config);
    await set(ref(this.db, FIREBASE_PATHS.config), config);
  }

  async createBatch(input: CreateBatchInput): Promise<Batch> {
    assertValidCreateBatchInput(input);
    const trimmedCode = input.code.trim();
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
      const duplicateCode = existing.find(
        (b) => typeof b.code === 'string' && b.code.trim().toLowerCase() === trimmedCode.toLowerCase(),
      );
      if (duplicateCode) {
        throw new Error(`Kode Batch ${trimmedCode} sudah digunakan. Gunakan kode lain.`);
      }
    }

    const id = `batch_${input.type}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const batch: Batch = {
      id,
      code: trimmedCode,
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
      ...(input.createdByName?.trim() ? { createdByName: input.createdByName.trim() } : {}),
      notes: [],
    };
    const payload: Record<string, unknown> = {
      id: batch.id,
      code: batch.code,
      type: batch.type,
      status: batch.status,
      startDate: batch.startDate,
      targetHarvestDate: batch.targetHarvestDate,
      inputMaterialDesc: batch.inputMaterialDesc,
      inputAmount: batch.inputAmount,
      inputUnit: batch.inputUnit,
      harvestUnit: batch.harvestUnit,
      createdBy: batch.createdBy,
      ...(batch.createdByName ? { createdByName: batch.createdByName } : {}),
    };
    await set(ref(this.db, FIREBASE_PATHS.batchById(id)), payload);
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
    if (existing.status !== 'active') {
      throw new Error('Batch Produksi yang sudah diarsipkan tidak dapat ditambahkan catatan.');
    }
    const now = this.getServerNowMs();
    const note: BatchNote = {
      id: createNoteId('note', now),
      timestamp: now,
      author,
      text: trimmed,
    };
    await set(ref(this.db, `${FIREBASE_PATHS.batchById(batchId)}/notes/${note.id}`), note);
    return { ...existing, id: batchId, notes: [...existing.notes, note] };
  }

  async harvestBatch(batchId: string, input: HarvestBatchInput): Promise<Batch> {
    const batchRef = ref(this.db, FIREBASE_PATHS.batchById(batchId));
    const snap = await get(batchRef);
    if (!snap.exists()) {
      throw new Error('Batch Produksi tidak ditemukan.');
    }
    const existing = normalizeBatch(batchId, snap.val() as Partial<Batch>);
    if (existing.status !== 'active') {
      throw new Error('Hanya Batch Produksi yang masih aktif yang dapat dipanen.');
    }
    assertValidHarvestBatchInput(input, existing.startDate);

    const updatePayload: Record<string, unknown> = {
      status: 'harvested' as const,
      actualHarvestDate: input.actualHarvestDate,
      harvestYield: input.harvestYield,
    };
    const nextNotes = [...existing.notes];
    if (input.harvestNote && input.harvestNote.trim()) {
      const note: BatchNote = {
        id: createNoteId('note_harvest', input.actualHarvestDate),
        timestamp: input.actualHarvestDate,
        author: input.author ?? existing.createdByName ?? existing.createdBy,
        text: `Panen: ${input.harvestNote.trim()}`,
      };
      updatePayload[`notes/${note.id}`] = note;
      nextNotes.push(note);
    }

    await update(batchRef, updatePayload);
    return {
      ...existing,
      id: batchId,
      status: 'harvested',
      actualHarvestDate: input.actualHarvestDate,
      harvestYield: input.harvestYield,
      notes: nextNotes,
    };
  }

  async cancelBatch(batchId: string, reason?: string, author?: string): Promise<Batch> {
    const batchRef = ref(this.db, FIREBASE_PATHS.batchById(batchId));
    const snap = await get(batchRef);
    if (!snap.exists()) {
      throw new Error('Batch Produksi tidak ditemukan.');
    }
    const existing = normalizeBatch(batchId, snap.val() as Partial<Batch>);
    if (existing.status !== 'active') {
      throw new Error('Hanya Batch Produksi yang masih aktif yang dapat dibatalkan.');
    }
    const now = this.getServerNowMs();
    const updatePayload: Record<string, unknown> = {
      status: 'cancelled' as const,
      actualHarvestDate: now,
    };
    const nextNotes = [...existing.notes];
    if (reason && reason.trim()) {
      const note: BatchNote = {
        id: createNoteId('note_cancel', now),
        timestamp: now,
        author: author ?? existing.createdByName ?? existing.createdBy,
        text: `Dibatalkan: ${reason.trim()}`,
      };
      updatePayload[`notes/${note.id}`] = note;
      nextNotes.push(note);
    }

    await update(batchRef, updatePayload);
    return {
      ...existing,
      id: batchId,
      status: 'cancelled',
      actualHarvestDate: now,
      notes: nextNotes,
    };
  }

  async getSensorLogs(
    startMs: number,
    endMs: number,
    maxRecords = 2000,
  ): Promise<SensorLog[]> {
    const clampedLimit = Math.max(1, Math.min(2000, Math.floor(maxRecords)));
    const q = query(
      ref(this.db, FIREBASE_PATHS.sensorLogs),
      orderByChild('timestamp'),
      startAt(startMs),
      endAt(endMs),
      limitToLast(clampedLimit),
    );
    const snap = await get(q);
    if (!snap.exists()) {
      return [];
    }
    const raw = snap.val() as Record<string, Partial<Omit<SensorLog, 'id'>>>;
    return Object.entries(raw)
      .map(([id, item]) => normalizeSensorLog(id, item))
      .sort((a, b) => a.timestamp - b.timestamp);
  }

  async upsertUser(input: UpsertUserInput): Promise<UserProfile> {
    const rawUid = input.uid?.trim();
    if (!rawUid) {
      throw new Error(
        'Pada Mode Firebase Live, buat akun autentikasi baru terlebih dahulu di Firebase Console lalu daftarkan UID-nya di sini.',
      );
    }
    const uid = assertValidFirebaseUid(rawUid);
    if (this.auth.currentUser?.uid === uid && (input.role !== 'admin' || !input.active)) {
      throw new Error('Admin tidak dapat menonaktifkan atau menurunkan peran akunnya sendiri.');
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
    const safeUid = assertValidFirebaseUid(uid);
    if (this.auth.currentUser?.uid === safeUid && !active) {
      throw new Error('Admin tidak dapat menonaktifkan akunnya sendiri.');
    }
    const userRef = ref(this.db, FIREBASE_PATHS.userById(safeUid));
    const snap = await get(userRef);
    if (!snap.exists()) {
      throw new Error('Akun pengguna tidak ditemukan di Firebase RTDB.');
    }
    const existing = snap.val() as Omit<UserProfile, 'uid'>;
    await update(userRef, { active });
    return { ...existing, uid: safeUid, active };
  }

  dispose(): void {
    this.disposed = true;
    this.clearAllWaiters('Koneksi Firebase ditutup.');
    this.activeUnsubs.forEach((unsub) => unsub());
    this.activeUnsubs.clear();
  }
}
