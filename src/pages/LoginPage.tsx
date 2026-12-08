import { AlertCircle, CheckCircle2, Leaf, Lock, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export function LoginPage() {
  const { user, dataSourceMode, isProductionLocked, login, switchDataSource } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [switchingMode, setSwitchingMode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const showDemoQuickFill = dataSourceMode === 'mock' && !isProductionLocked;
  const showBackToSimulation = dataSourceMode === 'firebase' && !isProductionLocked;

  const handleBackToSimulation = async () => {
    setError(null);
    setSwitchingMode(true);
    try {
      await switchDataSource('mock');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal kembali ke Mode Simulasi.');
    } finally {
      setSwitchingMode(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Email pengguna dan kata sandi wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  };

  return (
    <main className="flex min-h-screen flex-col bg-surface-canvas lg:flex-row">
      {/* Left Brand Hero (Deep Forest) */}
      <section
        data-dark-surface="true"
        className="flex flex-col justify-between bg-shell-bg px-6 py-8 text-white lg:w-[46%] lg:px-14 lg:py-12"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-500 text-shell-bg">
            <Leaf className="h-6 w-6" strokeWidth={2.4} aria-hidden="true" />
          </div>
          <div>
            <div className="text-sm font-bold text-brand-500">TPST Universitas Diponegoro</div>
            <div className="text-xs text-emerald-100/80">
              Sistem Monitoring &amp; Kontrol Fermentasi
            </div>
          </div>
        </div>

        <div className="my-8 lg:my-0">
          <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-white lg:text-4xl">
            Kendali Realtime Pupuk Organik Padat &amp; Cair dalam Satu Layar.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-emerald-100/80 lg:text-base">
            Pantau sensor NPK 6-in-1, pH, TDS, ultrasonik JSN-SR04T, dan daya PZEM-004T secara
            langsung dari lapangan TPST dengan pengaman aktuator berlapis.
          </p>

          <ul className="mt-7 hidden space-y-3 lg:block">
            {[
              'Monitoring realtime & Baca Sensor Manual (ESP32 + Firebase)',
              'Kontrol aman: Konfirmasi Pengaman Motor Pencacah & Emergency Stop atomik',
              'Manajemen Batch Produksi paralel (Pupuk Padat & Pupuk Cair) + Export CSV Excel',
            ].map((item) => (
              <li
                key={item}
                className="flex items-center gap-3 rounded-xl border border-shell-border bg-shell-surface/70 px-4 py-3 text-sm text-emerald-50"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-500" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="hidden text-xs text-emerald-200/70 lg:block">
          Tugas Akhir Teknik Elektro UNDIP · Muchammad Haidar Rosyid &amp; Haryo Tejo Baskoro
        </p>
      </section>

      {/* Right Login Card */}
      <section className="flex flex-1 items-center justify-center px-4 py-8 lg:px-12">
        <div className="pro-card w-full max-w-md p-6 sm:p-8">
          <h2 className="text-2xl font-extrabold text-[#0F1F16]">Masuk ke Akun TPST</h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Gunakan akun Operator TPST atau Admin untuk mengakses kontrol mesin.
          </p>

          {error && (
            <div
              id="login-error"
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-400 bg-amber-50 px-3.5 py-3 text-sm font-medium text-amber-950"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form noValidate onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-semibold text-[#0F1F16]">
                Email Pengguna
              </label>
              <div className="relative mt-1.5">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600"
                  aria-hidden="true"
                />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'login-error' : undefined}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@tpst.id"
                  className="min-h-[46px] w-full rounded-xl border border-surface-input bg-white pl-10 pr-3.5 text-sm text-[#0F1F16] focus:border-brand-700"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-[#0F1F16]"
              >
                Kata Sandi
              </label>
              <div className="relative mt-1.5">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'login-error' : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="min-h-[46px] w-full rounded-xl border border-surface-input bg-white pl-10 pr-3.5 text-sm text-[#0F1F16] focus:border-brand-700"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] w-full rounded-xl bg-brand-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-800 active:bg-shell-bg disabled:bg-slate-300 disabled:text-slate-600"
            >
              {submitting ? 'Memeriksa akun...' : 'Masuk ke Dashboard'}
            </button>
          </form>

          {showDemoQuickFill && (
            <div className="mt-6 rounded-xl border border-amber-300 bg-amber-50/80 p-4">
              <div className="text-xs font-bold text-amber-950">
                Mode Simulasi: Isi cepat akun demo
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => fillDemo('admin@tpst.id', 'admin123')}
                  className="min-h-[44px] rounded-xl border border-amber-500 bg-white px-3 py-2 text-xs font-bold text-amber-950 transition-colors hover:bg-amber-100/70 active:bg-amber-100"
                >
                  Admin (Akses Penuh)
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('operator@tpst.id', 'operator123')}
                  className="min-h-[44px] rounded-xl border border-amber-500 bg-white px-3 py-2 text-xs font-bold text-amber-950 transition-colors hover:bg-amber-100/70 active:bg-amber-100"
                >
                  Operator TPST
                </button>
              </div>
              <p className="mt-2.5 text-[11px] text-amber-900">
                Panel ini otomatis tersembunyi pada build produksi (VITE_DATA_SOURCE=firebase).
              </p>
            </div>
          )}

          {showBackToSimulation && (
            <div className="mt-6 rounded-xl border border-hydro-200 bg-hydro-50/80 p-4">
              <div className="text-xs font-bold text-hydro-900">
                Sumber Data Aktif: Firebase Live
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-700">
                Masuk menggunakan akun Firebase Authentication yang terdaftar pada node{' '}
                <code className="font-mono text-[11px] font-semibold">/users/{'{uid}'}</code>, atau
                kembali ke Mode Simulasi lokal untuk pengujian demo.
              </p>
              <button
                type="button"
                disabled={switchingMode}
                onClick={() => void handleBackToSimulation()}
                className="mt-3 min-h-[44px] w-full rounded-xl border border-hydro-700 bg-white px-3 py-2 text-xs font-bold text-hydro-900 transition-colors hover:bg-hydro-100 active:bg-hydro-200 disabled:opacity-60"
              >
                {switchingMode ? 'Mengalihkan ke Mode Simulasi...' : 'Kembali ke Mode Simulasi'}
              </button>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
