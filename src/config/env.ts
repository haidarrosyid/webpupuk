import type { DataSourceMode } from '../types/monitoring';

export interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  databaseURL: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export interface AppEnv {
  dataSource: DataSourceMode;
  firebase: FirebaseEnvConfig;
}

const REQUIRED_FIREBASE_KEY_MAP: ReadonlyArray<{
  envKey: string;
  field: keyof FirebaseEnvConfig;
}> = [
  { envKey: 'VITE_FIREBASE_API_KEY', field: 'apiKey' },
  { envKey: 'VITE_FIREBASE_AUTH_DOMAIN', field: 'authDomain' },
  { envKey: 'VITE_FIREBASE_DATABASE_URL', field: 'databaseURL' },
  { envKey: 'VITE_FIREBASE_PROJECT_ID', field: 'projectId' },
  { envKey: 'VITE_FIREBASE_STORAGE_BUCKET', field: 'storageBucket' },
  { envKey: 'VITE_FIREBASE_MESSAGING_SENDER_ID', field: 'messagingSenderId' },
  { envKey: 'VITE_FIREBASE_APP_ID', field: 'appId' },
];

function trimEnv(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function getAppEnv(rawEnv?: Record<string, string | undefined>): AppEnv {
  const source = rawEnv ?? (import.meta.env as Record<string, string | undefined>);
  const rawMode = trimEnv(source.VITE_DATA_SOURCE).toLowerCase();
  const dataSource: DataSourceMode = rawMode === 'firebase' ? 'firebase' : 'mock';

  return {
    dataSource,
    firebase: {
      apiKey: trimEnv(source.VITE_FIREBASE_API_KEY),
      authDomain: trimEnv(source.VITE_FIREBASE_AUTH_DOMAIN),
      databaseURL: trimEnv(source.VITE_FIREBASE_DATABASE_URL),
      projectId: trimEnv(source.VITE_FIREBASE_PROJECT_ID),
      storageBucket: trimEnv(source.VITE_FIREBASE_STORAGE_BUCKET),
      messagingSenderId: trimEnv(source.VITE_FIREBASE_MESSAGING_SENDER_ID),
      appId: trimEnv(source.VITE_FIREBASE_APP_ID),
    },
  };
}

function isValidHttpsUrl(value: string): boolean {
  if (value.length === 0) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getMissingFirebaseEnvKeys(env: AppEnv = getAppEnv()): string[] {
  return REQUIRED_FIREBASE_KEY_MAP.filter(({ field }) => {
    const value = env.firebase[field];
    if (field === 'databaseURL') {
      return !isValidHttpsUrl(value);
    }
    return value.length === 0;
  }).map(({ envKey }) => envKey);
}

export function isFirebaseConfigured(env: AppEnv = getAppEnv()): boolean {
  return getMissingFirebaseEnvKeys(env).length === 0;
}

export function isProductionFirebaseLocked(env: AppEnv = getAppEnv()): boolean {
  return env.dataSource === 'firebase';
}
