# Web Dashboard Monitoring & Kontrol Fermentasi Pupuk Organik TPST UNDIP

Aplikasi web SPA (*Single Page Application*) responsif untuk pemantauan parameter fermentasi secara realtime, pengendalian aktuator mesin secara aman, pengelolaan **Batch Produksi** paralel (**Pupuk Padat** & **Pupuk Cair**), analisis riwayat 5 grafik, serta export laporan CSV pada fasilitas TPST Universitas Diponegoro.

- **Penyusun Web Dashboard:** Muchammad Haidar Rosyid (`21060122140160`), Teknik Elektro UNDIP
- **Penyusun Hardware & Firmware ESP32:** Haryo Tejo Baskoro (`21060122140172`), Teknik Elektro UNDIP
- **Branch Aktif:** `main_2`

---

## 1. Fitur Utama

- **Autentikasi & RBAC (`Admin` dan `Operator TPST`):** Gerbang autentikasi wajib `users/{uid}/active === true` dengan pemantauan live (`onValue`) sehingga pencabutan akses dan perubahan peran berlaku seketika tanpa menunggu login ulang.
- **Dashboard Monitoring Realtime:**
  - **Pupuk Padat:** Sensor NPK 6-in-1 (Nitrogen, Fosfor, Kalium, Suhu Fermentasi, Kelembapan Media terhadap **Ambang Batas**), kontrol manual **Motor Pencacah** dengan **Konfirmasi Pengaman**, dan status otomatis **Pompa Air**.
  - **Pupuk Cair:** Sensor pH (zona Asam/Ideal/Basa), TDS (ppm), konversi jarak ultrasonik JSN-SR04T ke persentase & liter tangki (memperhitungkan *blind zone* 20 cm), serta status otomatis **Dosing pH UP** dan **Dosing pH DOWN**.
  - **Aktuator Bersama (Motor Pengaduk):** 1 unit bersama untuk Pupuk Padat & Pupuk Cair, mendukung mode `Otomatis` (timer 5 menit saat Pompa Air aktif atau pH kembali ideal) dan `Manual` (dengan lencana *Override Manual Aktif*).
  - **Monitoring Daya Listrik (PZEM-004T):** Tegangan (V), Arus (A), Daya Aktif (W), dan Energi Akumulasi (kWh).
- **Keselamatan & Keandalan Kendali:**
  - **Emergency Stop 1-Klik & Offline E-Stop Latch:** Tetap aktif ditekan meski **Perangkat Offline** untuk mengunci `emergencyStop = true`, `shredder = false`, dan `mixerManualRun = false` secara atomik di RTDB (`Pending ACK`) hingga ESP32 kembali online dan direset sadar melalui **Konfirmasi Pengaman**.
  - **Kontrak Desired-vs-Reported & Rollback 10 Detik:** Perintah aktuator manual yang tidak dikonfirmasi ESP32 di `/actuators/reported` dalam 10 detik otomatis dikembalikan (*rollback*) ke state semula.
  - **Otoritas Server Timestamp & `.info/serverTimeOffset`:** Deteksi **Perangkat Offline** dan **Pembacaan Usang** kebal terhadap pergeseran jam lokal browser maupun RTC DS3231 (ADR-0003).
- **Manajemen Batch Produksi Paralel:** Maksimal 1 batch `active` untuk **Pupuk Padat** dan 1 batch `active` untuk **Pupuk Cair** secara bersamaan (*all-in / all-out*), **Catatan Batch** append-only, penyelesaian panen dengan estimasi rasio rendemen, dan pembatalan batch dengan alasan opsional.
- **Riwayat 5 Grafik & Export CSV:** Filter Per Batch (tautan rentang waktu, ADR-0002) atau Rentang Tanggal WIB, 5 tab grafik Recharts (Kelembapan & Suhu, Nutrisi NPK, pH & TDS, Level Tangki, Daya Listrik) dengan *downsampling* cerdas yang menjaga titik ekstrem anomali, serta **Export CSV** UTF-8 BOM yang aman dari *CSV Formula Injection*.
- **Mode Simulasi vs Firebase Live:** Abstraksi `MonitoringRepository` (ADR-0001) memungkinkan demonstrasi penuh tanpa hardware menggunakan 8 skenario simulator flowchart (`localStorage`) dan beralih ke **Firebase Live** melalui konfigurasi `.env`.

---

## 2. Teknologi

- **Frontend:** React 18, TypeScript 5, Vite 6, React Router 6, Tailwind CSS 3, Lucide Icons, Recharts
- **Backend-as-a-Service:** Firebase Authentication (Email/Password), Firebase Realtime Database (`asia-southeast1`), Firebase Hosting
- **Pengujian:** Vitest 2, React Testing Library, JSDOM, Playwright (E2E)

---

## 3. Cara Menjalankan Proyek

### Prasyarat
- Node.js `>= 18` dan `npm`

### Instalasi & Pengembangan Lokal
```bash
npm install
npm run dev
```

### Pengujian & Build Produksi
```bash
npm test
npm run build
```

