import { Plus, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { UpsertUserInput } from '../../services/repository/MonitoringRepository';
import type { DataSourceMode, UserProfile, UserRole } from '../../types/monitoring';

export interface UserManagementPanelProps {
  sectionNumber?: number;
  users: UserProfile[];
  currentUserUid: string | null;
  dataSourceMode: DataSourceMode;
  onUpsertUser: (input: UpsertUserInput) => Promise<void>;
  onToggleActive: (uid: string, active: boolean) => Promise<void>;
}

export function UserManagementPanel({
  sectionNumber = 4,
  users,
  currentUserUid,
  dataSourceMode,
  onUpsertUser,
  onToggleActive,
}: UserManagementPanelProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('operator');
  const [password, setPassword] = useState('operator123');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingUid, setTogglingUid] = useState<string | null>(null);

  const handleAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onUpsertUser({
        name: name.trim(),
        email: email.trim(),
        role,
        active: true,
        password: dataSourceMode === 'mock' ? password : undefined,
      });
      setName('');
      setEmail('');
      setRole('operator');
      setShowAddForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan akun pengguna.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (uid: string, nextActive: boolean) => {
    setError(null);
    setTogglingUid(uid);
    try {
      await onToggleActive(uid, nextActive);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status akun pengguna.');
    } finally {
      setTogglingUid(null);
    }
  };

  return (
    <section className="pro-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-brand-700" />
          <h2 className="text-base font-extrabold text-[#0F1F16]">
            {sectionNumber}. Kelola Akun Pengguna (RBAC)
          </h2>
        </div>

        {dataSourceMode === 'mock' && (
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-brand-700 px-3.5 text-xs font-extrabold text-white hover:bg-brand-800"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Akun</span>
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-800"
        >
          {error}
        </div>
      )}

      {showAddForm && dataSourceMode === 'mock' && (
        <form
          onSubmit={(e) => void handleAddSubmit(e)}
          className="mt-3.5 space-y-3 rounded-xl border border-brand-500/40 bg-brand-50/40 p-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="usr-name" className="block text-xs font-bold text-[#0F1F16]">
                Nama Lengkap
              </label>
              <input
                id="usr-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Operator TPST 2"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-surface-border bg-white px-3 text-xs"
              />
            </div>
            <div>
              <label htmlFor="usr-email" className="block text-xs font-bold text-[#0F1F16]">
                Email Akun
              </label>
              <input
                id="usr-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator2@tpst.id"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-surface-border bg-white px-3 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="usr-role" className="block text-xs font-bold text-[#0F1F16]">
                Peran Akses
              </label>
              <select
                id="usr-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-surface-border bg-white px-3 text-xs font-semibold"
              >
                <option value="operator">Operator TPST</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label htmlFor="usr-pass" className="block text-xs font-bold text-[#0F1F16]">
                Kata Sandi Demo
              </label>
              <input
                id="usr-pass"
                type="text"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-surface-border bg-white px-3 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-brand-700 px-4 text-xs font-bold text-white hover:bg-brand-800"
            >
              {saving ? 'Menyimpan...' : 'Simpan Akun'}
            </button>
          </div>
        </form>
      )}

      <div className="mt-4 space-y-2.5">
        {users.map((u) => {
          const isSelf = u.uid === currentUserUid;
          return (
            <div
              key={u.uid}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-border bg-surface-canvas/70 px-3.5 py-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#0F1F16]">
                  {u.name} · <span className="metric-value font-semibold">{u.email}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600">
                  Peran: {u.role === 'admin' ? 'Admin (Akses Penuh)' : 'Operator TPST'} · Status:{' '}
                  <strong className={u.active ? 'text-brand-700' : 'text-red-700'}>
                    {u.active ? 'Aktif' : 'Nonaktif'}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                disabled={isSelf || togglingUid === u.uid}
                onClick={() => void handleToggle(u.uid, !u.active)}
                className={`min-h-[44px] rounded-lg border px-3.5 text-xs font-bold transition-colors ${
                  u.active
                    ? 'border-slate-300 bg-white text-slate-700 hover:bg-red-50 hover:text-red-700'
                    : 'border-brand-600 bg-brand-50 text-brand-800 hover:bg-brand-100'
                } disabled:opacity-40`}
              >
                {isSelf ? 'Akun Anda' : u.active ? 'Nonaktifkan' : 'Aktifkan'}
              </button>
            </div>
          );
        })}
      </div>

      <p className="mt-4 rounded-xl border border-surface-border bg-surface-canvas px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-600">
        Catatan Arsitektur ADR-0001 (Mode Firebase Live): Pembuatan akun autentikasi baru dilakukan
        Admin melalui Firebase Console, lalu peran dan status aktifnya dikelola pada node{' '}
        <code className="metric-value">/users/&#123;uid&#125;</code>.
      </p>
    </section>
  );
}
