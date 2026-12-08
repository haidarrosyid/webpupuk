import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../App';
import type { AppEnv } from '../../config/env';
import { AuthProvider, useAuth } from '../../contexts/AuthContext';
import { MonitoringProvider } from '../../contexts/MonitoringContext';
import { MockMonitoringRepository } from '../../services/mock/MockMonitoringRepository';
import type { MonitoringRepository } from '../../services/repository/MonitoringRepository';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.get(k) ?? null;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    removeItem(k: string) {
      store.delete(k);
    },
    setItem(k: string, v: string) {
      store.set(k, v);
    },
  };
}

function renderWithApp(initialPath: string, repo?: MonitoringRepository) {
  const mockRepo =
    repo ??
    new MockMonitoringRepository({
      storage: createMemoryStorage(),
      commandAckDelayMs: 10,
      heartbeatIntervalMs: 0,
    });

  return {
    repo: mockRepo,
    ...render(
      <MemoryRouter initialEntries={[initialPath]}>
        <AuthProvider initialRepository={mockRepo}>
          <MonitoringProvider>
            <AppRoutes />
          </MonitoringProvider>
        </AuthProvider>
      </MemoryRouter>,
    ),
  };
}

describe('Auth, RBAC Routing, and AppShell', () => {
  it('redirects unauthenticated users from / or /batches to /login without subscribing to telemetry paths (Critical #3)', async () => {
    const repo = new MockMonitoringRepository({
      storage: createMemoryStorage(),
      commandAckDelayMs: 10,
      heartbeatIntervalMs: 0,
    });
    const deviceSpy = vi.spyOn(repo, 'subscribeDeviceStatus');
    const usersSpy = vi.spyOn(repo, 'subscribeUsers');

    renderWithApp('/batches', repo);
    expect(await screen.findByText(/Masuk ke Akun TPST/i)).toBeInTheDocument();
    expect(deviceSpy).not.toHaveBeenCalled();
    expect(usersSpy).not.toHaveBeenCalled();
    repo.dispose();
  });

  it('shows quick demo buttons in simulation mode and logs in as operator@tpst.id with SimulationBanner', async () => {
    const user = userEvent.setup();
    const { repo } = renderWithApp('/login');

    const opBtn = await screen.findByRole('button', { name: /Operator TPST/i });
    const adminBtn = screen.getByRole('button', { name: /Admin/i });
    expect(opBtn).toBeInTheDocument();
    expect(adminBtn).toBeInTheDocument();

    await user.click(opBtn);
    await user.click(screen.getByRole('button', { name: /Masuk ke Dashboard/i }));

    expect(await screen.findByText(/MODE SIMULASI AKTIF/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Pengaturan/i })).not.toBeInTheDocument();
    repo.dispose();
  });

  it('redirects operator navigating directly to /settings back to / and never subscribes to /users (Critical #3)', async () => {
    const repo = new MockMonitoringRepository({
      storage: createMemoryStorage(),
      commandAckDelayMs: 10,
      heartbeatIntervalMs: 0,
    });
    const usersSpy = vi.spyOn(repo, 'subscribeUsers');
    await repo.login('operator@tpst.id', 'operator123');

    renderWithApp('/settings', repo);

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Pengaturan Sistem/i })).not.toBeInTheDocument();
    });
    expect(screen.getByText(/MODE SIMULASI AKTIF/i)).toBeInTheDocument();
    expect(usersSpy).not.toHaveBeenCalled();
    repo.dispose();
  });

  it('shows Pengaturan menu for admin and permits opening /settings', async () => {
    const repo = new MockMonitoringRepository({
      storage: createMemoryStorage(),
      commandAckDelayMs: 10,
      heartbeatIntervalMs: 0,
    });
    await repo.login('admin@tpst.id', 'admin123');

    renderWithApp('/settings', repo);

    expect(await screen.findAllByRole('link', { name: /Pengaturan/i })).not.toHaveLength(0);
    expect(await screen.findByRole('heading', { name: /Pengaturan/i })).toBeInTheDocument();
    repo.dispose();
  });

  it('disposes old repository and logs out before switching data source', async () => {
    const repo1 = new MockMonitoringRepository({
      storage: createMemoryStorage(),
      commandAckDelayMs: 10,
      heartbeatIntervalMs: 0,
    });
    const repo2 = new MockMonitoringRepository({
      storage: createMemoryStorage(),
      commandAckDelayMs: 10,
      heartbeatIntervalMs: 0,
    });
    const disposeSpy = vi.spyOn(repo1, 'dispose');
    const logoutSpy = vi.spyOn(repo1, 'logout');
    await repo1.login('admin@tpst.id', 'admin123');

    function SwitchTester() {
      const { switchDataSource } = useAuth();
      return (
        <button type="button" onClick={() => void switchDataSource('mock')}>
          SwitchNow
        </button>
      );
    }

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthProvider initialRepository={repo1} repositoryFactory={() => repo2}>
          <SwitchTester />
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'SwitchNow' }));

    await waitFor(() => {
      expect(logoutSpy).toHaveBeenCalledTimes(1);
      expect(disposeSpy).toHaveBeenCalledTimes(1);
    });
    repo2.dispose();
  });

  it('shows Kembali ke Mode Simulasi on /login when switched to firebase in non-locked dev mode and hides it when production-locked', async () => {
    const makeRepo = () =>
      new MockMonitoringRepository({
        storage: createMemoryStorage(),
        commandAckDelayMs: 10,
        heartbeatIntervalMs: 0,
      });
    const firebaseMockRepo = makeRepo();
    vi.spyOn(firebaseMockRepo, 'getMode').mockReturnValue('firebase');
    const mockFallbackRepo = makeRepo();

    const nonLockedEnv: AppEnv = {
      dataSource: 'mock',
      firebase: {
        apiKey: 'k',
        authDomain: 'a.firebaseapp.com',
        databaseURL: 'https://a.firebasedatabase.app',
        projectId: 'p',
        storageBucket: 'b',
        messagingSenderId: 'm',
        appId: 'i',
      },
    };

    const user = userEvent.setup();
    const { unmount } = render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider
          initialRepository={firebaseMockRepo}
          envOverride={nonLockedEnv}
          repositoryFactory={() => mockFallbackRepo}
        >
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    const backBtn = await screen.findByRole('button', { name: 'Kembali ke Mode Simulasi' });
    expect(screen.queryByRole('button', { name: 'Admin (Akses Penuh)' })).not.toBeInTheDocument();

    await user.click(backBtn);

    expect(await screen.findByRole('button', { name: 'Admin (Akses Penuh)' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kembali ke Mode Simulasi' })).not.toBeInTheDocument();
    unmount();

    const lockedRepo = makeRepo();
    vi.spyOn(lockedRepo, 'getMode').mockReturnValue('firebase');
    const lockedEnv: AppEnv = { ...nonLockedEnv, dataSource: 'firebase' };
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider initialRepository={lockedRepo} envOverride={lockedEnv}>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Masuk ke Akun TPST' });
    expect(screen.queryByRole('button', { name: 'Kembali ke Mode Simulasi' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Admin (Akses Penuh)' })).not.toBeInTheDocument();
    firebaseMockRepo.dispose();
    mockFallbackRepo.dispose();
    lockedRepo.dispose();
  });
});
