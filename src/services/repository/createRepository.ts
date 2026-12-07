import {
  getAppEnv,
  isFirebaseConfigured,
  isProductionFirebaseLocked,
  type AppEnv,
} from '../../config/env';
import type { DataSourceMode } from '../../types/monitoring';
import { getFirebaseServices } from '../firebase/firebaseApp';
import { FirebaseMonitoringRepository } from '../firebase/FirebaseMonitoringRepository';
import { MockMonitoringRepository } from '../mock/MockMonitoringRepository';
import type { MonitoringRepository } from './MonitoringRepository';

export const DATA_SOURCE_STORAGE_KEY = 'tpst_webta_data_source_mode';

function resolveDefaultStorage(storage?: Storage | null): Storage | null {
  if (storage !== undefined) return storage;
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return window.localStorage;
  }
  return null;
}

export function resolveInitialDataSourceMode(
  env: AppEnv = getAppEnv(),
  storage?: Storage | null,
): DataSourceMode {
  if (isProductionFirebaseLocked(env)) {
    return 'firebase';
  }

  const store = resolveDefaultStorage(storage);
  if (store) {
    try {
      const saved = store.getItem(DATA_SOURCE_STORAGE_KEY);
      if (saved === 'firebase' && isFirebaseConfigured(env)) {
        return 'firebase';
      }
      if (saved === 'mock') {
        return 'mock';
      }
    } catch {
      // Ignore storage access restrictions.
    }
  }

  return 'mock';
}

export function saveRuntimeDataSourceMode(
  mode: DataSourceMode,
  env: AppEnv = getAppEnv(),
  storage?: Storage | null,
): void {
  if (isProductionFirebaseLocked(env)) {
    return;
  }
  const store = resolveDefaultStorage(storage);
  if (!store) return;
  try {
    store.setItem(DATA_SOURCE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage write restrictions.
  }
}

export function createMonitoringRepository(
  mode: DataSourceMode,
  env: AppEnv = getAppEnv(),
): MonitoringRepository {
  if (mode === 'firebase') {
    const { auth, db } = getFirebaseServices(env);
    return new FirebaseMonitoringRepository(auth, db);
  }
  return new MockMonitoringRepository();
}
