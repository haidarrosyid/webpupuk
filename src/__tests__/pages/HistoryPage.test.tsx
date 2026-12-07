import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../../contexts/AuthContext';
import { MonitoringProvider } from '../../contexts/MonitoringContext';
import { HistoryPage } from '../../pages/HistoryPage';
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

async function renderHistory(initialUrl: string) {
  const repo = new MockMonitoringRepository({
    storage: createMemoryStorage(),
    commandAckDelayMs: 10,
    heartbeatIntervalMs: 0,
  });
  await repo.login('operator@tpst.id', 'operator123');

  const utils = render(
    <MemoryRouter initialEntries={[initialUrl]}>
      <AuthProvider initialRepository={repo}>
        <MonitoringProvider>
          <Routes>
            <Route path="/history" element={<HistoryPage />} />
          </Routes>
        </MonitoringProvider>
      </AuthProvider>
    </MemoryRouter>,
  );

  return { repo, ...utils };
}

describe('HistoryPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads logs for an active batch (actualHarvestDate === null) up to now and enables Export CSV (Review Focus #5)', async () => {
    const { repo } = await renderHistory('/history?batchId=batch_solid_001');

    expect(await screen.findByText(/Riwayat Log Sensor/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Export CSV/i })).toBeEnabled();
    });
    expect(screen.getByRole('table')).toBeInTheDocument();
    repo.dispose();
  });

  it('supports standalone Rentang Tanggal filtering and shows empty state with disabled Export CSV when 0 logs match', async () => {
    const user = userEvent.setup();
    const { repo } = await renderHistory('/history');

    await user.click(await screen.findByRole('button', { name: /Rentang Tanggal/i }));
    const startInput = screen.getByLabelText(/Tanggal Mulai/i);
    const endInput = screen.getByLabelText(/Tanggal Akhir/i);

    await user.clear(startInput);
    await user.type(startInput, '2020-01-01');
    await user.clear(endInput);
    await user.type(endInput, '2020-01-02');

    expect(await screen.findByText(/Belum ada Log Sensor pada rentang ini/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Export CSV/i })).toBeDisabled();
    repo.dispose();
  });

  it('TC-10: clicking Export CSV downloads a UTF-8 BOM CSV blob containing the filtered rows', async () => {
    const user = userEvent.setup();
    let capturedBlob: Blob | null = null;
    const createObjSpy = vi.fn((blob: Blob) => {
      capturedBlob = blob;
      return 'blob:mock-csv';
    });
    const revokeSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjSpy, writable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeSpy, writable: true });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const { repo } = await renderHistory('/history?batchId=batch_solid_001');

    const exportBtn = await screen.findByRole('button', { name: /Export CSV/i });
    await waitFor(() => expect(exportBtn).toBeEnabled());
    await user.click(exportBtn);

    expect(createObjSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(capturedBlob).not.toBeNull();

    const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(capturedBlob!);
    });
    const bytes = new Uint8Array(buffer);
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);

    const csvText = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
    expect(csvText.startsWith('\uFEFF')).toBe(true);
    expect(csvText).toContain('PDT-2026-001');
    expect(csvText).toContain('Waktu (WIB)');
    repo.dispose();
  });

  it('FR-06: provides selectable Nutrisi NPK (Padat) chart tab with ARIA tabpanel and ArrowRight keyboard navigation', async () => {
    const user = userEvent.setup();
    const { repo } = await renderHistory('/history?batchId=batch_solid_001');

    const solidTab = await screen.findByRole('tab', { name: /Pupuk Padat/i });
    const npkTab = screen.getByRole('tab', { name: /Nutrisi NPK \(Padat\)/i });
    expect(screen.getByRole('tabpanel')).toBeInTheDocument();

    solidTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(npkTab).toHaveFocus();
    expect(npkTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: /Perkembangan Kadar Nitrogen/i })).toBeInTheDocument();
    repo.dispose();
  });
});
