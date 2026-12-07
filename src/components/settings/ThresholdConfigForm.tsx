import { CheckCircle2, Save } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { SystemConfig } from '../../types/monitoring';

export interface ThresholdConfigFormProps {
  config: SystemConfig;
  onSave: (next: SystemConfig) => Promise<void>;
}

export function ThresholdConfigForm({ config, onSave }: ThresholdConfigFormProps) {
  const [moistureThreshold, setMoistureThreshold] = useState(String(config.moistureThreshold));
  const [phMin, setPhMin] = useState(String(config.phMin));
  const [phMax, setPhMax] = useState(String(config.phMax));
  const [tankEmptyDistanceCm, setTankEmptyDistanceCm] = useState(String(config.tankEmptyDistanceCm));
  const [tankFullDistanceCm, setTankFullDistanceCm] = useState(String(config.tankFullDistanceCm));
  const [tankCapacityLiters, setTankCapacityLiters] = useState(String(config.tankCapacityLiters));
  const [staleTimeoutSec, setStaleTimeoutSec] = useState(String(config.staleTimeoutSec));

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setMoistureThreshold(String(config.moistureThreshold));
    setPhMin(String(config.phMin));
    setPhMax(String(config.phMax));
    setTankEmptyDistanceCm(String(config.tankEmptyDistanceCm));
    setTankFullDistanceCm(String(config.tankFullDistanceCm));
    setTankCapacityLiters(String(config.tankCapacityLiters));
    setStaleTimeoutSec(String(config.staleTimeoutSec));
  }, [
    config.moistureThreshold,
    config.phMin,
    config.phMax,
    config.tankEmptyDistanceCm,
    config.tankFullDistanceCm,
    config.tankCapacityLiters,
    config.staleTimeoutSec,
  ]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);

    const next: SystemConfig = {
      moistureThreshold: Number(moistureThreshold),
      phMin: Number(phMin),
      phMax: Number(phMax),
      tankEmptyDistanceCm: Number(tankEmptyDistanceCm),
      tankFullDistanceCm: Number(tankFullDistanceCm),
      tankCapacityLiters: Number(tankCapacityLiters),
      staleTimeoutSec: Number(staleTimeoutSec),
    };

    if (!Number.isFinite(next.moistureThreshold) || next.moistureThreshold < 0 || next.moistureThreshold > 100) {
      setError('Ambang Batas Kelembapan harus berada antara 0% hingga 100%.');
      return;
    }
    if (
      !Number.isFinite(next.phMin) ||
      !Number.isFinite(next.phMax) ||
      next.phMin < 0 ||
      next.phMax > 14 ||
      next.phMin >= next.phMax
    ) {
      setError('Rentang pH harus antara 0 hingga 14 dengan pH Minimum lebih kecil dari pH Maksimum.');
      return;
    }
    if (!Number.isFinite(next.tankFullDistanceCm) || next.tankFullDistanceCm < 0) {
      setError('Jarak tangki penuh (blind zone) tidak boleh negatif.');
      return;
    }
    if (
      !Number.isFinite(next.tankEmptyDistanceCm) ||
      next.tankEmptyDistanceCm <= next.tankFullDistanceCm
    ) {
      setError('Jarak tangki kosong harus lebih besar dari jarak tangki penuh (blind zone).');
      return;
    }
    if (!Number.isFinite(next.tankCapacityLiters) || next.tankCapacityLiters <= 0) {
      setError('Kapasitas tangki harus lebih dari 0 liter.');
      return;
    }
    if (!Number.isFinite(next.staleTimeoutSec) || next.staleTimeoutSec < 10) {
      setError('Batas timeout offline/usang minimal 10 detik.');
      return;
    }

    setSaving(true);
    try {
      await onSave(next);
      setSavedMsg('Konfigurasi berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="pro-card p-5">
      <h2 className="text-base font-extrabold text-[#0F1F16]">
        1. Ambang Batas &amp; Dimensi Tangki (JSN-SR04T)
      </h2>

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
        >
          {error}
        </div>
      )}

      {savedMsg && (
        <div
          role="status"
          className="mt-3 flex items-center gap-2 rounded-xl border border-brand-500/40 bg-brand-50 px-3.5 py-2.5 text-xs font-semibold text-brand-800"
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>{savedMsg}</span>
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
        <div>
          <label htmlFor="cfg-moisture" className="block text-xs font-bold text-[#0F1F16]">
            Ambang Batas Kelembapan Pupuk Padat (%)
          </label>
          <p className="mt-0.5 text-[11px] text-slate-600">
            Default operasional 50% (dapat disesuaikan ke 5% bila mengikuti kalibrasi awal alat).
          </p>
          <input
            id="cfg-moisture"
            type="number"
            step="0.5"
            value={moistureThreshold}
            onChange={(e) => setMoistureThreshold(e.target.value)}
            className="metric-value mt-1.5 min-h-[44px] w-full rounded-xl border border-surface-border bg-surface-canvas/60 px-3 text-sm focus:bg-white"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="cfg-ph-min" className="block text-xs font-bold text-[#0F1F16]">
              pH Minimum (Asam)
            </label>
            <input
              id="cfg-ph-min"
              type="number"
              step="0.1"
              value={phMin}
              onChange={(e) => setPhMin(e.target.value)}
              className="metric-value mt-1 min-h-[44px] w-full rounded-xl border border-surface-border bg-surface-canvas/60 px-3 text-sm focus:bg-white"
            />
          </div>
          <div>
            <label htmlFor="cfg-ph-max" className="block text-xs font-bold text-[#0F1F16]">
              pH Maksimum (Basa)
            </label>
            <input
              id="cfg-ph-max"
              type="number"
              step="0.1"
              value={phMax}
              onChange={(e) => setPhMax(e.target.value)}
              className="metric-value mt-1 min-h-[44px] w-full rounded-xl border border-surface-border bg-surface-canvas/60 px-3 text-sm focus:bg-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="cfg-tank-empty" className="block text-xs font-bold text-[#0F1F16]">
              Jarak Tangki Kosong (cm)
            </label>
            <input
              id="cfg-tank-empty"
              type="number"
              step="1"
              value={tankEmptyDistanceCm}
              onChange={(e) => setTankEmptyDistanceCm(e.target.value)}
              className="metric-value mt-1 min-h-[44px] w-full rounded-xl border border-surface-border bg-surface-canvas/60 px-3 text-sm focus:bg-white"
            />
          </div>
          <div>
            <label htmlFor="cfg-tank-full" className="block text-xs font-bold text-[#0F1F16]">
              Jarak Tangki Penuh / Blind Zone (cm)
            </label>
            <input
              id="cfg-tank-full"
              type="number"
              step="1"
              value={tankFullDistanceCm}
              onChange={(e) => setTankFullDistanceCm(e.target.value)}
              className="metric-value mt-1 min-h-[44px] w-full rounded-xl border border-surface-border bg-surface-canvas/60 px-3 text-sm focus:bg-white"
            />
          </div>
          <div>
            <label htmlFor="cfg-tank-cap" className="block text-xs font-bold text-[#0F1F16]">
              Kapasitas Tangki (Liter)
            </label>
            <input
              id="cfg-tank-cap"
              type="number"
              step="1"
              value={tankCapacityLiters}
              onChange={(e) => setTankCapacityLiters(e.target.value)}
              className="metric-value mt-1 min-h-[44px] w-full rounded-xl border border-surface-border bg-surface-canvas/60 px-3 text-sm focus:bg-white"
            />
          </div>
        </div>

        <div>
          <label htmlFor="cfg-stale" className="block text-xs font-bold text-[#0F1F16]">
            Batas Timeout Perangkat Offline / Pembacaan Usang (detik)
          </label>
          <input
            id="cfg-stale"
            type="number"
            step="5"
            min="10"
            value={staleTimeoutSec}
            onChange={(e) => setStaleTimeoutSec(e.target.value)}
            className="metric-value mt-1 min-h-[44px] w-full rounded-xl border border-surface-border bg-surface-canvas/60 px-3 text-sm focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-brand-700 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-brand-800 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Konfigurasi Ambang'}</span>
          </button>
          <span className="text-[11px] text-slate-500">
            Validasi otomatis: Kosong &gt; Penuh, pH Min &lt; Max
          </span>
        </div>
      </form>
    </section>
  );
}
