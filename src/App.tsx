import { Component, useEffect, type ErrorInfo, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { MonitoringProvider } from './contexts/MonitoringContext';
import { BatchesPage } from './pages/BatchesPage';
import { DashboardPage } from './pages/DashboardPage';
import { HistoryPage } from './pages/HistoryPage';
import { LoginPage } from './pages/LoginPage';
import { SettingsPage } from './pages/SettingsPage';

const ROUTE_TITLES: Record<string, string> = {
  '/login': 'Masuk - Monitoring Fermentasi Pupuk Organik TPST UNDIP',
  '/': 'Dashboard Operasional - TPST UNDIP',
  '/batches': 'Batch Produksi Paralel - TPST UNDIP',
  '/history': 'Riwayat Log Sensor & Export CSV - TPST UNDIP',
  '/settings': 'Pengaturan Admin & Kalibrasi - TPST UNDIP',
};

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error.message || 'Terjadi kesalahan tak terduga pada tampilan aplikasi.',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Handled gracefully by fallback UI without leaking sensitive details.
  }

  render() {
    if (this.state.hasError) {
      return (
        <main
          role="alert"
          className="flex min-h-screen items-center justify-center bg-surface-canvas p-4"
        >
          <div className="pro-card w-full max-w-md border-2 border-red-600 p-6 text-center">
            <h1 className="text-lg font-extrabold text-red-900">
              Terjadi Gangguan Tampilan Dashboard
            </h1>
            <p className="mt-2 text-sm text-slate-700">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 min-h-[44px] rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-800 active:bg-shell-bg"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

function RouteTitleSync() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title =
      ROUTE_TITLES[pathname] ?? 'Monitoring Fermentasi Pupuk Organik - TPST UNDIP';
  }, [pathname]);
  return null;
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, authLoading } = useAuth();
  if (authLoading) {
    return (
      <main
        role="status"
        aria-live="polite"
        className="flex min-h-screen items-center justify-center bg-surface-canvas text-sm font-semibold text-slate-600"
      >
        Memuat sesi TPST...
      </main>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <AppShell>{children}</AppShell>;
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <AppErrorBoundary>
      <RouteTitleSync />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <RequireAuth>
              <DashboardPage />
            </RequireAuth>
          }
        />
        <Route
          path="/batches"
          element={
            <RequireAuth>
              <BatchesPage />
            </RequireAuth>
          }
        />
        <Route
          path="/history"
          element={
            <RequireAuth>
              <HistoryPage />
            </RequireAuth>
          }
        />
        <Route
          path="/settings"
          element={
            <RequireAuth>
              <RequireAdmin>
                <SettingsPage />
              </RequireAdmin>
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppErrorBoundary>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <MonitoringProvider>
          <AppRoutes />
        </MonitoringProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
