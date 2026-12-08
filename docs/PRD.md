# Product Requirements Document (PRD)
## Website Monitoring & Kontrol Fermentasi Pupuk Organik Cair dan Padat (TPST UNDIP)

- **Versi Dokumen:** 1.1
- **Tanggal:** 2026-12-08
- **Status:** Rilis 1 Selesai / Siap Integrasi Firebase Live
- **Penyusun Web Dashboard (`Admin`):** Muchammad Haidar Rosyid (`21060122140160`) bersama Partner Hardware ESP32 & Firebase (Haryo Tejo Baskoro, `21060122140172`)
- **Dokumen Terkait:** [Spesifikasi Desain Teknis & Manajemen Proyek (SDLC 1-6)](./superpowers/specs/2026-12-06-monitoring-pupuk-design.md) | [GLOSSARY.md](../GLOSSARY.md) | [Kontrak Firebase Partner](./partner-firebase-contract.md) | [Panduan Setup Firebase Console](./firebase-console-setup.md) | [Security Rules](../database.rules.json) | [Master Diagram UML & RTDB (11 Tab)](./diagrams/tpst-undip-semua-diagram.drawio) | [ADR-0001](./adr/0001-spa-firebase-adapter-without-backend.md) · [ADR-0002](./adr/0002-time-range-batch-log-linking.md) · [ADR-0003](./adr/0003-server-timestamp-over-rtc-for-logic.md)

---

## 1. Latar Belakang & Pernyataan Masalah (*Problem Statement*)

Pengolahan sampah organik di **TPST (Tempat Pengolahan Sampah Terpadu)** menjadi **Pupuk Padat** dan **Pupuk Cair** membutuhkan pemantauan parameter fermentasi secara rutin (N, P, K, suhu, kelembapan, pH, TDS, ketinggian cairan, serta konsumsi daya listrik) dan pengoperasian beberapa aktuator mesin (**Motor Pencacah**, **Pompa Air**, **Motor Pengaduk**, **Dosing pH UP**, dan **Dosing pH DOWN**).

Permasalahan yang dihadapi di lapangan TPST saat ini:
1. **Pemantauan masih bergantung pada pengecekan langsung di panel alat (LCD 20x4):** **Operator TPST** harus mendatangi mesin terus-menerus untuk mengecek kondisi fermentasi **Pupuk Padat** maupun **Pupuk Cair**.
2. **Belum ada pencatatan riwayat & Batch Produksi yang terstruktur:** data parameter harian selama fermentasi sulit dilacak per **Batch Produksi** sehingga menyulitkan evaluasi kualitas panen TPST maupun analisis data pengujian Tugas Akhir (TA).
3. **Risiko keselamatan & kesalahan operasi aktuator:** mesin seperti **Motor Pencacah** berisiko jika dinyalakan tanpa **Konfirmasi Pengaman** atau tanpa informasi status perangkat secara realtime.
4. **Ketergantungan pengembangan paralel:** sisi hardware ESP32 dan Firebase dikerjakan secara paralel oleh partner sehingga pengembangan web harus mampu berjalan, diuji, dan didemokan lebih dulu tanpa menunggu integrasi akhir.

### Proposisi Nilai (*Value Proposition*)
Menyediakan **satu web dashboard terpadu yang responsif di ponsel Operator TPST maupun laptop Admin**, yang menampilkan seluruh parameter **Pupuk Padat**, **Pupuk Cair**, dan daya secara realtime, memungkinkan kendali aktuator aman dengan **Emergency Stop** (termasuk *Offline E-Stop Latch*), mengelola **Batch Produksi** **Pupuk Padat** & **Pupuk Cair** secara paralel, serta menghasilkan 5 grafik tren (termasuk Nutrisi NPK) dan laporan CSV siap olah untuk operasional TPST dan dokumentasi TA.

---

## 2. Target Pengguna & *User Persona*

