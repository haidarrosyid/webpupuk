# Website Monitoring & Kontrol Fermentasi Pupuk Organik TPST — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membangun aplikasi web dashboard SPA monitoring realtime, kontrol aktuator aman, manajemen **Batch Produksi** paralel (**Pupuk Padat** & **Pupuk Cair**), grafik tren historis, export CSV Excel-ready, dan pengaturan **Admin** berbasis Data Adapter (`Mock` ↔ `Firebase Live`) untuk TPST UNDIP.

**Architecture:** Client-side SPA (React + Vite + TypeScript + Tailwind CSS + Recharts) tanpa backend server custom ([ADR-0001](../../adr/0001-spa-firebase-adapter-without-backend.md)). Seluruh akses data dan autentikasi melewati satu interface `MonitoringRepository` yang diimplementasikan oleh `MockMonitoringRepository` (dengan `FlowchartSimulator` & `localStorage` sebagai default awal) dan `FirebaseMonitoringRepository` (terisolasi lewat `src/config/firebasePaths.ts` menggunakan Firebase Server Timestamp sesuai [ADR-0003](../../adr/0003-server-timestamp-over-rtc-for-logic.md) dan penautan log berbasis rentang waktu sesuai [ADR-0002](../../adr/0002-time-range-batch-log-linking.md)).

**Tech Stack:** React 18.3, TypeScript 5.7 (strict), Vite 6, Tailwind CSS 3.4, `lucide-react`, `recharts` 2.15, `react-router-dom` 6, `firebase` 11 (modular `app`, `auth`, `database`), `vitest` 2, `@testing-library/react` 16, `@testing-library/user-event`, `jsdom`.

**Spec:** [docs/superpowers/specs/2026-12-06-monitoring-pupuk-design.md](../specs/2026-12-06-monitoring-pupuk-design.md) · [docs/PRD.md](../../PRD.md) · [GLOSSARY.md](../../../GLOSSARY.md) · [ADR-0001](../../adr/0001-spa-firebase-adapter-without-backend.md) · [ADR-0002](../../adr/0002-time-range-batch-log-linking.md) · [ADR-0003](../../adr/0003-server-timestamp-over-rtc-for-logic.md)

## Global Constraints

- **Istilah Kanonis (`GLOSSARY.md`):** UI dan pesan error berbahasa Indonesia wajib memakai istilah baku: `Operator TPST`, `Admin`, `Pupuk Padat`, `Pupuk Cair`, `Batch Produksi`, `Catatan Batch`, `Baca Sensor Manual`, `Log Sensor`, `Perangkat Offline`, `Pembacaan Usang`, `Ambang Batas`, `Motor Pencacah`, `Pompa Air`, `Dosing pH UP`, `Dosing pH DOWN`, `Motor Pengaduk` (1 unit bersama), `Konfirmasi Pengaman`, `Emergency Stop`. Hindari alias terlarang (`Petugas TPST`, `Kompos`, `Larutan Nutrisi`, `Dosing Nutrisi UP/DOWN`, `Shredder`, `Mixer`, `Water Pump`, `Refresh Sensor`).
- **Mobile-First TPST & Aksesibilitas:** Navigasi *Sidebar* di desktop dan *Bottom Navigation Bar* di ponsel (4 menu utama: `Dashboard`, `Batch Produksi`, `Riwayat & Laporan`, `Pengaturan` khusus Admin); seluruh tombol interaktif minimal `44×44 px` (`min-h-[44px] min-w-[44px]`); kontras tinggi untuk layar luar ruangan; angka sensor memakai `tabular-nums`.
- **Keselamatan Aktuator:** `Motor Pencacah` wajib melewati `Konfirmasi Pengaman` sebelum `ON`; `Emergency Stop` menghentikan seluruh aktuator dengan penulisan atomik `{ emergencyStop: true, shredder: false, mixerManualRun: false }`, tetap aktif diklik walau `Perangkat Offline`, dan dapat di-reset dengan `Konfirmasi Pengaman` oleh `Operator TPST` maupun `Admin` dengan seluruh motor manual tetap `OFF` setelah reset.
- **Pemisahan Offline vs Usang:** `Perangkat Offline` (`ready === false` atau `now - lastHeartbeat > staleTimeoutSec * 1000`) menampilkan banner merah dan mengunci semua kontrol manual kecuali `Emergency Stop`. `Pembacaan Usang` (perangkat online & ready, tetapi `now - latestSensor.timestamp > staleTimeoutSec * 1000`) hanya menampilkan peringatan kuning tanpa mengunci kontrol manual.
- **PZEM-004T v1 Scope:** Hanya menampilkan dan mencatat `voltageV`, `currentA`, `powerW`, `energyKwh`; **tidak ada** alert overload listrik pada v1.
- **Isolasi & Keamanan Sumber Data:** Perubahan path Firebase partner hanya menyentuh `src/config/firebasePaths.ts` dan `FirebaseMonitoringRepository.ts`; build produksi dengan `VITE_DATA_SOURCE=firebase` mengunci/menyembunyikan saklar ke Mode Simulasi; tombol reset data uji hanya tampil di Mode Simulasi (`/sensorLogs` read-only di mode Live).
- **Lingkungan Windows:** Node.js v25.8.2, npm 11.11.1, TypeScript `strict: true`, seluruh unit & integration test berjalan lulus via `npm run test` dan produksi ter-build bersih via `npm run build`.

## Review Focus

Lima kelas input/kegagalan lapangan yang paling berisiko mematahkan aplikasi TPST dan masing-masing diikat dengan pengujian eksplisit di task pemiliknya:

1. **Dimensi tangki JSN-SR04T tidak valid atau pembacaan ultrasonik aneh (`tankEmptyDistanceCm <= tankFullDistanceCm`, `distanceCm < 0`, `NaN`):** `calculateTankLevel` tidak boleh menghasilkan `NaN`/`Infinity`; wajib mengembalikan hasil ter-clamp aman dengan flag `isValidConfig` dan peringatan di UI (dites di **Task 2** & **Task 9**).
2. **Balapan timer rollback 10 detik saat `Emergency Stop` ditekan di tengah jalan:** Jika Operator menyalakan `Motor Pencacah` (timer timeout 10 dtk berjalan) lalu menekan `Emergency Stop` pada detik ke-3, timer rollback lama wajib dibatalkan agar tidak menimpa status `emergencyStop = true` atau mengembalikan state usang pada detik ke-10 (dites di **Task 3** & **Task 4**).
3. **`localStorage` rusak atau skema tidak lengkap pada Mode Simulasi:** JSON cacat atau field hilang di `localStorage` tidak boleh menyebabkan layar putih (*crash*); `MockMonitoringRepository` wajib pulih otomatis ke *seed data* bersih (dites di **Task 3**).
4. **CSV formula injection & karakter khusus Excel pada `Catatan Batch` / deskripsi bahan (`=`, `+`, `-`, `@`, koma, kutip ganda, newline):** `generateSensorLogsCsv` wajib menyertakan UTF-8 BOM (`\uFEFF`), melakukan escape RFC 4180, dan menetralkan awalan rumus spreadsheet agar aman dibuka di Microsoft Excel (dites di **Task 2**).
5. **Filter log untuk `Batch Produksi` aktif (`actualHarvestDate === null`), log kosong, dan kepadatan > 2.000 titik:** Query untuk batch aktif wajib memakai `now` sebagai batas atas; hasil 0 log menampilkan *empty state* bersih dan menonaktifkan tombol Export CSV; seri padat wajib di-*downsample* sambil mempertahankan titik awal, akhir, dan nilai ekstrem (puncak pH/kelembapan) agar grafik tidak menutupi anomali (dites di **Task 2** & **Task 8**).

