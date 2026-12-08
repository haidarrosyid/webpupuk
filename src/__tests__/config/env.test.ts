import { describe, expect, it } from 'vitest';
import { getAppEnv, isFirebaseConfigured, isProductionFirebaseLocked } from '../../config/env';

describe('env config', () => {
  it('defaults to mock mode when VITE_DATA_SOURCE is unset', () => {
    const env = getAppEnv({});
    expect(env.dataSource).toBe('mock');
    expect(isProductionFirebaseLocked(env)).toBe(false);
    expect(isFirebaseConfigured(env)).toBe(false);
  });

  it('locks simulation switch case-insensitively when VITE_DATA_SOURCE is firebase', () => {
    const env = getAppEnv({ VITE_DATA_SOURCE: 'FIREBASE' });
    expect(env.dataSource).toBe('firebase');
    expect(isProductionFirebaseLocked(env)).toBe(true);
  });

  it('reports firebase configured only when all required keys are valid (including https databaseURL)', () => {
    const invalidUrl = getAppEnv({
      VITE_FIREBASE_API_KEY: 'key',
      VITE_FIREBASE_AUTH_DOMAIN: 'app.firebaseapp.com',
      VITE_FIREBASE_DATABASE_URL: 'not-a-url',
      VITE_FIREBASE_PROJECT_ID: 'app',
      VITE_FIREBASE_STORAGE_BUCKET: 'app.appspot.com',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '123',
      VITE_FIREBASE_APP_ID: '1:123:web:abc',
    });
    expect(isFirebaseConfigured(invalidUrl)).toBe(false);

    const partial = getAppEnv({
      VITE_FIREBASE_API_KEY: 'k',
      VITE_FIREBASE_DATABASE_URL: 'https://x.firebaseio.com',
    });
    expect(isFirebaseConfigured(partial)).toBe(false);

    const complete = getAppEnv({
      VITE_FIREBASE_API_KEY: 'key',
      VITE_FIREBASE_AUTH_DOMAIN: 'app.firebaseapp.com',
      VITE_FIREBASE_DATABASE_URL: 'https://app-default-rtdb.asia-southeast1.firebasedatabase.app',
      VITE_FIREBASE_PROJECT_ID: 'app',
      VITE_FIREBASE_STORAGE_BUCKET: 'app.appspot.com',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '123',
      VITE_FIREBASE_APP_ID: '1:123:web:abc',
    });
    expect(isFirebaseConfigured(complete)).toBe(true);
  });
});