### Persona 1: Operator TPST (`operator`)
- **Peran:** Staf lapangan TPST yang mengoperasikan mesin fermentasi setiap hari.
- **Perangkat Utama:** Smartphone Android (koneksi 4G / WiFi TPST, sering digunakan di area semi-terbuka/terang).
- **Tujuan:** Melihat kondisi **Pupuk Padat** & **Pupuk Cair** sekilas, memicu **Baca Sensor Manual**, menyalakan/mematikan **Motor Pencacah** dan **Motor Pengaduk** dengan aman, mencatat **Batch Produksi** sejak bahan baku masuk hingga panen atau pembatalan, serta mengunduh rekap laporan CSV.
- **Kendala (*Pain Points*):** Tidak terbiasa dengan antarmuka teknis berbahasa Inggris atau tombol kecil yang rawan salah tekan saat tangan kotor/terburu-buru.

### Persona 2: Admin (`admin`)
- **Peran:** Pengelola sistem dan mahasiswa penyusun Tugas Akhir yang mewarisi seluruh hak akses **Operator TPST** sekaligus mengelola konfigurasi sistem, menguji skenario alat, dan menganalisis data hasil fermentasi.
- **Perangkat Utama:** Laptop dan smartphone.
- **Tujuan:** Mengatur **Ambang Batas** sensor (kelembapan, rentang pH, dimensi tangki ultrasonik, dan batas timeout perangkat), mendemokan alur sistem dengan 8 skenario simulator sebelum Firebase partner siap, menghubungkan web ke Firebase Live, mengelola akses akun RBAC (termasuk pendaftaran UID Firebase Live), dan mengekspor data historis untuk Bab Pengujian TA.

### Stakeholder Teknis: Partner Hardware & Firebase
- **Peran:** Mengembangkan firmware ESP32, rangkaian sensor/aktuator, dan proyek Firebase Realtime Database + Auth.
- **Kebutuhan:** Kontrak skema JSON Firebase yang jelas, autentikasi perangkat least-privilege (`/deviceAuth/{esp32Uid}`), dan tidak membebani ESP32 dengan logika manajemen **Batch Produksi**.

---

## 3. Tujuan Produk & *Success Metrics* (KPI)

| Kategori | Metrik Keberhasilan | Target | Cara Pengukuran |
|---|---|---|---|
| **Keterpakaian Lapangan** | **Operator TPST** berhasil menyelesaikan tugas utama (login, **Baca Sensor Manual**, nyalakan **Motor Pencacah**, buat **Batch Produksi**, Export CSV) tanpa bantuan | >= 90% skenario lulus pada percobaan pertama | Uji UAT *black-box* langsung bersama **Operator TPST** |
| **Responsivitas Realtime** | Waktu pembaruan UI sejak data masuk di Firebase/simulator | < 2 detik | Pengujian integrasi & stopwatch/log timestamp |
| **Keandalan Keselamatan** | Insiden nyala tidak sengaja pada **Motor Pencacah** saat *timeout* atau *reset Emergency Stop* | 0 insiden | Uji otomatis rollback 10 dtk, TTL 15 dtk, Offline E-Stop Latch, dan TC-11 |
| **Kesiapan Integrasi** | Jumlah file yang diubah saat migrasi dari Mode Simulasi ke Firebase Partner | <= 2 file (`src/config/firebasePaths.ts` & `.env`) | Audit kode saat fase integrasi |
| **Kelengkapan Data TA** | Ketersediaan **Log Sensor** historis per **Batch Produksi** dalam format CSV aman buka di Excel | 100% batch aktif/selesai dapat diekspor utuh tanpa formula injection | Verifikasi Export CSV (UTF-8 BOM) pada TC-10 |

---

## 4. Ruang Lingkup & Peta Rilis (*Release Roadmap*)

