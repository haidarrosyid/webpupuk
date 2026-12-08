import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '../../contexts/AuthContext';
import { MonitoringProvider } from '../../contexts/MonitoringContext';
import { BatchesPage } from '../../pages/BatchesPage';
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

async function renderBatches() {
  const repo = new MockMonitoringRepository({
    storage: createMemoryStorage(),
    commandAckDelayMs: 10,
    heartbeatIntervalMs: 0,
  });
  await repo.login('operator@tpst.id', 'operator123');

  const utils = render(
    <MemoryRouter initialEntries={['/batches']}>
      <AuthProvider initialRepository={repo}>
        <MonitoringProvider>
          <Routes>
            <Route path="/batches" element={<BatchesPage />} />
            <Route path="/history" element={<div>History Route Loaded</div>} />
          </Routes>
        </MonitoringProvider>
      </AuthProvider>
    </MemoryRouter>,
  );

  return { repo, ...utils };
}

describe('BatchesPage', () => {
  it('renders parallel active Pupuk Padat and Pupuk Cair cards and prevents starting a second active batch of same type', async () => {
    const { repo } = await renderBatches();

    expect(await screen.findByText('PDT-2026-001')).toBeInTheDocument();
    expect(screen.getByText('CIR-2026-001')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mulai Batch Pupuk Padat/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mulai Batch Pupuk Cair/i })).not.toBeInTheDocument();
    repo.dispose();
  });

  it('adds Catatan Batch to an active batch while keeping inputAmount locked (all-in / all-out)', async () => {
    const user = userEvent.setup();
    const { repo } = await renderBatches();

    const solidCard = (await screen.findByText('PDT-2026-001')).closest('article')!;
    expect(within(solidCard).getByText(/85 kg/i)).toBeInTheDocument();
    expect(within(solidCard).queryByLabelText(/Jumlah Bahan Masuk/i)).not.toBeInTheDocument();

    const noteInput = within(solidCard).getByLabelText(/Tambah Catatan Batch Pupuk Padat/i);
    await user.type(noteInput, 'Aroma semakin matang, suhu 36.4 C');
    await user.click(within(solidCard).getByRole('button', { name: /\+ Tambah/i }));

    expect(await within(solidCard).findByText(/Aroma semakin matang, suhu 36\.4 C/i)).toBeInTheDocument();
    expect(within(solidCard).getByText(/85 kg/i)).toBeInTheDocument();
    repo.dispose();
  });

  it('harvests active batch via HarvestModal, moves it to archive, and unlocks Mulai Batch Pupuk Padat', async () => {
    const user = userEvent.setup();
    const { repo } = await renderBatches();

    const solidCard = (await screen.findByText('PDT-2026-001')).closest('article')!;
    const harvestOpener = within(solidCard).getByRole('button', {
      name: /Selesaikan & Catat Hasil Panen/i,
    });
    await user.click(harvestOpener);

    const dialog = await screen.findByRole('dialog');
    const yieldInput = within(dialog).getByLabelText(/Jumlah Hasil Panen/i);
    expect(yieldInput).toHaveFocus();

    // Escape closes HarvestModal and restores focus to opener
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(harvestOpener).toHaveFocus();

    await user.click(harvestOpener);
    const dialog2 = await screen.findByRole('dialog');
    const yieldInput2 = within(dialog2).getByLabelText(/Jumlah Hasil Panen/i);
    await user.clear(yieldInput2);
    await user.type(yieldInput2, '58');
    await user.click(within(dialog2).getByRole('button', { name: /Simpan Hasil Panen/i }));

    expect(await screen.findByRole('button', { name: /Mulai Batch Pupuk Padat/i })).toBeInTheDocument();

    // Start a brand-new Pupuk Padat batch cleanly
    await user.click(screen.getByRole('button', { name: /Mulai Batch Pupuk Padat/i }));
    const createDialog = await screen.findByRole('dialog');
    await user.type(within(createDialog).getByLabelText(/Deskripsi Bahan Masuk/i), 'Daun kering UNDIP + EM4');
    await user.type(within(createDialog).getByLabelText(/Jumlah Bahan Masuk/i), '95');
    await user.click(within(createDialog).getByRole('button', { name: /Mulai Batch Baru/i }));

    expect(await screen.findByText(/95 kg/i)).toBeInTheDocument();
    repo.dispose();
  });

  it('provides archive deep-link to /history?batchId=<id>', async () => {
    const { repo } = await renderBatches();

    const links = await screen.findAllByRole('link', { name: /Lihat Riwayat & Export/i });
    expect(links.length).toBeGreaterThanOrEqual(2);
    expect(links[0]).toHaveAttribute('href', '/history?batchId=batch_solid_000');
    repo.dispose();
  });

  it('uses Konfirmasi Tindakan (not Konfirmasi Pengaman) on cancel batch modal and renders "-" (never NaN%) for cancelled batch yield', async () => {
    const user = userEvent.setup();
    const { repo } = await renderBatches();

    const solidCard = (await screen.findByText('PDT-2026-001')).closest('article')!;
    await user.click(within(solidCard).getByRole('button', { name: /Batalkan/i }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Konfirmasi Tindakan');
    expect(dialog).not.toHaveTextContent('Konfirmasi Pengaman');

    const reasonInput = within(dialog).getByLabelText(/Alasan Pembatalan/i);
    await user.type(reasonInput, 'Kontaminasi plastik tercampur');
    await user.click(within(dialog).getByRole('button', { name: /Ya, Batalkan Batch/i }));

    const table = await screen.findByRole('table');
    expect(within(table).getByText('DIBATALKAN')).toBeInTheDocument();
    expect(table.textContent).not.toContain('NaN');
    expect(table.textContent).not.toContain('undefined');
    repo.dispose();
  });
});
