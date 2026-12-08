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
  UserRole,
} from '../../types/monitoring';

export type Unsubscribe = () => void;

export interface UpsertUserInput {
  uid?: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  password?: string;
}

/**
 * Kontrak Data Adapter tunggal untuk seluruh komunikasi data & autentikasi aplikasi.
 * Seluruh pesan error dilempar dalam Bahasa Indonesia yang siap ditampilkan ke UI.
 * Perintah aktuator menggunakan pola desired vs reported dengan rollback otomatis
 * apabila perangkat tidak mengonfirmasi dalam 10 detik.
 */
export interface MonitoringRepository {
  getMode(): DataSourceMode;

  login(email: string, password: string): Promise<UserProfile>;
  logout(): Promise<void>;
  subscribeAuth(callback: (user: UserProfile | null) => void): Unsubscribe;

  subscribeDeviceStatus(callback: (status: DeviceStatus) => void): Unsubscribe;
  subscribeLatestSensor(callback: (snapshot: SensorSnapshot) => void): Unsubscribe;
  subscribeActuators(callback: (state: ActuatorReportedState) => void): Unsubscribe;
  subscribeCommands(callback: (commands: ActuatorCommands) => void): Unsubscribe;
  subscribeConfig(callback: (config: SystemConfig) => void): Unsubscribe;
  subscribeBatches(callback: (batches: Batch[]) => void): Unsubscribe;
  subscribeUsers(callback: (users: UserProfile[]) => void): Unsubscribe;
  subscribeServerTimeOffset?(callback: (offsetMs: number) => void): Unsubscribe;

  requestManualSensorRead(requestedBy: string): Promise<SensorSnapshot>;
  sendActuatorCommand(
    patch: ActuatorCommandPatch,
    requestedBy: string,
  ): Promise<ActuatorReportedState>;
  triggerEmergencyStop(requestedBy: string): Promise<void>;
  resetEmergencyStop(requestedBy: string): Promise<void>;

  updateConfig(config: SystemConfig): Promise<void>;

  createBatch(input: CreateBatchInput): Promise<Batch>;
  addBatchNote(batchId: string, author: string, text: string): Promise<Batch>;
  harvestBatch(batchId: string, input: HarvestBatchInput): Promise<Batch>;
  cancelBatch(batchId: string, reason?: string, author?: string): Promise<Batch>;

  getSensorLogs(startMs: number, endMs: number, maxRecords?: number): Promise<SensorLog[]>;

  upsertUser(input: UpsertUserInput): Promise<UserProfile>;
  toggleUserActive(uid: string, active: boolean): Promise<UserProfile>;

  triggerSimulationScenario?(scenario: SimulationScenario): Promise<void>;
  resetSimulationData?(): Promise<void>;

  dispose(): void;
}