---

## Peta Struktur File

- **Root & Kontrak Partner:** `.gitignore`, `.env.example`, `package.json`, `tsconfig.json`, `vite.config.ts`, `tailwind.config.js`, `postcss.config.js`, `index.html`, `firebase.json`, `database.rules.json`, `docs/partner-firebase-contract.md`
- **Konfigurasi & Tipe:** `src/types/monitoring.ts`, `src/config/env.ts`, `src/config/firebasePaths.ts`
- **Logika Domain Murni:** `src/domain/tankCalculations.ts`, `src/domain/alertRules.ts`, `src/domain/actuatorPriority.ts`, `src/domain/csvExport.ts`
- **Lapisan Data Adapter:** `src/services/repository/MonitoringRepository.ts`, `src/services/repository/createRepository.ts`, `src/services/mock/seedData.ts`, `src/services/mock/flowchartSimulator.ts`, `src/services/mock/MockMonitoringRepository.ts`, `src/services/firebase/firebaseApp.ts`, `src/services/firebase/FirebaseMonitoringRepository.ts`
- **State Global & Layout:** `src/contexts/AuthContext.tsx`, `src/contexts/MonitoringContext.tsx`, `src/components/layout/SimulationBanner.tsx`, `src/components/layout/AppShell.tsx`, `src/components/common/ConfirmModal.tsx`, `src/components/common/OperatorGuideModal.tsx`
- **Halaman & Fitur UI:**
  - Auth: `src/pages/LoginPage.tsx`
  - Dashboard: `src/pages/DashboardPage.tsx`, `src/components/dashboard/{SystemStatusHeader,AlertBannerList,SolidFertilizerCard,LiquidFertilizerCard,SharedMixerPanel,PowerSummaryBar}.tsx`
  - Batch: `src/pages/BatchesPage.tsx`, `src/components/batches/{ActiveBatchCard,CreateBatchModal,HarvestModal,BatchHistoryTable}.tsx`
  - Riwayat: `src/pages/HistoryPage.tsx`, `src/components/history/{HistoryFilterBar,SensorCharts,LogTable}.tsx`
  - Pengaturan: `src/pages/SettingsPage.tsx`, `src/components/settings/{ThresholdConfigForm,DataSourcePanel,SimulatorControlPanel,UserManagementPanel}.tsx`

---

### Task 1: Project Scaffolding, Strict Types, Env Config, Firebase Paths & Partner Contract

**Files:**
- Create: `.gitignore`, `.env.example`, `package.json`, `tsconfig.json`, `vite.config.ts`, `tailwind.config.js`, `postcss.config.js`, `index.html`, `src/index.css`, `src/test/setup.ts`
- Create: `firebase.json`, `database.rules.json`, `docs/partner-firebase-contract.md`
- Create: `src/types/monitoring.ts`, `src/config/env.ts`, `src/config/firebasePaths.ts`
- Test: `src/__tests__/config/env.test.ts`

**Interfaces:**
- Consumes: None (foundation task).
- Produces:
  - `src/types/monitoring.ts`: `UserRole`, `UserProfile`, `DeviceStatus`, `SolidSensorReading`, `LiquidSensorReading`, `PowerReading`, `SensorSnapshot`, `MixerMode`, `ActuatorReportedState`, `ActuatorCommands`, `ActuatorCommandPatch`, `SystemConfig`, `BatchType`, `BatchStatus`, `BatchNote`, `Batch`, `CreateBatchInput`, `HarvestBatchInput`, `SensorLog`, `DataSourceMode`, `AlertSeverity`, `AlertItem`, `TankLevelResult`, `PhZone`, `SimulationScenario`
  - `src/config/env.ts`: `AppEnv`, `getAppEnv(rawEnv?: Record<string, string | undefined>): AppEnv`, `isFirebaseConfigured(env?: AppEnv): boolean`, `isProductionFirebaseLocked(env?: AppEnv): boolean`
  - `src/config/firebasePaths.ts`: `FIREBASE_PATHS` (const object covering `deviceStatus`, `latestSensor`, `reportedActuators`, `commands`, `config`, `batches`, `batchById(id)`, `sensorLogs`, `users`, `userById(uid)`)

