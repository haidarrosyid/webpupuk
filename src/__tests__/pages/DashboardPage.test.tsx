import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '../../contexts/AuthContext';
import { MonitoringProvider } from '../../contexts/MonitoringContext';
import { DashboardPage } from '../../pages/DashboardPage';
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

async function renderDashboard(options?: { commandTimeoutMs?: number; commandAckDelayMs?: number }) {
  const repo = new MockMonitoringRepository({
    storage: createMemoryStorage(),
    commandAckDelayMs: options?.commandAckDelayMs ?? 15,
    commandTimeoutMs: options?.commandTimeoutMs ?? 10_000,
    heartbeatIntervalMs: 0,
  });
  await repo.login('operator@tpst.id', 'operator123');

  const utils = render(
    <MemoryRouter>
      <AuthProvider initialRepository={repo}>
        <MonitoringProvider>
          <DashboardPage />
        </MonitoringProvider>
      </AuthProvider>
    </MemoryRouter>,
  );

  return { repo, ...utils };
}

describe('DashboardPage', () => {
  it('TC-01: displays Pupuk Padat, Pupuk Cair (pH Ideal, TDS, Tank % & L), PZEM-004T, READY status, and active parallel batches', async () => {
    const { repo } = await renderDashboard();

    expect(await screen.findByText(/ESP32 READY/i)).toBeInTheDocument();
    expect(screen.getByText(/FW v1\.0\.0-sim/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Pupuk Padat' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Pupuk Cair' })).toBeInTheDocument();
    expect(screen.getByText(/PDT-2026-001/)).toBeInTheDocument();
    expect(screen.getByText(/CIR-2026-001/)).toBeInTheDocument();
    expect(screen.getByText(/145/)).toBeInTheDocument();
    expect(screen.getByText(/6\.8/)).toBeInTheDocument();
    expect(screen.getAllByText(/Ideal/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/950/)).toBeInTheDocument();
    expect(screen.getByText(/75%/)).toBeInTheDocument();
    expect(screen.getByText(/150 L/)).toBeInTheDocument();
    expect(screen.getByText(/221\.5/)).toBeInTheDocument();
    repo.dispose();
  });

  it('TC-03: clicking Baca Sensor Manual updates sensor reading cleanly', async () => {
    const user = userEvent.setup();
    const { repo } = await renderDashboard();

    const readBtn = await screen.findByRole('button', { name: /Baca Sensor Manual/i });
    await user.click(readBtn);

    await waitFor(() => {
      expect(screen.getByText(/36\.5/)).toBeInTheDocument();
    });
    repo.dispose();
  });

  it('TC-04: turning on Motor Pencacah requires Konfirmasi Pengaman (Batal aborts, Ya turns ON)', async () => {
    const user = userEvent.setup();
    const { repo } = await renderDashboard();

    const shredderBtn = await screen.findByRole('button', { name: /Nyalakan Pencacah/i });
    await user.click(shredderBtn);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Batal/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Nyalakan Pencacah/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Nyalakan Pencacah/i }));
    await user.click(screen.getByRole('button', { name: /Ya, Nyalakan Motor Pencacah/i }));

    expect(await screen.findByRole('button', { name: /Matikan Pencacah/i })).toBeInTheDocument();
    repo.dispose();
  });

  it('TC-09: switching shared Motor Pengaduk to Manual and turning ON shows Override Manual Aktif badge', async () => {
    const user = userEvent.setup();
    const { repo } = await renderDashboard();

    await user.click(await screen.findByRole('button', { name: /^Manual$/i }));
    const runBtn = await screen.findByRole('button', { name: /Nyalakan Pengaduk/i });
    await user.click(runBtn);

    expect(await screen.findByText(/Override Manual Aktif/i)).toBeInTheDocument();
    repo.dispose();
  });

  it('TC-02 vs Pembacaan Usang: locks manual controls on Perangkat Offline (keeping E-Stop enabled), does NOT lock on Pembacaan Usang', async () => {
    const { repo } = await renderDashboard();

    await act(async () => {
      await repo.triggerSimulationScenario('device_offline');
    });

    expect(await screen.findAllByText(/Perangkat Offline/i)).not.toHaveLength(0);
    expect(screen.getByRole('button', { name: /Baca Sensor Manual/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Nyalakan Pencacah/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Emergency Stop/i })).toBeEnabled();

    await act(async () => {
      await repo.triggerSimulationScenario('stale_reading');
    });

    expect(await screen.findByText(/Pembacaan Usang/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Baca Sensor Manual/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Nyalakan Pencacah/i })).toBeEnabled();
    repo.dispose();
  });

  it('TC-11: Emergency Stop disables actuators, allows Reset via Konfirmasi Pengaman, and keeps manual motors OFF after reset', async () => {
    const user = userEvent.setup();
    const { repo } = await renderDashboard();

    // First turn ON shredder
    await user.click(await screen.findByRole('button', { name: /Nyalakan Pencacah/i }));
    await user.click(screen.getByRole('button', { name: /Ya, Nyalakan Motor Pencacah/i }));
    expect(await screen.findByRole('button', { name: /Matikan Pencacah/i })).toBeInTheDocument();

    // Trigger Emergency Stop
    await user.click(screen.getByRole('button', { name: /Emergency Stop/i }));

    expect(await screen.findByRole('button', { name: /Reset Emergency Stop/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Dikunci \(E-Stop\)/i })).toBeDisabled();

    // Reset via Konfirmasi Pengaman
    await user.click(screen.getByRole('button', { name: /Reset Emergency Stop/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Ya, Reset Emergency Stop/i }));

    // After reset, shredder must remain OFF (button is Nyalakan Pencacah, enabled)
    const afterResetBtn = await screen.findByRole('button', { name: /Nyalakan Pencacah/i });
    expect(afterResetBtn).toBeEnabled();
    repo.dispose();
  });

  it('shows clear timeout rollback error banner when actuator command times out', async () => {
    const user = userEvent.setup();
    const { repo } = await renderDashboard({ commandTimeoutMs: 60 });

    await act(async () => {
      await repo.triggerSimulationScenario('command_timeout');
    });

    await user.click(await screen.findByRole('button', { name: /Nyalakan Pencacah/i }));
    await user.click(screen.getByRole('button', { name: /Ya, Nyalakan Motor Pencacah/i }));

    expect(await screen.findByText(/rollback|tidak merespons/i)).toBeInTheDocument();
    repo.dispose();
  });

  it('MASTER.md §4 & §5: renders moisture target tick + 15%/95% tank marks, and ConfirmModal traps Tab focus & restores opener focus on Escape', async () => {
    const user = userEvent.setup();
    const { repo } = await renderDashboard();

    expect(await screen.findByTestId('moisture-target-tick')).toBeInTheDocument();
    expect(screen.getByTestId('tank-mark-15')).toBeInTheDocument();
    expect(screen.getByTestId('tank-mark-95')).toBeInTheDocument();
    expect(screen.getByTestId('tank-liquid-fill')).toHaveStyle({ height: '75%' });
    expect(screen.getByRole('button', { name: /^Otomatis$/i })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /^Manual$/i })).toHaveAttribute('aria-pressed', 'false');

    const shredderBtn = screen.getByRole('button', { name: /Nyalakan Pencacah/i });
    await user.click(shredderBtn);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Konfirmasi Pengaman');

    const cancelBtn = screen.getByRole('button', { name: /^Batal$/i });
    const confirmBtn = screen.getByRole('button', { name: /Ya, Nyalakan Motor Pencacah/i });
    expect(cancelBtn).toHaveFocus();

    // Tab wraps between cancel and confirm inside dialog
    await user.tab();
    expect(confirmBtn).toHaveFocus();
    await user.tab();
    expect(cancelBtn).toHaveFocus();

    // Escape closes dialog and restores focus back to opener button
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(shredderBtn).toHaveFocus();
    repo.dispose();
  });

  it('Offline E-Stop Latch: locks RTDB Pending ACK while offline, updates Dosing/Mixer copy, and closes open safety modal when device goes offline', async () => {
    const user = userEvent.setup();
    const { repo } = await renderDashboard();

    // Verify Motor Pengaduk MANUAL + OFF still displays Override Manual Aktif
    await user.click(await screen.findByRole('button', { name: /^Manual$/i }));
    expect(await screen.findByText(/Override Manual Aktif/i)).toBeInTheDocument();

    // Open safety ConfirmModal for shredder, then force device_offline -> modal must auto-close
    await user.click(screen.getByRole('button', { name: /Nyalakan Pencacah/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await act(async () => {
      await repo.triggerSimulationScenario('device_offline');
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    // Press Emergency Stop while offline -> Pending ACK / E-Stop Terkunci (Offline)
    await user.click(screen.getByRole('button', { name: /Emergency Stop/i }));

    expect(await screen.findByText(/E-Stop Terkunci di RTDB/i)).toBeInTheDocument();
    const lockedBtn = screen.getByRole('button', { name: /E-Stop Terkunci \(Offline\)/i });
    expect(lockedBtn).toBeDisabled();
    expect(screen.getByText(/Emergency Stop Terkunci \(RTDB\)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/DIHENTIKAN \(E-Stop\)/i)).toHaveLength(2);
    expect(
      screen.getByText(/Reset tersedia setelah perangkat ESP32 kembali online/i),
    ).toBeInTheDocument();
    // Must NOT show false yellow command-failure banner
    expect(screen.queryByText(/Gagal Eksekusi Perintah/i)).not.toBeInTheDocument();

    repo.dispose();
  });
});
