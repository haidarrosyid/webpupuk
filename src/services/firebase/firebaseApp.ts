import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getDatabase, type Database } from 'firebase/database';
import { getAppEnv, isFirebaseConfigured, type AppEnv } from '../../config/env';

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Database;
}

const FIREBASE_APP_NAME = 'tpst-monitoring-web';

export function getFirebaseServices(env: AppEnv = getAppEnv()): FirebaseServices {
  if (!isFirebaseConfigured(env)) {
    throw new Error(
      'Konfigurasi Firebase belum lengkap di file .env. Lengkapi seluruh VITE_FIREBASE_* sebelum beralih ke Firebase Live.',
    );
  }

  const existing = getApps().find((candidate) => candidate.name === FIREBASE_APP_NAME);
  const app = existing ?? initializeApp(env.firebase, FIREBASE_APP_NAME);
  const auth = getAuth(app);
  const db = getDatabase(app);

  return { app, auth, db };
}
