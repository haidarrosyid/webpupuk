export const FIREBASE_PATHS = {
  deviceStatus: 'device/status',
  latestSensor: 'sensors/latest',
  reportedActuators: 'actuators/reported',
  commands: 'commands',
  config: 'config',
  batches: 'batches',
  batchById: (id: string) => `batches/${id}`,
  sensorLogs: 'sensorLogs',
  users: 'users',
  userById: (uid: string) => `users/${uid}`,
} as const;
