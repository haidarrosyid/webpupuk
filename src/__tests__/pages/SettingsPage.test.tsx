import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { AppEnv } from '../../config/env';
import { AuthProvider } from '../../contexts/AuthContext';
import { MonitoringProvider } from '../../contexts/MonitoringContext';
import { SettingsPage } from '../../pages/SettingsPage';
import { MockMonitoringRepository } from '../../services/mock/MockMonitoringRepository';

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

const mockIncompleteEnv: AppEnv = {
  dataSource: 'mock',
  firebase: {
    apiKey: '',
    authDomain: '',
    databaseURL: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: '',
  },
};

const productionLockedEnv: AppEnv = {
  dataSource: 'firebase',
  firebase: {
    apiKey: 'k',
    authDomain: 'a.firebaseapp.com',
    databaseURL: 'https://a.firebasedatabase.app',
    projectId: 'a',
    storageBucket: 'a.appspot.com',
    messagingSenderId: '1',
    appId: '1:1:web:1',
  },
};

async function renderSettings(envOverride: AppEnv = mockIncompleteEnv) {
  const repo = new MockMonitoringRepository({
    storage: createMemoryStorage(),
    commandAckDelayMs: 10,
    heartbeatIntervalMs: 0,
  });
  await repo.login('admin@tpst.id', 'admin123');

  const utils = render(
    <MemoryRouter>
      <AuthProvider initialRepository={repo} envOverride={envOverride}>
        <MonitoringProvider>
          <SettingsPage />
        </MonitoringProvider>
      </AuthProvider>
    </MemoryRouter>,
  );

  return { repo, ...utils };
}

describe('SettingsPage', () => {
  it('validates tank dimensions & pH bounds (Review Focus #1) and saves moistureThreshold = 5', async () => {
    const user = userEvent.setup();
    const { repo } = await renderSettings();

    const emptyInput = await screen.findByLabelText(/Jarak Tangki Kosong/i);
    const fullInput = screen.getByLabelText(/Jarak Tangki Penuh/i);
    const moistInput = screen.getByLabelText(/Ambang Batas Kelembapan/i);
    const saveBtn = screen.getByRole('button', { name: /Simpan Konfigurasi Ambang/i });

    // Invalid inverted tank dimensions
    await user.clear(emptyInput);
    await user.type(emptyInput, '15');
    await user.clear(fullInput);
    await user.type(fullInput, '20');
    await user.click(saveBtn);
    expect(await screen.findByText(/harus lebih besar dari jarak tangki penuh/i)).toBeInTheDocument();

    // Fix dimensions & update moistureThreshold to 5
    await user.clear(emptyInput);
    await user.type(emptyInput, '120');
    await user.clear(moistInput);
    await user.type(moistInput, '5');
    await user.click(saveBtn);

    expect(await screen.findByText(/Konfigurasi berhasil disimpan/i)).toBeInTheDocument();
    repo.dispose();
  });

  it('triggers simulator flowchart scenarios from SimulatorControlPanel in Mock mode', async () => {
    const user = userEvent.setup();
    const { repo } = await renderSettings();
    const scenarioSpy = vi.spyOn(repo, 'triggerSimulationScenario');

    await user.click(await screen.findByRole('button', { name: /pH Asam/i }));
    await user.click(screen.getByRole('button', { name: /Kelembapan Rendah/i }));

    expect(scenarioSpy).toHaveBeenCalledWith('acid_ph');
    expect(scenarioSpy).toHaveBeenCalledWith('low_moisture');
    repo.dispose();
  });

  it('disables Firebase Live when .env is incomplete, supports Reset via ConfirmModal, and hides simulation controls when production-locked', async () => {
    const user = userEvent.setup();
    const { repo, unmount } = await renderSettings(mockIncompleteEnv);

    expect(await screen.findByText(/VITE_FIREBASE_API_KEY/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Firebase Live/i })).toBeDisabled();

    const resetBtn = screen.getByRole('button', { name: /Reset Data Simulasi/i });
    await user.click(resetBtn);
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Ya, Reset Data Simulasi/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    repo.dispose();
    unmount();

    // Production locked build hides simulator panel, mock switch, and reset button
    const locked = await renderSettings(productionLockedEnv);
    expect(await screen.findByText(/terkunci/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Reset Data Simulasi/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /pH Asam/i })).not.toBeInTheDocument();
    locked.repo.dispose();
  });

  it('lets Admin add a new Operator TPST user in Mock mode and toggle user active state', async () => {
    const user = userEvent.setup();
    const { repo } = await renderSettings();

    await user.click(await screen.findByRole('button', { name: /Tambah Akun/i }));
    await user.type(screen.getByLabelText(/Nama Lengkap/i), 'Operator Lapangan 2');
    await user.type(screen.getByLabelText(/Email Akun/i), 'operator2@tpst.id');
    await user.click(screen.getByRole('button', { name: /Simpan Akun/i }));

    expect(await screen.findByText(/Operator Lapangan 2/i)).toBeInTheDocument();

    const toggleButtons = screen.getAllByRole('button', { name: /^Nonaktifkan$/i });
    await user.click(toggleButtons[toggleButtons.length - 1]);
    expect(await screen.findByRole('button', { name: /^Aktifkan$/i })).toBeInTheDocument();

    // Admin can also change another user's role inline
    const roleSelect = screen.getByLabelText(/Peran Operator Lapangan 2/i);
    await user.selectOptions(roleSelect, 'admin');
    await waitFor(() => expect(roleSelect).toHaveValue('admin'));

    repo.dispose();
  });

  it('supports Firebase Live UID registration and role update in UserManagementPanel (Spec §2.5)', async () => {
    const user = userEvent.setup();
    const { UserManagementPanel } = await import('../../components/settings/UserManagementPanel');
    const onUpsertUser = vi.fn().mockResolvedValue(undefined);
    const onToggleActive = vi.fn().mockResolvedValue(undefined);

    render(
      <UserManagementPanel
        users={[
          {
            uid: 'uid_admin_live',
            name: 'Admin Live',
            email: 'admin@undip.ac.id',
            role: 'admin',
            active: true,
          },
          {
            uid: 'uid_op_live',
            name: 'Operator Live',
            email: 'op@undip.ac.id',
            role: 'operator',
            active: true,
          },
        ]}
        currentUserUid="uid_admin_live"
        dataSourceMode="firebase"
        onUpsertUser={onUpsertUser}
        onToggleActive={onToggleActive}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Daftarkan UID/i }));
    await user.type(screen.getByLabelText(/Firebase Auth UID/i), 'uid_haryo_01');
    await user.type(screen.getByLabelText(/Nama Lengkap/i), 'Haryo Tejo Baskoro');
    await user.type(screen.getByLabelText(/Email Akun/i), 'haryo@undip.ac.id');
    await user.selectOptions(screen.getByLabelText(/Peran Akses/i), 'admin');
    await user.click(screen.getByRole('button', { name: /Simpan Profil UID/i }));

    expect(onUpsertUser).toHaveBeenCalledWith({
      uid: 'uid_haryo_01',
      name: 'Haryo Tejo Baskoro',
      email: 'haryo@undip.ac.id',
      role: 'admin',
      active: true,
      password: undefined,
    });

    // Inline role update in Firebase Live mode
    await user.selectOptions(screen.getByLabelText(/Peran Operator Live/i), 'admin');
    expect(onUpsertUser).toHaveBeenLastCalledWith({
      uid: 'uid_op_live',
      name: 'Operator Live',
      email: 'op@undip.ac.id',
      role: 'admin',
      active: true,
    });
  });
});
