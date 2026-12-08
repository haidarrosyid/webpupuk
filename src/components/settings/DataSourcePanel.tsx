import { Database, Lock, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { ConfirmModal } from '../common/ConfirmModal';

export interface DataSourcePanelProps {
  sectionNumber?: number;
}

export function DataSourcePanel({ sectionNumber = 3 }: DataSourcePanelProps) {
  const {
    dataSourceMode,
    isProductionLocked,
    firebaseReady,
    missingFirebaseEnvKeys,
    repository,
    switchDataSource,
  } = useAuth();
  const navigate = useNavigate();

  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSwitch = async (target: 'mock' | 'firebase') => {
    if (target === dataSourceMode) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setSwitching(true);
    try {
      await switchDataSource(target);
      navigate('/login', { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengganti sumber data.');
    } finally {
      setSwitching(false);
    }
  };

  const handleConfirmReset = async () => {
    if (!repository.resetSimulationData || resetting) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setResetting(true);
    try {
      await repository.resetSimulationData();
      setResetOpen(false);
      setStatusMsg('Data simulasi berhasil dikembalikan ke kondisi awal.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mereset data simulasi.');
      setResetOpen(false);
    } finally {
      setResetting(false);
    }
  };

  return (
    <section className="pro-card p-5">
      <div className="flex items-center gap-2">
        <Database className="h-4 w-4 text-brand-700" aria-hidden="true" />
        <h2 className="text-base font-extrabold text-[#0F1F16]">
          {sectionNumber}. Sumber Data Adapter (Mock &lt;-&gt; Firebase Live)
        </h2>
      </div>

      <div
        className={`mt-4 rounded-xl border p-3.5 text-xs ${
          dataSourceMode === 'mock'
            ? 'border-amber-300 bg-amber-50 text-amber-950'
            : 'border-brand-500/40 bg-brand-50 text-brand-800'
        }`}
      >
        <div className="font-extrabold">
          Aktif Sekarang:{' '}
          {dataSourceMode === 'mock'
            ? 'MODE SIMULASI (localStorage)'
            : 'FIREBASE LIVE (RTDB + Auth)'}
        </div>
        {isProductionLocked ? (
          <p className="mt-1 flex items-center gap-1.5 font-medium">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Build produksi terkunci ke Firebase Live (VITE_DATA_SOURCE=firebase). Saklar Mode
              Simulasi dan tombol reset dinonaktifkan.
            </span>
          </p>
        ) : !firebaseReady ? (
          <div className="mt-1.5">
            <p className="font-medium">
              Kredensial Firebase belum lengkap sehingga tombol Firebase Live dinonaktifkan.
              Variabel .env yang masih kosong:
            </p>
            <ul className="metric-value mt-1.5 list-disc space-y-0.5 pl-4 text-[11px]">
              {missingFirebaseEnvKeys.map((key) => (
                <li key={key}>{key}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="mt-1 font-medium">
            Seluruh kredensial Firebase siap. Berpindah sumber data akan menghentikan listener aktif
            dan mengarahkan ulang ke halaman Login.
          </p>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-amber-400 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950"
        >
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div
          role="status"
          className="mt-3 rounded-xl border border-brand-500/40 bg-brand-50 px-3.5 py-2 text-xs font-semibold text-brand-800"
        >
          {statusMsg}
        </div>
      )}

      {!isProductionLocked && (
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={switching || dataSourceMode === 'mock'}
              onClick={() => void handleSwitch('mock')}
              className={`min-h-[44px] rounded-xl px-4 text-xs font-extrabold transition-colors ${
                dataSourceMode === 'mock'
                  ? 'bg-brand-700 text-white'
                  : 'border border-surface-input bg-white text-slate-700 hover:bg-surface-canvas active:bg-slate-100'
              }`}
            >
              {dataSourceMode === 'mock' ? 'Mode Simulasi (Aktif)' : 'Pindah ke Mode Simulasi'}
            </button>

            <button
              type="button"
              disabled={switching || !firebaseReady || dataSourceMode === 'firebase'}
              onClick={() => void handleSwitch('firebase')}
              className={`min-h-[44px] rounded-xl px-4 text-xs font-extrabold transition-colors ${
                dataSourceMode === 'firebase'
                  ? 'bg-brand-700 text-white'
                  : 'border border-surface-input bg-white text-slate-700 hover:bg-brand-50 active:bg-brand-100 disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600'
              }`}
            >
              {dataSourceMode === 'firebase'
                ? 'Firebase Live (Aktif)'
                : firebaseReady
                  ? 'Pindah ke Firebase Live'
                  : 'Firebase Live (Isi .env Dulu)'}
            </button>
          </div>

          {dataSourceMode === 'mock' && repository.resetSimulationData && (
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-2 border-amber-600 bg-white px-4 text-xs font-extrabold text-amber-900 transition-colors hover:bg-amber-50 active:bg-amber-100"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset Data Simulasi ke Awal</span>
            </button>
          )}
        </div>
      )}

      <ConfirmModal
        open={resetOpen}
        title="Reset Data Simulasi ke Kondisi Awal?"
        description="Seluruh perubahan Batch Produksi, Catatan Batch, Log Sensor simulasi, dan akun demo lokal di localStorage akan dikembalikan ke data awal."
        confirmLabel="Ya, Reset Data Simulasi"
        variant="warning"
        loading={resetting}
        onConfirm={() => void handleConfirmReset()}
        onCancel={() => {
          if (!resetting) setResetOpen(false);
        }}
      />
    </section>
  );
}
