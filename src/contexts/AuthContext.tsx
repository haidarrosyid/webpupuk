import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  getAppEnv,
  getMissingFirebaseEnvKeys,
  isFirebaseConfigured,
  isProductionFirebaseLocked,
  type AppEnv,
} from '../config/env';
import {
  createMonitoringRepository,
  resolveInitialDataSourceMode,
  saveRuntimeDataSourceMode,
} from '../services/repository/createRepository';
import type { MonitoringRepository } from '../services/repository/MonitoringRepository';
import type { DataSourceMode, UserProfile } from '../types/monitoring';

export interface AuthContextValue {
  user: UserProfile | null;
  authLoading: boolean;
  dataSourceMode: DataSourceMode;
  repository: MonitoringRepository;
  isProductionLocked: boolean;
  firebaseReady: boolean;
  missingFirebaseEnvKeys: string[];
  login: (email: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  switchDataSource: (mode: DataSourceMode) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: ReactNode;
  initialRepository?: MonitoringRepository;
  envOverride?: AppEnv;
  repositoryFactory?: (mode: DataSourceMode, env: AppEnv) => MonitoringRepository;
}

export function AuthProvider({
  children,
  initialRepository,
  envOverride,
  repositoryFactory = createMonitoringRepository,
}: AuthProviderProps) {
  const env = useMemo(() => envOverride ?? getAppEnv(), [envOverride]);
  const isProductionLocked = isProductionFirebaseLocked(env);
  const firebaseReady = isFirebaseConfigured(env);
  const missingFirebaseEnvKeys = useMemo(() => getMissingFirebaseEnvKeys(env), [env]);

  const initialMode: DataSourceMode = initialRepository
    ? initialRepository.getMode()
    : resolveInitialDataSourceMode(env);

  const [dataSourceMode, setDataSourceMode] = useState<DataSourceMode>(initialMode);
  const [repository, setRepository] = useState<MonitoringRepository>(
    () => initialRepository ?? repositoryFactory(initialMode, env),
  );
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const repoRef = useRef<MonitoringRepository>(repository);
  const ownsRepoRef = useRef<boolean>(!initialRepository);
  const mountedRef = useRef<boolean>(false);
  repoRef.current = repository;

  useEffect(() => {
    setAuthLoading(true);
    const unsub = repository.subscribeAuth((nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
    });
    return () => {
      unsub();
    };
  }, [repository]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      queueMicrotask(() => {
        if (!mountedRef.current && ownsRepoRef.current) {
          repoRef.current.dispose();
        }
      });
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const profile = await repository.login(email, password);
      setUser(profile);
      return profile;
    },
    [repository],
  );

  const logout = useCallback(async () => {
    await repository.logout();
    setUser(null);
  }, [repository]);

  const switchDataSource = useCallback(
    async (targetMode: DataSourceMode) => {
      if (isProductionLocked && targetMode === 'mock') {
        throw new Error('Build produksi mengunci sumber data ke Firebase Live.');
      }
      if (targetMode === 'firebase' && !firebaseReady) {
        throw new Error('Konfigurasi VITE_FIREBASE_* belum lengkap di file .env.');
      }

      // Initialize replacement repository first so a factory failure never leaves a disposed repo active.
      const nextRepo = repositoryFactory(targetMode, env);

      const currentRepo = repoRef.current;
      try {
        await currentRepo.logout();
      } catch {
        // Proceed with dispose even if remote sign-out fails offline.
      }
      currentRepo.dispose();

      saveRuntimeDataSourceMode(targetMode, env);
      ownsRepoRef.current = true;
      setUser(null);
      setAuthLoading(true);
      setDataSourceMode(targetMode);
      setRepository(nextRepo);
    },
    [env, firebaseReady, isProductionLocked, repositoryFactory],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authLoading,
      dataSourceMode,
      repository,
      isProductionLocked,
      firebaseReady,
      missingFirebaseEnvKeys,
      login,
      logout,
      switchDataSource,
    }),
    [
      user,
      authLoading,
      dataSourceMode,
      repository,
      isProductionLocked,
      firebaseReady,
      missingFirebaseEnvKeys,
      login,
      logout,
      switchDataSource,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