### Konfigurasi Environment (`.env`)
Salin `.env.example` menjadi `.env` (file `.env` tidak boleh di-commit ke Git):
- `VITE_DATA_SOURCE=mock` untuk Mode Simulasi lokal (default pengembangan & demo).
- `VITE_DATA_SOURCE=firebase` untuk Mode Firebase Live produksi (mengunci saklar kembali ke Mode Simulasi).
- Lengkapi 7 variabel `VITE_FIREBASE_*` dari Firebase Console proyek `fermentasi-pupuk-organik` (lihat [docs/firebase-console-setup.md](./docs/firebase-console-setup.md)).

### Akun Demo (Khusus Mode Simulasi)
- **Admin:** `admin@tpst.id` / `admin123`
- **Operator TPST:** `operator@tpst.id` / `operator123`

---

## 4. Arsitektur Keamanan Firebase RTDB

File [`database.rules.json`](./database.rules.json) menerapkan prinsip *fail-closed* (`.read: false, .write: false` di root) dengan 3 zona otoritas:

1. **Zona 1 - Telemetri (`/device/status`, `/sensors/latest`, `/actuators/reported`, `/sensorLogs`):** Hanya dapat ditulis oleh UID perangkat ESP32 yang terdaftar di node tersembunyi `/deviceAuth/{esp32Uid}: true` (`/sensorLogs` bersifat *append-only* dengan `.indexOn: ["timestamp"]` dan batas query `limitToLast <= 2000`). Pengguna web aktif hanya memiliki hak baca.
2. **Zona 2 - Operasional (`/commands`, `/batches`):** Dapat dibaca dan ditulis oleh pengguna aktif (`users/$uid/active === true`) dengan validasi ketat (`requestedBy === auth.uid`, `requestedAt === now`, larangan kombinasi tidak aman saat E-Stop aktif, serta penulisan `batches/{id}/notes/{noteId}` secara *append-only* selama batch `active`).
3. **Zona 3 - Konfigurasi & RBAC (`/config`, `/users`):** Hak tulis khusus `role === "admin"` dengan pelindung anti-self-lockout (Admin tidak dapat menurunkan role atau menonaktifkan akunnya sendiri).

Header keamanan HTTP (*Clickjacking*, *MIME sniffing*, *Referrer-Policy*, *Permissions-Policy*, dan cache immutable untuk `/assets/**`) dikonfigurasi di [`firebase.json`](./firebase.json) bersama target proyek default di [`.firebaserc`](./.firebaserc).

---

## 5. Pemetaan Kelas UML (`db*`) ke Kode & Firebase RTDB

| Entitas UML (`4-class-diagram-v2`) | Tipe TypeScript (`src/types/monitoring.ts`) | Path RTDB (`src/config/firebasePaths.ts`) |
|---|---|---|
| `dbUser` | `UserProfile` | `/users/{uid}` |
| `dbConfig` | `SystemConfig` | `/config` |
| `dbDeviceStatus` | `DeviceStatus` | `/device/status` |
| `dbSensorLatest` | `SensorSnapshot` | `/sensors/latest` |
| `dbActuatorReported` | `ActuatorReportedState` | `/actuators/reported` |
| `dbActuatorCommand` | `ActuatorCommandState` | `/commands` |
| `dbBatch` & `dbBatchNote` | `Batch` & `BatchNote` | `/batches/{batchId}` & `/batches/{batchId}/notes/{noteId}` |
| `dbSensorLog` | `SensorLog` | `/sensorLogs/{logId}` |

---

## 6. Indeks Dokumen & Diagram

- **Persyaratan & Domain:** [docs/PRD.md](./docs/PRD.md) | [GLOSSARY.md](./GLOSSARY.md)
- **Keputusan Arsitektur (ADR):** [ADR-0001](./docs/adr/0001-spa-firebase-adapter-without-backend.md) | [ADR-0002](./docs/adr/0002-time-range-batch-log-linking.md) | [ADR-0003](./docs/adr/0003-server-timestamp-over-rtc-for-logic.md)
- **Integrasi & Setup Firebase:** [docs/partner-firebase-contract.md](./docs/partner-firebase-contract.md) | [docs/firebase-console-setup.md](./docs/firebase-console-setup.md) | [docs/firebase-setup-seed.json](./docs/firebase-setup-seed.json) | [database.rules.json](./database.rules.json)
- **Diagram UML & Struktur Data (Draw.io 11 Tab):** [docs/diagrams/tpst-undip-semua-diagram.drawio](./docs/diagrams/tpst-undip-semua-diagram.drawio) dan versi editorial di `docs/diagrams/editorial/`
- **Desain Sistem, Wireframe & Mockup:** [design-system/tpst-undip-fermentasi/MASTER.md](./design-system/tpst-undip-fermentasi/MASTER.md) | [docs/diagrams/uml-monitoring-pupuk.figcraft](./docs/diagrams/uml-monitoring-pupuk.figcraft) | [docs/diagrams/prototype-wireframe-tpst.html](./docs/diagrams/prototype-wireframe-tpst.html) | [docs/diagrams/prototype-ui-ux-pro-max.html](./docs/diagrams/prototype-ui-ux-pro-max.html)