- [ ] **Step 1: Inisialisasi Git & scaffolding proyek Vite + React 18 + TypeScript strict + Tailwind + Vitest**
  - Jalankan `git init` di `e:\webta`, buat `.gitignore` (abaikan `node_modules/`, `dist/`, `.env`, `.env.local`, `.env.production`), buat `package.json` dengan dependensi:
    - `dependencies`: `react@^18.3.1`, `react-dom@^18.3.1`, `react-router-dom@^6.28.0`, `lucide-react@^0.468.0`, `recharts@^2.15.0`, `firebase@^11.1.0`
    - `devDependencies`: `@vitejs/plugin-react@^4.3.4`, `vite@^6.0.5`, `typescript@^5.7.2`, `@types/react@^18.3.18`, `@types/react-dom@^18.3.5`, `tailwindcss@^3.4.17`, `postcss@^8.4.49`, `autoprefixer@^10.4.20`, `vitest@^2.1.8`, `@testing-library/react@^16.1.0`, `@testing-library/jest-dom@^6.6.3`, `@testing-library/user-event@^14.5.2`, `jsdom@^25.0.1`
    - `scripts`: `dev`, `build` (`tsc --noEmit && vite build`), `preview`, `test` (`vitest run`), `test:watch` (`vitest`)
  - Buat `tsconfig.json` (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`), `vite.config.ts` (konfigurasi Vitest `environment: 'jsdom'`, `setupFiles: './src/test/setup.ts'`), `tailwind.config.js`, `postcss.config.js`, `index.html` (`lang="id"`, judul `"Monitoring Fermentasi Pupuk Organik — TPST UNDIP"`), `src/index.css` (Tailwind directives + utilitas `tabular-nums` & kontras fokus), dan `src/test/setup.ts` (`import '@testing-library/jest-dom'`).
  - Jalankan `npm install` dan verifikasi exit code `0`.

- [ ] **Step 2: Buat artefak deploy & kontrak partner (`.env.example`, `firebase.json`, `database.rules.json`, `docs/partner-firebase-contract.md`)**
  - `.env.example`: persis sesuai Spec 5.1 (`VITE_DATA_SOURCE=mock` + 7 variabel `VITE_FIREBASE_*`).
  - `firebase.json`: hosting `public: "dist"`, rewrite `**` -> `/index.html`, dan referensi `"database": { "rules": "database.rules.json" }`.
  - `database.rules.json`: persis sesuai Spec 2.3 (`.read: false`, `.write: false`, `.indexOn: ["timestamp"]` pada `sensorLogs`, akses `config` & `users` khusus `admin`, `sensorLogs` read-only bagi klien web).
  - `docs/partner-firebase-contract.md`: dokumen ringkas siap kirim ke partner (Haryo Tejo Baskoro) berisi skema JSON RTDB, aturan Firebase Server Timestamp (`{ ".sv": "timestamp" }`), `ackReadSensorNonce`, TTL perintah 15 detik, interval `/sensors/latest` 5–10 dtk saat auto vs `/sensorLogs` (manual, transisi aktuator, berkala 15 menit), dan Security Rules.

- [ ] **Step 3: Definisikan tipe domain di `src/types/monitoring.ts` dan pemetaan path di `src/config/firebasePaths.ts`**
  - Pastikan semua field cocok 100% dengan skema JSON di Spec 2.3 (termasuk `ackReadSensorNonce?: number`, `source: 'manual' | 'auto' | 'periodic'`, `ec?: number`, `mixerMode: 'AUTO' | 'MANUAL'`, `mixerTimerRemainingSec: number`, `Batch.type: 'solid' | 'liquid'`, `Batch.status: 'active' | 'harvested' | 'cancelled'`).
  - `FIREBASE_PATHS`: `deviceStatus: 'device/status'`, `latestSensor: 'sensors/latest'`, `reportedActuators: 'actuators/reported'`, `commands: 'commands'`, `config: 'config'`, `batches: 'batches'`, `batchById: (id: string) => \`batches/\${id}\``, `sensorLogs: 'sensorLogs'`, `users: 'users'`, `userById: (uid: string) => \`users/\${uid}\``.

- [ ] **Step 4: Tulis failing test `src/__tests__/config/env.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { getAppEnv, isFirebaseConfigured, isProductionFirebaseLocked } from '../../config/env';

describe('env config', () => {
  it('defaults to mock mode when VITE_DATA_SOURCE is unset', () => {
    const env = getAppEnv({});
    expect(env.dataSource).toBe('mock');
    expect(isProductionFirebaseLocked(env)).toBe(false);
    expect(isFirebaseConfigured(env)).toBe(false);
  });

  it('locks simulation switch when VITE_DATA_SOURCE is firebase', () => {
    const env = getAppEnv({ VITE_DATA_SOURCE: 'firebase' });
    expect(env.dataSource).toBe('firebase');
    expect(isProductionFirebaseLocked(env)).toBe(true);
  });

  it('reports firebase configured only when all required keys are non-empty', () => {
    const partial = getAppEnv({ VITE_FIREBASE_API_KEY: 'k', VITE_FIREBASE_DATABASE_URL: 'https://x.firebaseio.com' });
    expect(isFirebaseConfigured(partial)).toBe(false);

    const complete = getAppEnv({
      VITE_FIREBASE_API_KEY: 'key',
      VITE_FIREBASE_AUTH_DOMAIN: 'app.firebaseapp.com',
      VITE_FIREBASE_DATABASE_URL: 'https://app-default-rtdb.asia-southeast1.firebasedatabase.app',
      VITE_FIREBASE_PROJECT_ID: 'app',
      VITE_FIREBASE_STORAGE_BUCKET: 'app.appspot.com',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '123',
      VITE_FIREBASE_APP_ID: '1:123:web:abc',
    });
    expect(isFirebaseConfigured(complete)).toBe(true);
  });
});
```

- [ ] **Step 5: Jalankan test untuk memverifikasi gagal**
  - Run: `npx vitest run src/__tests__/config/env.test.ts`
  - Expected: FAIL (`Failed to resolve import "../../config/env"`).

- [ ] **Step 6: Implementasikan `src/config/env.ts`**
  - Baca `rawEnv ?? import.meta.env`; normalisasi `dataSource` (`'firebase'` hanya jika persis `'firebase'`, selain itu `'mock'`); trim seluruh `VITE_FIREBASE_*`.

- [ ] **Step 7: Jalankan test & typecheck untuk memverifikasi lulus**
  - Run: `npx vitest run src/__tests__/config/env.test.ts && npx tsc --noEmit`
  - Expected: PASS (3 tests), 0 TypeScript errors.

- [ ] **Step 8: Commit**
  - `git add . && git commit -m "chore: scaffold vite react ts app, domain types, env config, and partner contract"`

---

### Task 2: Pure Domain Logic (Tank Calculations, Alert Rules, Actuator Priority & CSV Export)

**Files:**
- Create: `src/domain/tankCalculations.ts`
- Create: `src/domain/alertRules.ts`
- Create: `src/domain/actuatorPriority.ts`
- Create: `src/domain/csvExport.ts`
- Test: `src/__tests__/domain/tankCalculations.test.ts`
- Test: `src/__tests__/domain/alertRules.test.ts`
- Test: `src/__tests__/domain/actuatorPriority.test.ts`
- Test: `src/__tests__/domain/csvExport.test.ts`

**Interfaces:**
- Consumes: `src/types/monitoring.ts`
- Produces:
  - `calculateTankLevel(distanceCm: number, config: Pick<SystemConfig, 'tankEmptyDistanceCm' | 'tankFullDistanceCm' | 'tankCapacityLiters'>): TankLevelResult` (mengembalikan `{ levelPercent, volumeLiters, liquidHeightCm, isBlindZone, isValidConfig }`)
  - `evaluatePhZone(ph: number, config: Pick<SystemConfig, 'phMin' | 'phMax'>): PhZone` (`'acid' | 'ideal' | 'alkaline'`)
  - `evaluateDeviceConnectivity(device: DeviceStatus, latestSensor: SensorSnapshot, config: Pick<SystemConfig, 'staleTimeoutSec'>, nowMs: number): { isOffline: boolean; isStaleReading: boolean; heartbeatAgeSec: number; readingAgeSec: number }`
  - `evaluateAlerts(device: DeviceStatus, latestSensor: SensorSnapshot, actuators: ActuatorReportedState, config: SystemConfig, nowMs: number): AlertItem[]`
  - `resolveActuatorCapabilities(device: DeviceStatus, latestSensor: SensorSnapshot, actuators: ActuatorReportedState, config: SystemConfig, nowMs: number): { canControlShredder: boolean; canControlMixer: boolean; canTriggerManualRead: boolean; canTriggerEmergencyStop: boolean; canResetEmergencyStop: boolean; lockReason: string | null }`
  - `getMixerEffectiveReason(actuators: ActuatorReportedState, latestSensor: SensorSnapshot, config: SystemConfig): string`
  - `filterLogsByRange(logs: SensorLog[], startMs: number, endMs: number, maxRecords?: number): SensorLog[]`
  - `downsampleLogs(logs: SensorLog[], maxPoints: number): SensorLog[]`
  - `generateSensorLogsCsv(logs: SensorLog[], config: SystemConfig, batch?: Batch): string`

- [ ] **Step 1: Tulis failing tests untuk keempat modul domain (termasuk Review Focus #1, #4, #5)**

`src/__tests__/domain/tankCalculations.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { calculateTankLevel } from '../../domain/tankCalculations';

const cfg = { tankEmptyDistanceCm: 120, tankFullDistanceCm: 20, tankCapacityLiters: 200 };

describe('calculateTankLevel', () => {
  it('computes 75% and 150 L for 45 cm distance in 20..120 cm tank', () => {
    const res = calculateTankLevel(45, cfg);
    expect(res).toMatchObject({ levelPercent: 75, volumeLiters: 150, liquidHeightCm: 75, isBlindZone: false, isValidConfig: true });
  });

  it('clamps to 100% and flags blind zone when distanceCm < tankFullDistanceCm', () => {
    const res = calculateTankLevel(12, cfg);
    expect(res.levelPercent).toBe(100);
    expect(res.volumeLiters).toBe(200);
    expect(res.isBlindZone).toBe(true);
  });

  it('clamps to 0% when distanceCm >= tankEmptyDistanceCm', () => {
    const res = calculateTankLevel(140, cfg);
    expect(res.levelPercent).toBe(0);
    expect(res.volumeLiters).toBe(0);
  });

  it('returns safe fallback without NaN/Infinity on inverted config or invalid distance (Review Focus #1)', () => {
    const badCfg = calculateTankLevel(50, { tankEmptyDistanceCm: 20, tankFullDistanceCm: 120, tankCapacityLiters: 200 });
    expect(badCfg.isValidConfig).toBe(false);
    expect(Number.isFinite(badCfg.levelPercent)).toBe(true);
    expect(badCfg.levelPercent).toBe(0);

    const badDist = calculateTankLevel(Number.NaN, cfg);
    expect(badDist.levelPercent).toBe(0);
    expect(badDist.volumeLiters).toBe(0);
  });
});
```

`src/__tests__/domain/alertRules.test.ts`:
- Test `evaluatePhZone`: `5.4 -> 'acid'`, `6.0 -> 'ideal'`, `8.0 -> 'ideal'`, `8.5 -> 'alkaline'`.
- Test `evaluateDeviceConnectivity` & `evaluateAlerts`:
  - `ready: false` atau `nowMs - lastHeartbeat > 60_000` -> `isOffline: true`, menghasilkan alert `severity: 'critical'` berjudul `Perangkat Offline`.
  - `ready: true`, `heartbeatAgeSec: 10`, tetapi `readingAgeSec: 75` -> `isOffline: false`, `isStaleReading: true`, menghasilkan alert `severity: 'warning'` berjudul `Pembacaan Usang`.
  - `moisture: 42` dengan `moistureThreshold: 50` -> alert kelembapan rendah menyebut `Pompa Air`.
  - `ph: 5.3` -> alert `Dosing pH UP`; `ph: 8.6` -> alert `Dosing pH DOWN`.
  - Tangki `< 15%` dan `> 95%` menghasilkan alert level tangki.
  - Daya listrik tinggi (`powerW: 2500`) **tidak** memunculkan alert overload (sesuai keputusan v1).

`src/__tests__/domain/actuatorPriority.test.ts`:
- Test: saat `emergencyStop: true` -> `canControlShredder: false`, `canControlMixer: false`, `canResetEmergencyStop: true`, `canTriggerEmergencyStop: true`.
- Test: saat `Perangkat Offline` (`lastHeartbeat` > 60 dtk) -> `canControlShredder: false`, `canControlMixer: false`, `canTriggerManualRead: false`, tetapi `canTriggerEmergencyStop: true`!
- Test: saat `Pembacaan Usang` (ESP32 online & ready, sensor > 60 dtk) -> `canControlShredder: true`, `canControlMixer: true`, `canTriggerManualRead: true` (tidak mengunci kontrol manual!).
- Test: `getMixerEffectiveReason` membedakan `Emergency Stop aktif`, `Override Manual Aktif`, `Otomatis (Pompa Air aktif / pH ideal 6–8)`, dan `Siaga (Otomatis)`.

`src/__tests__/domain/csvExport.test.ts`:
- Test UTF-8 BOM `\uFEFF` di karakter pertama, header lengkap (Waktu, Sumber, N, P, K, Suhu, Kelembapan, pH, TDS, Level Tangki %, Volume L, Tegangan V, Arus A, Daya W, Energi kWh, status 5 aktuator, Kode Batch bila ada).
- Test **Review Focus #4**: input `Batch.code` atau `inputMaterialDesc` berisi `=CMD()`, `+1`, `-bau, "kuat"`, `@x` ter-escape RFC 4180 dan dinetralkan dengan awalan `'` agar tidak dieksekusi Excel.
- Test **Review Focus #5**: `filterLogsByRange` membatasi maks `2000` titik; `downsampleLogs` pada 1.500 titik dengan puncak pH `4.2` dan `9.5` menjadi `<= 300` titik tetap mempertahankan titik pertama, titik terakhir, dan nilai ekstrem pH/kelembapan.

- [ ] **Step 2: Jalankan keempat test suite untuk memverifikasi gagal**
  - Run: `npx vitest run src/__tests__/domain`
  - Expected: FAIL (module not found).

- [ ] **Step 3: Implementasikan `tankCalculations.ts`, `alertRules.ts`, `actuatorPriority.ts`, dan `csvExport.ts`**
  - `tankCalculations.ts`: gunakan rumus Spec 2.3; jika `tankEmptyDistanceCm <= tankFullDistanceCm || tankCapacityLiters <= 0`, kembalikan `{ levelPercent: 0, volumeLiters: 0, liquidHeightCm: 0, isBlindZone: false, isValidConfig: false }`; jika `!Number.isFinite(distanceCm)`, kembalikan nol dengan `isValidConfig: true`.
  - `alertRules.ts`: patuhi persis pemisahan `Perangkat Offline` vs `Pembacaan Usang` dan istilah `GLOSSARY.md`.
  - `actuatorPriority.ts`: terapkan hierarki `Emergency Stop > Perangkat Offline > Mode Manual > Mode Otomatis`.
  - `csvExport.ts`: fungsi helper `escapeCsvCell(value: string | number)` menetralkan karakter awal `/^[=+\-@\t\r]/` (kecuali angka murni bertipe `number`) dan mengapit kutip bila mengandung `,`, `"`, `\n`, `\r`; `downsampleLogs` membagi seri menjadi bucket dan memilih min/max pH & kelembapan per bucket sambil selalu menjaga indeks `0` dan `length - 1`.

- [ ] **Step 4: Jalankan seluruh test domain untuk memverifikasi lulus**
  - Run: `npx vitest run src/__tests__/domain && npx tsc --noEmit`
  - Expected: PASS (seluruh test domain lulus, 0 TS errors).

- [ ] **Step 5: Commit**
  - `git add src/domain src/__tests__/domain && git commit -m "feat: add pure domain logic for tank level, alerts, actuator priority, and csv export"`

---

### Task 3: Repository Interface, Flowchart Simulator & Persistent Mock Repository

**Files:**
- Create: `src/services/repository/MonitoringRepository.ts`
- Create: `src/services/mock/seedData.ts`
- Create: `src/services/mock/flowchartSimulator.ts`
- Create: `src/services/mock/MockMonitoringRepository.ts`
- Test: `src/__tests__/services/flowchartSimulator.test.ts`
- Test: `src/__tests__/services/MockMonitoringRepository.test.ts`

**Interfaces:**
- Consumes: `src/types/monitoring.ts`, `src/domain/alertRules.ts`
- Produces:
  - `MonitoringRepository` interface (`getMode`, `login`, `logout`, `subscribeAuth`, `subscribeDeviceStatus`, `subscribeLatestSensor`, `subscribeActuators`, `subscribeCommands`, `subscribeConfig`, `subscribeBatches`, `subscribeUsers`, `requestManualSensorRead`, `sendActuatorCommand`, `triggerEmergencyStop`, `resetEmergencyStop`, `updateConfig`, `createBatch`, `addBatchNote`, `harvestBatch`, `cancelBatch`, `getSensorLogs`, `upsertUser`, `toggleUserActive`, `triggerSimulationScenario?`, `resetSimulationData?`, `dispose`)
  - `FlowchartSimulator` (`evaluateStep(state, config, nowMs)`, `applyScenario(state, scenario, config, nowMs)`)
  - `MockMonitoringRepository` class (dengan opsi konstruktor `{ storage?: Storage; commandAckDelayMs?: number; commandTimeoutMs?: number; heartbeatIntervalMs?: number }` agar unit test deterministik & cepat dengan `vi.useFakeTimers()`)

- [ ] **Step 1: Definisikan `MonitoringRepository` interface di `src/services/repository/MonitoringRepository.ts`**
  - Sertakan JSDoc ringkas kontrak error berbahasa Indonesia dan perilaku rollback 10 detik.

- [ ] **Step 2: Tulis failing tests untuk `flowchartSimulator` dan `MockMonitoringRepository` (termasuk Review Focus #2 & #3)**

`src/__tests__/services/flowchartSimulator.test.ts`:
- TC-05: `moisture < moistureThreshold` -> `waterPump = true`, dan pada `mixerMode = 'AUTO'` -> `mixerRunning = true`, `mixerTimerRemainingSec = 300`.
- TC-06: `ph = 5.3` (`< phMin`) -> `dosingPhUp = true`, `dosingPhDown = false`.
- TC-07: `ph = 8.6` (`> phMax`) -> `dosingPhDown = true`, `dosingPhUp = false`.
- TC-08: pH berubah dari `5.3` ke `7.0` (`phMin..phMax`) -> `dosingPhUp = false`, `dosingPhDown = false`, `mixerRunning = true`, `mixerTimerRemainingSec = 300`; saat timer 300 dtk habis & `waterPump = false` -> `mixerRunning = false`.
- TC-09: `mixerMode = 'MANUAL'` & `mixerManualRun = true` -> `mixerRunning = true` mengesampingkan kondisi auto.
- TC-11: `emergencyStop = true` -> seluruh aktuator (`shredder`, `waterPump`, `mixerRunning`, `dosingPhUp`, `dosingPhDown`) `false`, `mixerTimerRemainingSec = 0`.

`src/__tests__/services/MockMonitoringRepository.test.ts`:
- Login berhasil untuk `admin@tpst.id` dan `operator@tpst.id`, gagal untuk password salah atau user `active: false`.
- `requestManualSensorRead` menghasilkan `ackReadSensorNonce === commands.readSensorNonce` dan menambahkan 1 baris baru ke `getSensorLogs`.
- `createBatch` mengizinkan 1 batch `solid` + 1 batch `liquid` aktif paralel; menolak batch `solid` kedua saat yang pertama masih `active`; `inputAmount` tidak berubah saat menambah `Catatan Batch`.
- **Timeout rollback 10 dtk + Review Focus #2 (E-Stop race):**
  - Saat skenario `command_timeout` aktif dan `sendActuatorCommand({ shredder: true }, 'uid_operator_01')` dipanggil, setelah 10 detik promise ditolak dengan pesan timeout dan `commands.shredder` di-rollback ke `false`.
  - Saat `sendActuatorCommand({ shredder: true })` sedang menunggu lalu `triggerEmergencyStop('uid_operator_01')` dipanggil pada t=3s, advance waktu melewati 10s memastikan `commands.emergencyStop` tetap `true` dan `commands.shredder` tetap `false` (timer lama dibatalkan).
- **Review Focus #3 (corrupted `localStorage`):** Inisialisasi `MockMonitoringRepository` dengan `localStorage` berisi `"{broken-json"` atau `{ "batches": "invalid" }` tetap berjalan mulus memakai *seed data* valid tanpa throw.
- `resetSimulationData()` mengembalikan seluruh state ke *seed data* awal.

- [ ] **Step 3: Jalankan test untuk memverifikasi gagal**
  - Run: `npx vitest run src/__tests__/services/flowchartSimulator.test.ts src/__tests__/services/MockMonitoringRepository.test.ts`
  - Expected: FAIL (module not found).

- [ ] **Step 4: Implementasikan `seedData.ts`, `flowchartSimulator.ts`, dan `MockMonitoringRepository.ts`**
  - `seedData.ts`: 2 akun demo (`admin@tpst.id` / `admin123`, `operator@tpst.id` / `operator123`), 1 batch `solid` aktif (`PDT-2026-001`), 1 batch `liquid` aktif (`CIR-2026-001`), 1 batch arsip panen (`PDT-2026-000`), ~40 log historis realistis 10 hari terakhir, default `SystemConfig` sesuai Spec 2.3.
  - `flowchartSimulator.ts`: hitung transisi pH ke zona ideal (`prevPhZone !== 'ideal' && nextPhZone === 'ideal'`) dan `waterPump === true` untuk menyalakan/mereset timer 300 detik pada 1 unit `Motor Pengaduk` mode `AUTO`.
  - `MockMonitoringRepository.ts`: simpan state ke key `tpst_webta_mock_state_v1` dalam `try/catch` dengan validasi struktur; kelola `Map<string, ReturnType<typeof setTimeout>>` untuk pending rollback timer yang selalu dibersihkan saat ack datang, command baru menimpa field yang sama, `triggerEmergencyStop`, atau `dispose()`.

- [ ] **Step 5: Jalankan test untuk memverifikasi lulus**
  - Run: `npx vitest run src/__tests__/services/flowchartSimulator.test.ts src/__tests__/services/MockMonitoringRepository.test.ts && npx tsc --noEmit`
  - Expected: PASS.

- [ ] **Step 6: Commit**
  - `git add src/services/repository/MonitoringRepository.ts src/services/mock src/__tests__/services && git commit -m "feat: add MonitoringRepository interface, flowchart simulator, and persistent mock repository"`

---

### Task 4: Firebase Live Repository Adapter & Repository Factory

**Files:**
- Create: `src/services/firebase/firebaseApp.ts`
- Create: `src/services/firebase/FirebaseMonitoringRepository.ts`
- Create: `src/services/repository/createRepository.ts`
- Test: `src/__tests__/services/FirebaseMonitoringRepository.test.ts`

**Interfaces:**
- Consumes: `src/config/env.ts`, `src/config/firebasePaths.ts`, `src/types/monitoring.ts`, `src/services/repository/MonitoringRepository.ts`, `src/services/mock/MockMonitoringRepository.ts`
- Produces:
  - `getFirebaseServices(env?: AppEnv): { app: FirebaseApp; auth: Auth; db: Database }`
  - `FirebaseMonitoringRepository` implementing `MonitoringRepository`
  - `createMonitoringRepository(mode: DataSourceMode): MonitoringRepository`
  - `resolveInitialDataSourceMode(env?: AppEnv, storage?: Storage): DataSourceMode`
  - `saveRuntimeDataSourceMode(mode: DataSourceMode, env?: AppEnv, storage?: Storage): void`

- [ ] **Step 1: Tulis failing test `src/__tests__/services/FirebaseMonitoringRepository.test.ts`**
  - Mock `firebase/auth` (`signInWithEmailAndPassword`, `signOut`, `onAuthStateChanged`) dan `firebase/database` (`ref`, `onValue`, `update`, `set`, `get`, `query`, `orderByChild`, `startAt`, `endAt`, `limitToLast`, `serverTimestamp`).
  - Assert `triggerEmergencyStop('uid_op')` memanggil `update` secara atomik pada `FIREBASE_PATHS.commands` dengan `{ emergencyStop: true, shredder: false, mixerManualRun: false, requestedBy: 'uid_op', requestedAt: serverTimestamp() }`.
  - Assert `sendActuatorCommand({ shredder: true }, 'uid_op')` menulis `requestedAt: serverTimestamp()`, dan bila `/actuators/reported` tidak mengonfirmasi dalam 10 detik maka me-rollback `/commands/shredder` ke nilai reported sebelumnya dan melempar error timeout; serta timer dibatalkan jika `triggerEmergencyStop` dipanggil sebelum 10 detik (**Review Focus #2**).
  - Assert `getSensorLogs(start, end)` memanggil query berindeks `orderByChild('timestamp')`, `startAt(start)`, `endAt(end)`, `limitToLast(2000)` pada `FIREBASE_PATHS.sensorLogs` (ADR-0002).
  - Assert `resolveInitialDataSourceMode` selalu mengembalikan `'firebase'` saat `VITE_DATA_SOURCE=firebase` meskipun `localStorage` menyimpan `'mock'`, dan mengembalikan `'mock'` bila kredensial Firebase tidak lengkap.

- [ ] **Step 2: Jalankan test untuk memverifikasi gagal**
  - Run: `npx vitest run src/__tests__/services/FirebaseMonitoringRepository.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implementasikan `firebaseApp.ts`, `FirebaseMonitoringRepository.ts`, dan `createRepository.ts`**
  - `FirebaseMonitoringRepository` tidak menyediakan `resetSimulationData` maupun `triggerSimulationScenario` (tidak pernah menulis/menghapus `/sensorLogs` dari klien web).
  - `requestManualSensorRead`: tulis `readSensorNonce = Date.now()` dan `requestedAt = serverTimestamp()`, tunggu event `sensors/latest` dengan `ackReadSensorNonce === nonce` atau `timestamp > previousTimestamp` (timeout 10 detik).
  - `dispose()`: lepaskan seluruh unsubscribe listener RTDB & Auth serta bersihkan seluruh timer rollback aktif.

- [ ] **Step 4: Jalankan test untuk memverifikasi lulus**
  - Run: `npx vitest run src/__tests__/services/FirebaseMonitoringRepository.test.ts && npx tsc --noEmit`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add src/services/firebase src/services/repository/createRepository.ts src/__tests__/services/FirebaseMonitoringRepository.test.ts && git commit -m "feat: add FirebaseMonitoringRepository adapter and data-source factory"`

---

### Task 5: Auth & Monitoring Contexts, Routing Guards, AppShell & Login Page

**Files:**
- Create: `src/contexts/AuthContext.tsx`
- Create: `src/contexts/MonitoringContext.tsx`
- Create: `src/components/common/ConfirmModal.tsx`
- Create: `src/components/common/OperatorGuideModal.tsx`
- Create: `src/components/layout/SimulationBanner.tsx`
- Create: `src/components/layout/AppShell.tsx`
- Create: `src/pages/LoginPage.tsx`
- Create: `src/App.tsx`, `src/main.tsx`
- Test: `src/__tests__/components/AuthAndRouting.test.tsx`

**Interfaces:**
- Consumes: `MonitoringRepository`, `createMonitoringRepository`, `resolveInitialDataSourceMode`, `saveRuntimeDataSourceMode`, `isProductionFirebaseLocked`, `isFirebaseConfigured`
- Produces:
  - `AuthProvider`, `useAuth()` -> `{ user, authLoading, dataSourceMode, repository, isProductionLocked, firebaseReady, login, logout, switchDataSource }`
  - `MonitoringProvider`, `useMonitoring()` -> `{ device, latestSensor, actuators, commands, config, batches, users, nowMs, pendingFields, lastError, clearError, requestManualRead, sendCommand, triggerEmergencyStop, resetEmergencyStop }`
  - `ConfirmModal` (`open`, `title`, `description`, `confirmLabel`, `cancelLabel`, `variant: 'danger' | 'warning'`, `loading?`, `onConfirm`, `onCancel`)
  - `OperatorGuideModal` (`open`, `onClose`) — panduan lapangan 1 halaman berbahasa Indonesia untuk `Operator TPST` & `Admin` (PRD F-11)
  - `AppShell` (Sidebar desktop + Bottom Navigation Bar HP, `SimulationBanner`, tombol buka `OperatorGuideModal`)

- [ ] **Step 1: Tulis failing test `src/__tests__/components/AuthAndRouting.test.tsx`**
  - Test: pengguna belum login yang membuka `/` atau `/batches` diarahkan ke `/login`.
  - Test: di Mode Simulasi, `LoginPage` menampilkan tombol isi cepat `Admin` dan `Operator TPST`, serta login sebagai `operator@tpst.id` mengarahkan ke `/` dengan `SimulationBanner` bertuliskan `"MODE SIMULASI AKTIF"`.
  - Test: pengguna `operator` tidak melihat menu `"Pengaturan"` dan bila menavigasi langsung ke `/settings` diarahkan kembali ke `/` (akses ditolak).
  - Test: pengguna `admin` melihat menu `"Pengaturan"` dan dapat membuka `/settings`.
  - Test: `switchDataSource` memanggil `repository.dispose()` + `logout()` sebelum mengganti repository.

- [ ] **Step 2: Jalankan test untuk memverifikasi gagal**
  - Run: `npx vitest run src/__tests__/components/AuthAndRouting.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implementasikan `AuthContext`, `MonitoringContext`, `ConfirmModal`, `OperatorGuideModal`, `SimulationBanner`, `AppShell`, `LoginPage`, `App.tsx`, dan `main.tsx`**
  - Pastikan halaman placeholder minimal sementara untuk `/`, `/batches`, `/history`, `/settings` bisa diganti mulus oleh Tasks 6–9.
  - Gunakan palet visual bersih bertema TPST industri-organik (latar slate-50/putih terang kontras tinggi, aksen emerald-700 untuk operasional normal, amber-600 untuk peringatan, red-600 eksklusif untuk `Emergency Stop` & `Perangkat Offline`).
  - Semua link navigasi bottom bar dan tombol di `AppShell` dan `ConfirmModal` minimal `min-h-[44px]`.

- [ ] **Step 4: Jalankan test untuk memverifikasi lulus**
  - Run: `npx vitest run src/__tests__/components/AuthAndRouting.test.tsx && npx tsc --noEmit`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add src/contexts src/components/common src/components/layout src/pages/LoginPage.tsx src/App.tsx src/main.tsx src/__tests__/components/AuthAndRouting.test.tsx && git commit -m "feat: add auth/monitoring contexts, rbac routing, mobile-first appshell, and login page"`

---

### Task 6: Dashboard Page — Monitoring Realtime, Baca Sensor Manual, Kontrol Aktuator & Emergency Stop

**Files:**
- Create: `src/components/dashboard/SystemStatusHeader.tsx`
- Create: `src/components/dashboard/AlertBannerList.tsx`
- Create: `src/components/dashboard/SolidFertilizerCard.tsx`
- Create: `src/components/dashboard/LiquidFertilizerCard.tsx`
- Create: `src/components/dashboard/SharedMixerPanel.tsx`
- Create: `src/components/dashboard/PowerSummaryBar.tsx`
- Create: `src/pages/DashboardPage.tsx`
- Modify: `src/App.tsx` (sambungkan `DashboardPage` ke route `/`)
- Test: `src/__tests__/pages/DashboardPage.test.tsx`

**Interfaces:**
- Consumes: `useMonitoring`, `useAuth`, `calculateTankLevel`, `evaluatePhZone`, `evaluateDeviceConnectivity`, `evaluateAlerts`, `resolveActuatorCapabilities`, `getMixerEffectiveReason`, `ConfirmModal`
- Produces: `DashboardPage` lengkap memenuhi FR-02, FR-03, FR-04, FR-08, TC-01..TC-09, TC-11.

- [ ] **Step 1: Tulis failing test `src/__tests__/pages/DashboardPage.test.tsx`**
  - Test TC-01: menampilkan seluruh parameter `Pupuk Padat` (N, P, K, Suhu, Kelembapan), `Pupuk Cair` (pH + zona `Ideal`, TDS, Level Tangki `%` & `L`), `PZEM-004T` (V, A, W, kWh), waktu RTC, status `READY`, dan nama batch aktif paralel.
  - Test TC-03: klik `"Baca Sensor Manual"` menampilkan status memuat lalu memperbarui timestamp & nilai sensor.
  - Test TC-04: klik nyalakan `Motor Pencacah` membuka modal `Konfirmasi Pengaman`; klik `"Batal"` tidak mengirim perintah; klik `"Ya, Nyalakan Motor Pencacah"` mengirim perintah `shredder: true` dan memperbarui badge menjadi `ON`.
  - Test TC-09: pada panel bersama `Motor Pengaduk (1 Unit Bersama)`, ganti mode ke `Manual` lalu nyalakan -> lencana `"Override Manual Aktif"` tampil.
  - Test TC-02 vs `Pembacaan Usang`:
    - Saat `Perangkat Offline`, banner merah tampil, tombol `Motor Pencacah`, `Motor Pengaduk`, dan `Baca Sensor Manual` berstatus `disabled`, namun tombol `Emergency Stop` tetap `enabled`!
    - Saat `Pembacaan Usang` (online + ready, tetapi timestamp sensor > 60 dtk), banner kuning tampil, dan tombol `Motor Pencacah` & `Motor Pengaduk` tetap `enabled`!
  - Test TC-11: klik `Emergency Stop` menonaktifkan seluruh aktuator dan memunculkan tombol `"Reset Emergency Stop"`; klik reset membuka `Konfirmasi Pengaman`, setelah disetujui status E-Stop lepas dan `Motor Pencacah` serta `Motor Pengaduk` tetap `OFF`.
  - Test timeout rollback: jika command timeout 10 detik terjadi, pesan kegagalan rollback tampil jelas di dashboard.

- [ ] **Step 2: Jalankan test untuk memverifikasi gagal**
  - Run: `npx vitest run src/__tests__/pages/DashboardPage.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implementasikan 6 komponen dashboard dan `DashboardPage.tsx`**
  - Tata letak mengikuti wireframe Spec 2.4:
    1. `SystemStatusHeader`: indikator `READY` / `Perangkat Offline`, waktu RTC, tombol `Baca Sensor Manual`, tombol merah tegas `Emergency Stop` (atau `Reset Emergency Stop` saat aktif).
    2. `AlertBannerList`: daftar alert aktif dari `evaluateAlerts`.
    3. Grid 2 kolom di desktop (`grid-cols-1 lg:grid-cols-2`), bertumpuk 1 kolom di HP: `SolidFertilizerCard` & `LiquidFertilizerCard`.
    4. `SharedMixerPanel`: satu panel khusus `Motor Pengaduk (1 Unit Bersama — Pupuk Padat & Pupuk Cair)` dengan toggle mode `Otomatis` / `Manual`, countdown timer `MM:SS` saat auto aktif, dan lencana `"Override Manual Aktif"`.
    5. `PowerSummaryBar`: ringkasan `PZEM-004T` (`Tegangan`, `Arus`, `Daya`, `Energi`).
  - Saat menunggu konfirmasi alat (*desired vs reported*), tampilkan keterangan `"Menunggu konfirmasi alat..."` pada tombol terkait.

- [ ] **Step 4: Jalankan test untuk memverifikasi lulus**
  - Run: `npx vitest run src/__tests__/pages/DashboardPage.test.tsx && npx tsc --noEmit`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add src/components/dashboard src/pages/DashboardPage.tsx src/App.tsx src/__tests__/pages/DashboardPage.test.tsx && git commit -m "feat: implement realtime dashboard with manual read, safe actuator controls, and emergency stop"`

---

### Task 7: Parallel Batch Management Page (`Pupuk Padat` & `Pupuk Cair`)

**Files:**
- Create: `src/components/batches/ActiveBatchCard.tsx`
- Create: `src/components/batches/CreateBatchModal.tsx`
- Create: `src/components/batches/HarvestModal.tsx`
- Create: `src/components/batches/BatchHistoryTable.tsx`
- Create: `src/pages/BatchesPage.tsx`
- Modify: `src/App.tsx` (sambungkan `BatchesPage` ke route `/batches`)
- Test: `src/__tests__/pages/BatchesPage.test.tsx`

**Interfaces:**
- Consumes: `useMonitoring`, `useAuth`, `ConfirmModal`
- Produces: `BatchesPage` lengkap memenuhi FR-05, US-07, dan ADR-0002 (maks 1 aktif per jenis, paralel padat & cair, *all-in / all-out* immutable `inputAmount`, `Catatan Batch` harian, panen & pembatalan, deep-link ke `/history?batchId=<id>`).

- [ ] **Step 1: Tulis failing test `src/__tests__/pages/BatchesPage.test.tsx`**
  - Test: menampilkan 2 kartu paralel untuk `Pupuk Padat` aktif dan `Pupuk Cair` aktif; saat keduanya aktif, tombol buat batch baru per jenis menunjukkan bahwa batch aktif harus diselesaikan dulu (tidak mengizinkan batch `solid` kedua).
  - Test: menambahkan `Catatan Batch` baru pada batch aktif menampilkan catatan tersebut beserta penulis dan waktu, sedangkan `inputAmount` tetap terkunci (tidak ada input edit `inputAmount`).
  - Test: menyelesaikan panen melalui `HarvestModal` (mengisi `harvestYield`) mengubah status batch menjadi `harvested`, memindahkannya ke tabel arsip, dan membuka kembali tombol `"Mulai Batch Pupuk Padat"` untuk membuat batch baru.
  - Test: tombol `"Lihat Riwayat & Export"` pada arsip mengarah ke `/history?batchId=<id>`.

- [ ] **Step 2: Jalankan test untuk memverifikasi gagal**
  - Run: `npx vitest run src/__tests__/pages/BatchesPage.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implementasikan komponen batch & `BatchesPage.tsx`**
  - `CreateBatchModal`: otomatis menyarankan kode unik (`PDT-2026-00X` / `CIR-2026-00X`), satuan otomatis `kg` untuk `Pupuk Padat` dan `L` untuk `Pupuk Cair`, validasi `inputAmount > 0` dan `targetHarvestDate > startDate`.
  - `ActiveBatchCard`: hitung progres hari fermentasi (`Hari ke-X dari Y hari`), tampilkan info bahan masuk terkunci (*all-in / all-out*), form tambah `Catatan Batch`, tombol `"Selesaikan & Catat Panen"`, dan tombol `"Batalkan Batch"` (lewat `ConfirmModal`).
  - `BatchHistoryTable`: tampilkan arsip `harvested` & `cancelled`, rasio hasil/input, jumlah catatan, dan link ke `/history?batchId=...`.

- [ ] **Step 4: Jalankan test untuk memverifikasi lulus**
  - Run: `npx vitest run src/__tests__/pages/BatchesPage.test.tsx && npx tsc --noEmit`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add src/components/batches src/pages/BatchesPage.tsx src/App.tsx src/__tests__/pages/BatchesPage.test.tsx && git commit -m "feat: implement parallel solid and liquid batch management with notes and harvest flow"`

---

### Task 8: History Page — Trend Charts (Recharts), Log Table & Excel-Ready CSV Export

**Files:**
- Create: `src/components/history/HistoryFilterBar.tsx`
- Create: `src/components/history/SensorCharts.tsx`
- Create: `src/components/history/LogTable.tsx`
- Create: `src/pages/HistoryPage.tsx`
- Modify: `src/App.tsx` (sambungkan `HistoryPage` ke route `/history`)
- Test: `src/__tests__/pages/HistoryPage.test.tsx`

**Interfaces:**
- Consumes: `useMonitoring`, `useAuth`, `filterLogsByRange`, `downsampleLogs`, `generateSensorLogsCsv`, `calculateTankLevel`
- Produces: `HistoryPage` lengkap memenuhi FR-06, FR-07, TC-10, US-08, ADR-0002, dan **Review Focus #5**.

- [ ] **Step 1: Tulis failing test `src/__tests__/pages/HistoryPage.test.tsx`**
  - Test **Review Focus #5 (batch aktif tanpa `actualHarvestDate`)**: membuka `/history?batchId=batch_solid_001` (batch aktif) memuat `getSensorLogs(batch.startDate, now)` dan menampilkan tabel log serta mengaktifkan tombol `"Export CSV"`.
  - Test filter `"Rentang Tanggal"`: menampilkan `Log Sensor` mandiri meskipun tidak memilih batch mana pun (mendukung operasi alat tanpa batch aktif).
  - Test **Review Focus #5 (empty state)**: memilih rentang tanggal tanpa log menampilkan pesan kosong yang jelas dan menonaktifkan tombol `"Export CSV"`.
  - Test TC-10 Export CSV: klik `"Export CSV"` memicu unduhan file `.csv` dengan konten berawalan `\uFEFF` (UTF-8 BOM) yang memuat baris log terpilih.

- [ ] **Step 2: Jalankan test untuk memverifikasi gagal**
  - Run: `npx vitest run src/__tests__/pages/HistoryPage.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implementasikan `HistoryFilterBar`, `SensorCharts`, `LogTable`, dan `HistoryPage.tsx`**
  - `SensorCharts`: gunakan Recharts (`LineChart`, `AreaChart`, `ResponsiveContainer`, `Tooltip`, `Legend`, `ReferenceLine` untuk `phMin`/`phMax` & `moistureThreshold`), batasi titik render grafik lewat `downsampleLogs(logs, 300)` agar mulus di ponsel TPST. Tab grafik: `Pupuk Padat`, `Pupuk Cair`, `Level Tangki`, `Daya Listrik`.
  - `LogTable`: paginasi 25 baris per halaman, tampilkan waktu lokal WIB, lencana sumber (`Manual`, `Otomatis`, `Berkala`), parameter inti, dan status aktuator.
  - `HistoryPage`: baca `?batchId=` dari `useSearchParams()`; panggil `repository.getSensorLogs(startMs, endMs, 2000)`; tampilkan catatan informasi bila data mencapai batas 2.000 titik.

- [ ] **Step 4: Jalankan test untuk memverifikasi lulus**
  - Run: `npx vitest run src/__tests__/pages/HistoryPage.test.tsx && npx tsc --noEmit`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add src/components/history src/pages/HistoryPage.tsx src/App.tsx src/__tests__/pages/HistoryPage.test.tsx && git commit -m "feat: implement history trend charts, batch/date log filtering, and UTF-8 BOM CSV export"`

---

### Task 9: Admin Settings Page, Flowchart Simulator Panel, User Management & Full Verification

**Files:**
- Create: `src/components/settings/ThresholdConfigForm.tsx`
- Create: `src/components/settings/DataSourcePanel.tsx`
- Create: `src/components/settings/SimulatorControlPanel.tsx`
- Create: `src/components/settings/UserManagementPanel.tsx`
- Create: `src/pages/SettingsPage.tsx`
- Modify: `src/App.tsx` (sambungkan `SettingsPage` ke route `/settings`)
- Test: `src/__tests__/pages/SettingsPage.test.tsx`

**Interfaces:**
- Consumes: `useAuth`, `useMonitoring`, `ConfirmModal`, `isFirebaseConfigured`, `isProductionFirebaseLocked`
- Produces: `SettingsPage` lengkap memenuhi FR-09, FR-10, US-09, dan penguncian mode produksi.

- [ ] **Step 1: Tulis failing test `src/__tests__/pages/SettingsPage.test.tsx`**
  - Test validasi `ThresholdConfigForm` (**Review Focus #1**): menolak `tankEmptyDistanceCm <= tankFullDistanceCm` dan `phMin >= phMax` dengan pesan error Bahasa Indonesia; menerima perubahan `moistureThreshold` dari `50` ke `5` lalu menyimpannya ke repository.
  - Test `SimulatorControlPanel`: hanya tampil di Mode Simulasi; klik skenario `"pH Asam (5.3)"` dan `"Kelembapan Rendah"` memanggil `triggerSimulationScenario` dan memperbarui state sensor/aktuator.
  - Test `DataSourcePanel`: saat kredensial Firebase belum lengkap, tombol pindah ke `Firebase Live` dinonaktifkan dengan daftar env yang kurang; tombol `"Reset Data Simulasi"` tampil di Mode Simulasi dan meminta `ConfirmModal`; saat `isProductionLocked === true`, saklar kembali ke Mode Simulasi disembunyikan/dikunci dan tombol reset data uji tidak tampil.
  - Test `UserManagementPanel`: Admin dapat menambah akun `Operator TPST` baru di Mode Simulasi dan menonaktifkan/mengaktifkan akun yang ada.

- [ ] **Step 2: Jalankan test untuk memverifikasi gagal**
  - Run: `npx vitest run src/__tests__/pages/SettingsPage.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implementasikan 4 komponen pengaturan & `SettingsPage.tsx`**
  - `ThresholdConfigForm`: input `Ambang Batas Kelembapan (%)` (default `50`, catatan penjelasan kalibrasi `< 5%` vs `< 50%`), `pH Minimum` (`6.0`), `pH Maksimum` (`8.0`), `Jarak Tangki Kosong (cm)`, `Jarak Tangki Penuh / Blind Zone (cm)`, `Kapasitas Tangki (Liter)`, dan `Batas Timeout Offline/Usang (detik)`.
  - `SimulatorControlPanel`: tombol skenario cepat TC-01..TC-11 (`Kondisi Normal`, `Kelembapan Rendah`, `pH Asam (< 6)`, `pH Basa (> 8)`, `pH Ideal (6–8)`, `Perangkat Offline`, `Pembacaan Usang`, `Uji Timeout Perintah 10 dtk`).
  - `DataSourcePanel`: status sumber data, checklist kesiapan `.env`, saklar terkunci di produksi, dan tombol reset demo khusus Mode Simulasi.
  - `UserManagementPanel`: daftar akun beserta peran (`Admin` / `Operator TPST`), toggle aktif/nonaktif, form tambah akun di Mode Simulasi, dan catatan panduan Firebase Console pada Mode Live.

- [ ] **Step 4: Jalankan seluruh test suite, typecheck, dan production build**
  - Run: `npm run test && npx tsc --noEmit && npm run build`
  - Expected: Seluruh unit & integration tests PASS, 0 TypeScript errors, bundle produksi `dist/` terbangun sukses tanpa error.

- [ ] **Step 5: Commit**
  - `git add src/components/settings src/pages/SettingsPage.tsx src/App.tsx src/__tests__/pages/SettingsPage.test.tsx && git commit -m "feat: implement admin settings, simulator control panel, and user management"`