### Rilis 1: MVP Lengkap (Mode Simulasi & Siap Demo) [SELESAI]
Seluruh fitur inti berjalan penuh di browser menggunakan `MockMonitoringRepository` + `flowchartSimulator` (`localStorage`):
- Autentikasi RBAC (**Admin** & **Operator TPST**) dengan pemantauan status `active === true` secara live.
- Dashboard terpadu **Pupuk Padat**, **Pupuk Cair**, Daya/Sistem + tombol **Baca Sensor Manual** (`readSensorNonce` / `ackReadSensorNonce`).
- Kontrol **Motor Pencacah** (dengan **Konfirmasi Pengaman** saat menyalakan), **Motor Pengaduk** (Manual/Otomatis), serta **Emergency Stop** 1-klik + **Offline E-Stop Latch** + Reset via **Konfirmasi Pengaman** (khusus saat perangkat online).
- Manajemen **Batch Produksi** paralel **Pupuk Padat** & **Pupuk Cair** (mulai, **Catatan Batch**, panen dengan estimasi rasio rendemen, dan batalkan batch dengan alasan opsional).
- Halaman Riwayat dengan 5 tab grafik Recharts (termasuk **Nutrisi NPK (Padat)**), filter **Batch Produksi** / Rentang Tanggal WIB, tabel log dengan penanda anomali non-warna, dan **Export CSV** UTF-8 BOM anti-formula-injection.
- Halaman Pengaturan **Admin** (**Ambang Batas**, dimensi tangki JSN-SR04T, timeout perangkat, 8 tombol skenario simulator flowchart, saklar sumber data, dan manajemen akun RBAC untuk Mode Simulasi maupun pendaftaran UID Firebase Live).
- Modal **Panduan Singkat Operator TPST** (SOP 1 halaman) yang dapat diakses dari Sidebar desktop maupun Top Bar mobile.

### Rilis 2: Integrasi Firebase Live & Operasional TPST [SIAP DEPLOY]
- Penyesuaian `src/config/firebasePaths.ts` terhadap proyek Firebase partner + pengisian `.env` produksi (`VITE_DATA_SOURCE=firebase`).
- Pemasangan Firebase Authentication (Email/Password), akun perangkat ESP32 pada `/deviceAuth/{esp32Uid}: true`, node `/users/{uid}`, dan `database.rules.json` fail-closed.
- Uji *dry-run* dan beban penuh bersama ESP32 di TPST + deploy produksi di Firebase Hosting (`firebase.json` & `.firebaserc`).

### Di Luar Ruang Lingkup (*Out of Scope* v1)
- Pengembangan firmware C++ ESP32 (tanggung jawab partner hardware).
- Peringatan *overload* otomatis pada PZEM-004T (v1 fokus monitoring & pencatatan daya saja).
- Tampilan field opsional `solid.ec` (disiapkan di kontrak data, belum ditampilkan di UI v1).
- Notifikasi WhatsApp/SMS gateway berbayar, modul penjualan/keuangan, stok gudang lanjutan, dan multi-lokasi TPST.

---

## 5. Prioritas Fitur (*MoSCoW*)

