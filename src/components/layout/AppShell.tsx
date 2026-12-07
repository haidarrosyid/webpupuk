import {
  Activity,
  BookOpen,
  Boxes,
  Leaf,
  LineChart,
  LogOut,
  SlidersHorizontal,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { OperatorGuideModal } from '../common/OperatorGuideModal';
import { SimulationBanner } from './SimulationBanner';

interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: typeof Activity;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard Realtime', shortLabel: 'Dashboard', icon: Activity },
  { to: '/batches', label: 'Batch Produksi', shortLabel: 'Batch', icon: Boxes },
  { to: '/history', label: 'Riwayat & Laporan', shortLabel: 'Riwayat', icon: LineChart },
  {
    to: '/settings',
    label: 'Pengaturan Admin',
    shortLabel: 'Pengaturan',
    icon: SlidersHorizontal,
    adminOnly: true,
  },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [guideOpen, setGuideOpen] = useState(false);

  const isAdmin = user?.role === 'admin';
  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const operationalItems = visibleItems.filter((item) => !item.adminOnly);
  const adminItems = visibleItems.filter((item) => item.adminOnly);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-surface-canvas text-[#0F1F16]">
      {/* Desktop Deep Forest Sidebar */}
      <aside className="hidden w-[252px] shrink-0 flex-col bg-shell-bg text-emerald-50 lg:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 text-shell-bg">
            <Leaf className="h-5 w-5" strokeWidth={2.4} />
          </div>
          <div>
            <div className="text-sm font-extrabold tracking-tight text-white">TPST UNDIP</div>
            <div className="text-xs text-emerald-300/80">Fermentasi Organik</div>
          </div>
        </div>

        <nav aria-label="Navigasi utama" className="flex-1 space-y-5 px-3 py-3">
          <div>
            <div className="px-3 pb-1.5 text-xs font-semibold text-emerald-300/70">Operasional</div>
            <div className="space-y-1">
              {operationalItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                        isActive
                          ? 'bg-shell-active text-white shadow-inner'
                          : 'text-emerald-100/80 hover:bg-shell-surface hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>

          {adminItems.length > 0 && (
            <div className="border-t border-shell-border pt-4">
              <div className="px-3 pb-1.5 text-xs font-semibold text-emerald-300/70">
                Administrasi
              </div>
              <div className="space-y-1">
                {adminItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                          isActive
                            ? 'bg-shell-active text-white shadow-inner'
                            : 'text-emerald-100/80 hover:bg-shell-surface hover:text-white'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          )}
        </nav>

        <div className="space-y-3 p-4">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-shell-border bg-shell-surface px-3 py-2.5 text-xs font-semibold text-emerald-50 transition-colors hover:bg-shell-active"
          >
            <BookOpen className="h-4 w-4" />
            <span>Panduan Operator TPST</span>
          </button>

          {user && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-shell-border bg-shell-surface/80 p-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-500 text-xs font-extrabold text-shell-bg">
                  {getInitials(user.name)}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-white">{user.name}</div>
                  <div className="text-[11px] text-emerald-300/80">
                    {user.role === 'admin' ? 'Admin' : 'Operator TPST'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="min-h-[36px] shrink-0 rounded-lg border border-shell-border bg-shell-bg px-2.5 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-shell-active"
              >
                Keluar
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="flex items-center justify-between bg-shell-bg px-4 py-3 text-white lg:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-shell-bg">
              <Leaf className="h-4 w-4" strokeWidth={2.4} />
            </div>
            <div>
              <div className="text-sm font-extrabold leading-tight">TPST UNDIP</div>
              <div className="text-[11px] text-emerald-300/80">
                {user?.role === 'admin' ? 'Admin' : 'Operator TPST'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              aria-label="Panduan Operator TPST"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-shell-border bg-shell-surface text-emerald-100"
            >
              <BookOpen className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Keluar"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-shell-border bg-shell-surface text-emerald-100"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <SimulationBanner />

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-5 pb-24 lg:px-6 lg:py-6 lg:pb-8">
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Navigasi ponsel"
          className="fixed inset-x-0 bottom-0 z-30 flex items-stretch justify-around border-t border-surface-border bg-white px-2 py-1 shadow-lg lg:hidden"
        >
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex min-h-[52px] min-w-[64px] flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 py-1 text-[11px] font-semibold transition-colors ${
                    isActive ? 'text-brand-700' : 'text-slate-500 hover:text-slate-800'
                  }`
                }
              >
                <Icon className="h-5 w-5" />
                <span>{item.shortLabel}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <OperatorGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
