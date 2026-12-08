import { Plus, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { UpsertUserInput } from '../../services/repository/MonitoringRepository';
import type { DataSourceMode, UserProfile, UserRole } from '../../types/monitoring';

export interface UserManagementPanelProps {
  sectionNumber?: number;
  users: UserProfile[];
  loading?: boolean;
  currentUserUid: string | null;
  dataSourceMode: DataSourceMode;
  onUpsertUser: (input: UpsertUserInput) => Promise<void>;
  onToggleActive: (uid: string, active: boolean) => Promise<void>;
}

export function UserManagementPanel({
  sectionNumber = 4,
  users,
  loading = false,
  currentUserUid,
  dataSourceMode,
  onUpsertUser,
  onToggleActive,
}: UserManagementPanelProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [uidInput, setUidInput] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('operator');
  const [password, setPassword] = useState('operator123');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const isFirebaseLive = dataSourceMode === 'firebase';

  const handleAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isFirebaseLive && !uidInput.trim()) {
      setError('Firebase Auth UID wajib diisi untuk mendaftarkan peran di /users/{uid}.');
      return;
    }

    setSaving(true);
    try {
      await onUpsertUser({
        uid: isFirebaseLive ? uidInput.trim() : undefined,
        name: name.trim(),
        email: email.trim(),
        role,
        active: true,
        password: isFirebaseLive ? undefined : password,
      });
      setUidInput('');
      setName('');
      setEmail('');
      setRole('operator');
      setPassword('operator123');
      setShowAddForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan akun pengguna.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (uid: string, nextActive: boolean) => {
    setError(null);
    setBusyUid(uid);
    try {
      await onToggleActive(uid, nextActive);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status akun pengguna.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleRoleChange = async (targetUser: UserProfile, nextRole: UserRole) => {
    if (targetUser.role === nextRole) return;
    setError(null);
    setBusyUid(targetUser.uid);
    try {
      await onUpsertUser({
        uid: targetUser.uid,
        name: targetUser.name,
        email: targetUser.email,
        role: nextRole,
        active: targetUser.active,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah peran akun pengguna.');
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <section className="pro-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-brand-700" aria-hidden="true" />
          <h2 className="text-base font-extrabold text-[#0F1F16]">
            {sectionNumber}. Kelola Akun Pengguna (RBAC)
          </h2>
        </div>

        <button
          type="button"
          aria-expanded={showAddForm}
          onClick={() => {
            setError(null);
            setShowAddForm((prev) => !prev);
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-brand-700 px-3.5 text-xs font-extrabold text-white transition-colors hover:bg-brand-800 active:bg-shell-bg"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isFirebaseLive ? 'Daftarkan UID' : 'Tambah Akun'}</span>
        </button>
      </div>

      {error && (
        <div
          id="user-mgmt-error"
          role="alert"
          className="mt-3 rounded-xl border border-amber-400 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950"
        >
          {error}
        </div>
      )}

      {showAddForm && (
        <form
          noValidate
          onSubmit={(e) => void handleAddSubmit(e)}
          className="mt-3.5 space-y-3 rounded-xl border border-brand-500/40 bg-brand-50/40 p-4"
        >
          {isFirebaseLive && (
            <div>
              <label htmlFor="usr-uid" className="block text-xs font-bold text-[#0F1F16]">
                Firebase Auth UID
              </label>
              <input
                id="usr-uid"
                type="text"
                required
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'user-mgmt-error' : undefined}
                value={uidInput}
                onChange={(e) => setUidInput(e.target.value)}
                placeholder="Salin UID dari Firebase Console > Authentication"
                className="metric-value mt-1 min-h-[44px] w-full rounded-xl border border-surface-input bg-white px-3 text-xs"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="usr-name" className="block text-xs font-bold text-[#0F1F16]">
                Nama Lengkap
              </label>
              <input
                id="usr-name"
                type="text"
                required
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'user-mgmt-error' : undefined}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Operator TPST 2"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-surface-input bg-white px-3 text-xs"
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
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'user-mgmt-error' : undefined}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator2@tpst.id"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-surface-input bg-white px-3 text-xs"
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
                className="mt-1 min-h-[44px] w-full rounded-xl border border-surface-input bg-white px-3 text-xs font-semibold"
              >
                <option value="operator">Operator TPST</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            {!isFirebaseLive && (
              <div>
                <label htmlFor="usr-pass" className="block text-xs font-bold text-[#0F1F16]">
                  Kata Sandi Demo
                </label>
                <input
                  id="usr-pass"
                  type="text"
                  required
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'user-mgmt-error' : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-surface-input bg-white px-3 text-xs"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => setShowAddForm(false)}
              className="min-h-[44px] rounded-xl border border-surface-input bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:bg-slate-100 disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-brand-700 px-4 text-xs font-bold text-white hover:bg-brand-800 active:bg-shell-bg disabled:border disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600"
            >
              {saving ? 'Menyimpan...' : isFirebaseLive ? 'Simpan Profil UID' : 'Simpan Akun'}
            </button>
          </div>
        </form>
      )}

      <div className="mt-4 space-y-2.5">
        {loading ? (
          <div
            role="status"
            className="rounded-xl border border-surface-border bg-surface-canvas p-5 text-center text-xs font-semibold text-slate-700"
          >
            Memuat daftar profil pengguna...
          </div>
        ) : users.length === 0 ? (
          <div className="rounded-xl border border-dashed border-surface-input bg-surface-canvas p-5 text-center">
            <p className="text-xs font-semibold text-slate-700">
              Belum ada profil pengguna terdaftar di node /users.
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Klik tombol &quot;{isFirebaseLive ? 'Daftarkan UID' : 'Tambah Akun'}&quot; di atas
              untuk menambahkan akun Operator TPST atau Admin.
            </p>
          </div>
        ) : (
          users.map((u) => {
            const isSelf = u.uid === currentUserUid;
            const isBusy = busyUid === u.uid;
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
                    <strong className={u.active ? 'text-brand-700' : 'text-amber-800'}>
                      {u.active ? 'Aktif' : 'Nonaktif'}
                    </strong>
                    {isFirebaseLive && (
                      <span className="metric-value ml-2 text-[11px] text-slate-600">
                        UID: {u.uid}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Peran ${u.name}`}
                    value={u.role}
                    disabled={isSelf || isBusy}
                    onChange={(e) => void handleRoleChange(u, e.target.value as UserRole)}
                    className="min-h-[44px] rounded-lg border border-surface-input bg-white px-2.5 text-xs font-bold text-slate-700 disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600"
                  >
                    <option value="operator">Operator TPST</option>
                    <option value="admin">Admin</option>
                  </select>

                  <button
                    type="button"
                    disabled={isSelf || isBusy}
                    onClick={() => void handleToggle(u.uid, !u.active)}
                    className={`min-h-[44px] rounded-lg border px-3.5 text-xs font-bold transition-colors ${
                      u.active
                        ? 'border-surface-input bg-white text-slate-700 hover:bg-amber-50 hover:text-amber-900 active:bg-amber-100'
                        : 'border-brand-700 bg-brand-50 text-brand-800 hover:bg-brand-100 active:bg-brand-100'
                    } disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600`}
                  >
                    {isSelf ? 'Akun Anda' : u.active ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <p className="mt-4 rounded-xl border border-surface-border bg-surface-canvas px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-600">
        Catatan Arsitektur ADR-0001 (Mode Firebase Live): Pembuatan akun autentikasi baru dilakukan
        Admin melalui Firebase Console, lalu peran dan status aktifnya dikelola melalui formulir
        Daftarkan UID pada node <code className="metric-value">/users/&#123;uid&#125;</code>.
      </p>
    </section>
  );
}