| Prioritas | Kode | Fitur | Alasan |
|---|---|---|---|
| **Must Have (P0)** | F-01 | Login & Pembagian Hak Akses (**Operator TPST** vs **Admin**) + Live Revocation | Keamanan kendali motor/aktuator mesin |
| **Must Have (P0)** | F-02 | Dashboard Monitoring Realtime (**Pupuk Padat**, **Pupuk Cair**, Daya/Sistem) | Inti utama proyek TA |
| **Must Have (P0)** | F-03 | Tombol **Baca Sensor Manual** (`nonce`/`ack`, timeout 10 dtk) | Wajib sesuai flowchart sistem |
| **Must Have (P0)** | F-04 | Kontrol Aktuator (**Motor Pencacah** + **Konfirmasi Pengaman**, **Motor Pengaduk** Manual/Otomatis, Status **Pompa Air** & **Dosing pH UP/DOWN**) | Inti kontrol sistem otomasi |
| **Must Have (P0)** | F-05 | **Emergency Stop** 1-Klik, **Offline E-Stop Latch**, & Reset via **Konfirmasi Pengaman** (**Operator TPST** & **Admin**) | Keselamatan fisik mesin pencacah di TPST |
| **Must Have (P0)** | F-06 | Data Adapter (`Mock` <-> `Firebase Live`) + 8 Skenario Simulator Flowchart | Kunci agar web selesai dan teruji sebelum Firebase partner siap |
| **Should Have (P1)** | F-07 | Manajemen **Batch Produksi** Paralel (**Pupuk Padat** & **Pupuk Cair**: Mulai, **Catatan Batch**, Panen, Batalkan) | Operasional TPST terstruktur |
| **Should Have (P1)** | F-08 | 5 Tab Grafik Tren Historis Recharts (termasuk NPK), Tabel Log, & **Export CSV** (Anti-Formula-Injection) | Krusial untuk analisis data Bab 4 TA & arsip TPST |
| **Should Have (P1)** | F-09 | Alert Visual (**Perangkat Offline**, **Pembacaan Usang**, pH Luar Rentang, Kelembapan Rendah, Level Tangki) | Memudahkan deteksi dini **Operator TPST** |
| **Should Have (P1)** | F-10 | Pengaturan **Admin** (**Ambang Batas**, Dimensi Tangki JSN-SR04T, Timeout, Kelola Akun RBAC Simulasi & UID Live) | Menghindari nilai ambang di-*hardcode* (termasuk `< 5%` vs `< 50%`) |
| **Could Have (P2)** | F-11 | Panduan Singkat **Operator TPST** 1 Halaman di Dalam Aplikasi | Mempercepat adopsi di lapangan TPST |
| **Won't Have (v1)** | F-12 | Peringatan *Overload* Listrik PZEM-004T & Notifikasi WA | Disepakati monitoring daya saja untuk v1 agar fokus keandalan inti |

---

## 6. *User Stories* & *Acceptance Criteria*

### Epic 1: Autentikasi & Hak Akses (F-01)
- **US-01:** *Sebagai Operator TPST atau Admin, saya ingin masuk menggunakan email dan kata sandi agar mesin fermentasi hanya dapat dikendalikan oleh pihak berwenang.*
  - **Given** pengguna belum login dan membuka `/` atau `/batches`, **When** halaman dimuat, **Then** sistem mengalihkan ke `/login` tanpa berlangganan telemetri RTDB.
  - **Given** pengguna login sebagai `operator`, **When** mencoba membuka `/settings`, **Then** akses ditolak dan menu Pengaturan tidak ditampilkan.
  - **Given** akun pengguna dinonaktifkan (`active = false`) saat sesi sedang berjalan, **When** perubahan terjadi di `/users/{uid}`, **Then** listener live langsung memanggil `signOut()` dan mengarahkan kembali ke `/login`.
  - **Given** pengguna login sebagai `admin`, **When** membuka `/settings`, **Then** seluruh panel konfigurasi, manajemen akun RBAC, dan manajemen sumber data dapat diakses (Admin dicegah menonaktifkan/menurunkan role akunnya sendiri).

