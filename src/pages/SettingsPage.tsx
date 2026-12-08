import { DataSourcePanel } from '../components/settings/DataSourcePanel';
import { SimulatorControlPanel } from '../components/settings/SimulatorControlPanel';
import { ThresholdConfigForm } from '../components/settings/ThresholdConfigForm';
import { UserManagementPanel } from '../components/settings/UserManagementPanel';
import { useAuth } from '../contexts/AuthContext';
import { useMonitoring } from '../contexts/MonitoringContext';

export function SettingsPage() {
  const { user, dataSourceMode, isProductionLocked, repository } = useAuth();
  const { config, users, usersLoading } = useMonitoring();

  const showSimulator =
    dataSourceMode === 'mock' && !isProductionLocked && Boolean(repository.triggerSimulationScenario);

  return (
    <div className="space-y-4">
      <header className="pro-card p-5">
        <h1 className="text-xl font-extrabold text-[#0F1F16] sm:text-2xl">
          Pengaturan Sistem &amp; Kalibrasi Admin
        </h1>
        <p className="mt-1 text-xs text-slate-600 sm:text-sm">
          Akses khusus Admin (RBAC) · Konfigurasi Ambang Batas, dimensi tangki JSN-SR04T, sumber
          data, dan akun pengguna
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ThresholdConfigForm
          config={config}
          onSave={(next) => repository.updateConfig(next)}
        />

        {showSimulator && repository.triggerSimulationScenario ? (
          <SimulatorControlPanel
            config={config}
            onTriggerScenario={(scenario) => repository.triggerSimulationScenario!(scenario)}
          />
        ) : (
          <DataSourcePanel sectionNumber={2} />
        )}

        {showSimulator && <DataSourcePanel sectionNumber={3} />}

        <UserManagementPanel
          sectionNumber={showSimulator ? 4 : 3}
          users={users}
          loading={usersLoading}
          currentUserUid={user?.uid ?? null}
          dataSourceMode={dataSourceMode}
          onUpsertUser={async (input) => {
            await repository.upsertUser(input);
          }}
          onToggleActive={async (uid, active) => {
            await repository.toggleUserActive(uid, active);
          }}
        />
      </div>
    </div>
  );
}