### Epic 2: Monitoring Realtime & Baca Sensor Manual (F-02, F-03, F-09)
- **US-02:** *Sebagai Operator TPST, saya ingin melihat seluruh data Pupuk Padat (NPK, suhu, kelembapan), Pupuk Cair (pH, TDS, level tangki), daya listrik (PZEM-004T), dan status kesiapan ESP32 pada satu layar agar cepat memahami kondisi mesin.*
  - **Given** data sensor terbaru diterima, **When** dashboard dirender di layar HP maupun desktop, **Then** nilai N, P, K, suhu, kelembapan, pH + zona (Asam/Ideal/Basa), TDS, level tangki (% & liter hasil konversi JSN-SR04T), V/A/W/kWh, jam RTC, dan status READY tampil jelas tanpa tumpang tindih.
  - **Given** `lastHeartbeat` melebihi `staleTimeoutSec` (default 60 dtk, dihitung dengan offset waktu server `.info/serverTimeOffset`) atau `ready = false` (**Perangkat Offline**), **When** dashboard aktif, **Then** banner merah offline/error tampil dan kontrol aktuator manual (kecuali **Emergency Stop**) terkunci.
  - **Given** ESP32 tetap online (`ready = true` dan *heartbeat* aktif) tetapi timestamp data sensor terakhir > `staleTimeoutSec` (**Pembacaan Usang**), **When** dashboard aktif, **Then** peringatan kuning tampil menyarankan klik **Baca Sensor Manual**, sementara kontrol aktuator manual tetap dapat digunakan.
- **US-03:** *Sebagai Operator TPST, saya ingin menekan tombol Baca Sensor Manual agar mendapatkan pembacaan terkini dari alat sesuai alur sistem.*
  - **Given** ESP32 dalam status READY, **When** pengguna mengklik **Baca Sensor Manual**, **Then** web mengirim `readSensorNonce`, menampilkan indikator loading, dan menghentikan loading setelah `ackReadSensorNonce` cocok (atau timeout 10 detik) serta menampilkan nilai terbaru.

### Epic 3: Kontrol Aktuator & Keselamatan (F-04, F-05)
- **US-04:** *Sebagai Operator TPST, saya ingin menyalakan atau mematikan Motor Pencacah dengan Konfirmasi Pengaman agar tidak terjadi kecelakaan kerja karena salah tekan.*
  - **Given** **Motor Pencacah** dalam posisi `MATI`, **When** pengguna menekan tombol ON, **Then** dialog **Konfirmasi Pengaman** muncul; perintah hanya dikirim jika pengguna memilih "Ya, Nyalakan". Jika perangkat tiba-tiba offline atau E-Stop aktif saat dialog terbuka, modal otomatis tertutup.
  - **Given** perintah dikirim ke `/commands`, **When** tidak ada konfirmasi `/actuators/reported` dalam 10 detik, **Then** sistem melakukan *rollback* perintah ke nilai terakhir dan menampilkan pesan gagal.
- **US-05:** *Sebagai Operator TPST, saya ingin mengubah mode 1 unit Motor Pengaduk bersama (untuk Pupuk Padat & Pupuk Cair) antara Otomatis dan Manual agar bisa mengaduk sesuai kebutuhan lapangan.*
  - **Given** mode `OTOMATIS`, **When** **Pompa Air** menyala atau pH **Pupuk Cair** selesai dinormalkan ke rentang ideal (`phMin` - `phMax`), **Then** panel **Motor Pengaduk** menampilkan status ON lengkap dengan sisa waktu timer 5 menit.
  - **Given** pengguna mengganti mode ke `MANUAL`, **When** pengguna menyalakan atau menahan mati pengaduk, **Then** lencana "Override Manual Aktif" tampil dan perintah manual mengesampingkan pemicu otomatis.
- **US-06:** *Sebagai Operator TPST atau Admin, saya ingin menekan tombol Emergency Stop kapan saja (termasuk saat Perangkat Offline) dan meresetnya kembali setelah perangkat online dan aman agar seluruh aktuator dapat dihentikan seketika.*
  - **Given** kondisi online maupun offline, **When** pengguna menekan **Emergency Stop** (1-klik tanpa modal penghambat), **Then** sistem menulis atomik `emergencyStop = true`, `shredder = false`, `mixerManualRun = false`, mematikan seluruh aktuator (atau mengunci *Offline E-Stop Latch* `Pending ACK` di RTDB saat offline), dan mengunci tombol kontrol manual.
  - **Given** **Emergency Stop** sedang aktif dan perangkat online, **When** **Operator TPST** atau **Admin** mengklik "Reset Emergency Stop" dan menyetujui dialog **Konfirmasi Pengaman**, **Then** **Emergency Stop** dilepas dengan seluruh motor manual tetap pada posisi `MATI` hingga dinyalakan ulang secara sadar. Saat **Perangkat Offline**, tombol Reset tetap dikunci.

### Epic 4: Manajemen Batch Produksi Paralel (F-07)
- **US-07:** *Sebagai Operator TPST, saya ingin menjalankan Batch Produksi Pupuk Padat dan Pupuk Cair secara paralel agar proses fermentasi keduanya terdokumentasi terpisah.*
  - **Given** belum ada batch aktif untuk jenis `solid`, **When** **Operator TPST** mengisi kode batch, bahan masuk TPST, jumlah, dan target tanggal panen lalu simpan, **Then** batch padat baru berstatus `active` tampil di halaman Batch dan Dashboard (dengan `createdBy` UID dan `createdByName`), sementara batch `liquid` tetap bisa dibuat secara paralel.
  - **Given** sudah ada 1 batch `solid` berstatus `active`, **When** pengguna mencoba membuat batch `solid` kedua, **Then** sistem mencegah pembuatan dan memberi pesan untuk menyelesaikan batch aktif terlebih dahulu.
  - **Given** belum ada **Batch Produksi** aktif (mis. saat uji coba atau kalibrasi alat), **When** **Operator TPST** atau **Admin** mengoperasikan tombol **Baca Sensor Manual** atau kontrol aktuator, **Then** mesin tetap dapat dikendalikan dan **Log Sensor** tetap tersimpan untuk dilihat lewat filter Rentang Tanggal.
  - **Given** sebuah **Batch Produksi** sudah dimulai (*all-in / all-out*), **When** **Operator TPST** membuka detail batch, **Then** jumlah bahan awal tetap terkunci agar rasio input vs hasil panen akurat, sementara **Catatan Batch** append-only tetap dapat ditambahkan.
  - **Given** batch aktif sudah siap panen, **When** **Operator TPST** mengklik "Selesaikan & Catat Panen" lalu mengisi hasil panen (dengan pratinjau estimasi rasio rendemen), **Then** status berubah menjadi `harvested` dan batch pindah ke daftar arsip.
  - **Given** batch aktif gagal atau batal diproduksi, **When** **Operator TPST** mengklik "Batalkan Batch", mengisi alasan pembatalan opsional pada dialog **Konfirmasi Tindakan**, dan menyetujuinya, **Then** status berubah menjadi `cancelled`, alasan tercatat di **Catatan Batch**, dan slot jenis pupuk tersebut langsung terbuka kembali.

### Epic 5: Riwayat, 5 Tab Grafik Tren, & Export CSV (F-08)
- **US-08:** *Sebagai Admin dan Operator TPST, saya ingin melihat grafik perubahan sensor (termasuk profil Nutrisi NPK) per Batch Produksi atau rentang tanggal WIB serta mengunduh datanya ke CSV agar dapat dianalisis di Excel untuk laporan TA.*
  - **Given** pengguna memilih sebuah batch (aktif, panen, atau dibatalkan) atau rentang tanggal WIB di halaman Riwayat, **When** filter diterapkan, **Then** sistem memuat `/sensorLogs` pada rentang waktu terkait (maks 2.000 titik dengan *downsampling* grafik <= 300 titik yang tetap mempertahankan nilai ekstrem anomali) dan menampilkan 5 tab grafik tren (`Pupuk Padat`, `Nutrisi NPK`, `Pupuk Cair`, `Level Tangki`, `Daya Listrik`) serta tabel log dengan lencana anomali non-warna.
  - **Given** daftar log tampil, **When** pengguna mengklik **Export CSV**, **Then** browser mengunduh file `.csv` ber-encoding UTF-8 BOM yang telah disanitasi terhadap *CSV Formula Injection* agar aman dibuka langsung di Microsoft Excel.

### Epic 6: Pengaturan Admin & Simulator Flowchart (F-06, F-10)
- **US-09:** *Sebagai Admin, saya ingin mengubah Ambang Batas kelembapan, rentang pH, dimensi tangki ultrasonik, dan batas timeout perangkat, mengelola akun RBAC, serta menguji 8 skenario flowchart dengan simulator agar web dapat diverifikasi penuh sebelum Firebase partner selesai.*
  - **Given** **Admin** mengubah `moistureThreshold` (mis. dari `50%` ke `5%` atau sebaliknya), rentang pH, ukuran tangki JSN-SR04T, atau `staleTimeoutSec` dan menyimpan, **Then** kalkulasi alert dan persentase tangki di dashboard langsung menyesuaikan tanpa ubah kode.
  - **Given** build berjalan di Mode Simulasi (`VITE_DATA_SOURCE=mock`), **When** **Admin** memicu salah satu dari 8 skenario uji (`normal`, `low_moisture`, `acid_ph`, `alkaline_ph`, `ideal_ph_mix`, `stale_reading`, `device_offline`, `command_timeout`), **Then** simulator menjalankan perilaku aktuator sesuai flowchart dan banner "MODE SIMULASI" selalu terlihat jelas.
  - **Given** build produksi memakai `VITE_DATA_SOURCE=firebase`, **When** **Admin** membuka halaman Pengaturan, **Then** saklar kembali ke Mode Simulasi dan tombol reset simulasi terkunci untuk mencegah kebingungan data di TPST, sementara panel RBAC menampilkan alur pendaftaran UID Firebase Auth.

---

## 7. Kebutuhan Non-Fungsional & Pengalaman Lapangan
- **Mobile-First TPST:** Navigasi *Bottom Tab Bar* di ponsel (dengan tombol `Panduan` & `Keluar` di Top Bar), *Sidebar* di desktop; ukuran tombol minimal `44x44 px`; kontras warna WCAG AA (>= 4.5:1 teks, >= 3:1 elemen non-teks) agar terbaca di bawah sinar matahari area TPST.
- **Bahasa Antarmuka:** Bahasa Indonesia yang lugas dan konsisten mengikuti [GLOSSARY.md](../GLOSSARY.md) ("Pupuk Padat", "Pupuk Cair", "Motor Pencacah", "Baca Sensor Manual", "Catatan Batch", "Selesaikan & Catat Panen").
- **Biaya Nol:** Dirancang efisien terhadap kuota **Firebase Spark Plan** (log permanen dicatat saat **Baca Sensor Manual**, perubahan aktuator, dan berkala 15 menit; query dibatasi rentang tanggal/batch maksimum 2.000 baris).
- **Keterujian:** Logika domain, kontrak Firebase, dan alur halaman utama tercakup uji otomatis (`Vitest` + `React Testing Library`) serta audit E2E visual responsif (Playwright).

---

## 8. Asumsi, Dependensi & Risiko Produk
- **Asumsi:** Koneksi internet/WiFi tersedia di area TPST saat operasional; jika terputus sementara, kontrol otomatis (**Pompa Air** & **Dosing pH UP/DOWN**) tetap berjalan mandiri di ESP32 dan perintah **Emergency Stop** tetap terkunci di RTDB hingga koneksi pulih.
- **Dependensi Utama:** Penyelesaian proyek Firebase RTDB & firmware ESP32 oleh partner sesuai kontrak JSON pada [docs/partner-firebase-contract.md](./partner-firebase-contract.md) dan setup [docs/firebase-console-setup.md](./firebase-console-setup.md).
- **Mitigasi Keterlambatan Partner:** Seluruh web Rilis 1 berjalan 100% mandiri dengan Mode Simulasi persisten (`localStorage`), sehingga demo bimbingan dan UAT tampilan dapat dilakukan kapan saja.
