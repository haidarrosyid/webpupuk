# Product Requirements Document (PRD)
## Website Monitoring & Kontrol Fermentasi Pupuk Organik Cair dan Padat (TPST)

- **Versi Dokumen:** 1.0
- **Tanggal:** 2026-12-07
- **Status:** Siap Review
- **Pemilik Produk / Peneliti TA:** Peneliti Web Dashboard (bersama Partner Hardware ESP32 & Firebase)
- **Dokumen Terkait:** [Spesifikasi Desain Teknis & Manajemen Proyek (SDLC 1–6)](./superpowers/specs/2026-12-06-monitoring-pupuk-design.md) | [GLOSSARY.md](../GLOSSARY.md) | [ADR-0001](./adr/0001-spa-firebase-adapter-without-backend.md) · [ADR-0002](./adr/0002-time-range-batch-log-linking.md) · [ADR-0003](./adr/0003-server-timestamp-over-rtc-for-logic.md)

---

## 1. Latar Belakang & Pernyataan Masalah (*Problem Statement*)

Pengolahan sampah organik di **TPST (Tempat Pengolahan Sampah Terpadu)** menjadi **pupuk organik padat (kompos)** dan **pupuk organik cair (nutrisi)** membutuhkan pemantauan parameter fermentasi secara rutin (N, P, K, suhu, kelembapan, pH, TDS, ketinggian cairan, serta konsumsi daya listrik) dan pengoperasian beberapa aktuator mesin (motor pencacah, pompa air, motor pengaduk, dan dosing nutrisi pH UP/DOWN).

Permasalahan yang dihadapi di lapangan TPST saat ini:
1. **Pemantauan masih bergantung pada pengecekan langsung di panel alat (LCD 20x4):** petugas harus mendatangi mesin terus-menerus untuk mengecek kondisi fermentasi padat maupun cair.
2. **Belum ada pencatatan riwayat & siklus batch yang terstruktur:** data parameter harian selama fermentasi sulit dilacak per batch produksi sehingga menyulitkan evaluasi kualitas panen TPST maupun analisis data pengujian Tugas Akhir (TA).
3. **Risiko keselamatan & kesalahan operasi aktuator:** mesin seperti motor pencacah berisiko jika dinyalakan tanpa pengaman atau tanpa informasi status perangkat secara realtime.
4. **Ketergantungan pengembangan paralel:** sisi hardware ESP32 dan Firebase dikerjakan secara paralel oleh partner sehingga pengembangan web harus mampu berjalan, diuji, dan didemokan lebih dulu tanpa menunggu integrasi akhir.

### Proposisi Nilai (*Value Proposition*)
Menyediakan **satu web dashboard terpadu yang responsif di ponsel petugas TPST maupun laptop peneliti**, yang menampilkan seluruh parameter pupuk padat, pupuk cair, dan daya secara realtime, memungkinkan kendali aktuator aman dengan *Emergency Stop*, mengelola siklus batch produksi padat & cair secara paralel, serta menghasilkan grafik tren dan laporan CSV siap olah untuk operasional TPST dan dokumentasi TA.

---

## 2. Target Pengguna & *User Persona*

### Persona 1: Petugas Operasional TPST (`operator`)
- **Peran:** Staf lapangan TPST yang mengoperasikan mesin fermentasi setiap hari.
- **Perangkat Utama:** Smartphone Android (koneksi 4G / WiFi TPST, sering digunakan di area semi-terbuka/terang).
- **Tujuan:** Melihat kondisi pupuk padat & cair sekilas, memicu pembacaan sensor, menyalakan/mematikan motor pencacah dan pengaduk dengan aman, mencatat batch bahan baku masuk hingga panen, serta mengunduh rekap laporan.
- **Kendala (*Pain Points*):** Tidak terbiasa dengan antarmuka teknis berbahasa Inggris atau tombol kecil yang rawan salah tekan saat tangan kotor/terburu-buru.

### Persona 2: Peneliti / Admin TA (`admin`)
- **Peran:** Mahasiswa penyusun Tugas Akhir yang mengelola konfigurasi sistem, menguji skenario alat, dan menganalisis data hasil fermentasi.
- **Perangkat Utama:** Laptop dan smartphone.
- **Tujuan:** Mengatur ambang batas sensor (kelembapan, rentang pH, dimensi tangki ultrasonik), mendemokan alur sistem dengan simulator sebelum Firebase partner siap, menghubungkan web ke Firebase Live, mengelola akses pengguna, dan mengekspor data historis untuk Bab Pengujian TA.

### Stakeholder Teknis: Partner Hardware & Firebase
- **Peran:** Mengembangkan firmware ESP32, rangkaian sensor/aktuator, dan proyek Firebase Realtime Database + Auth.
- **Kebutuhan:** Kontrak skema JSON Firebase yang jelas, sederhana, dan tidak membebani ESP32 dengan logika manajemen batch.

---

## 3. Tujuan Produk & *Success Metrics* (KPI)

| Kategori | Metrik Keberhasilan | Target | Cara Pengukuran |
|---|---|---|---|
| **Keterpakaian Lapangan** | Petugas TPST berhasil menyelesaikan tugas utama (login, baca sensor, nyalakan pencacah, buat batch, export CSV) tanpa bantuan | >= 90% skenario lulus pada percobaan pertama | Uji UAT *black-box* langsung bersama petugas TPST |
| **Responsivitas Realtime** | Waktu pembaruan UI sejak data masuk di Firebase/simulator | < 2 detik | Pengujian integrasi & stopwatch/log timestamp |
| **Keandalan Keselamatan** | Insiden nyala tidak sengaja pada Motor Pencacah saat *timeout* atau *reset Emergency Stop* | 0 insiden | Uji otomatis rollback 10 dtk, TTL 15 dtk, dan TC-11 |
| **Kesiapan Integrasi** | Jumlah file yang diubah saat migrasi dari Mode Simulasi ke Firebase Partner | <= 2 file (`firebasePaths.ts` & `.env`) | Audit kode saat fase integrasi |
| **Kelengkapan Data TA** | Ketersediaan log historis per batch dalam format CSV siap buka di Excel | 100% batch aktif/selesai dapat diekspor utuh | Verifikasi export CSV (UTF-8 BOM) pada TC-10 |

---

## 4. Ruang Lingkup & Peta Rilis (*Release Roadmap*)

### Rilis 1 — MVP Lengkap (Mode Simulasi & Siap Demo)
Seluruh fitur inti Opsi C berjalan penuh di browser menggunakan `MockMonitoringRepository` + `FlowchartSimulator` (`localStorage`):
- Autentikasi RBAC (Admin & Operator TPST).
- Dashboard terpadu Pupuk Padat, Pupuk Cair, Daya/Sistem + tombol Baca Sensor Manual.
- Kontrol Motor Pencacah (dengan konfirmasi pengaman), Motor Pengaduk (Manual/Auto), & *Emergency Stop* + Reset.
- Manajemen Batch paralel Pupuk Padat & Pupuk Cair (mulai, catatan harian, panen).
- Halaman Riwayat (grafik Recharts + filter Batch/Tanggal + Export CSV UTF-8 BOM).
- Halaman Pengaturan Admin (ambang batas, dimensi tangki, panel skenario simulator, status integrasi Firebase).

### Rilis 2 — Integrasi Firebase Live & Operasional TPST
- Penyesuaian `firebasePaths.ts` terhadap proyek Firebase partner + pengisian `.env.production` (`VITE_DATA_SOURCE=firebase`).
- Pemasangan Firebase Authentication, node `/users/{uid}`, dan Firebase RTDB Security Rules.
- Uji *dry-run* dan beban penuh bersama ESP32 di TPST + deploy produksi di Firebase Hosting / Vercel.

### Di Luar Ruang Lingkup (*Out of Scope* v1)
- Pengembangan firmware C++ ESP32 (tanggung jawab partner).
- Peringatan *overload* otomatis pada PZEM-004T (v1 fokus monitoring & pencatatan daya saja).
- Notifikasi WhatsApp/SMS gateway berbayar.
- Modul penjualan/keuangan, stok gudang lanjutan, dan multi-lokasi TPST.

---

## 5. Prioritas Fitur (*MoSCoW*)

| Prioritas | Kode | Fitur | Alasan |
|---|---|---|---|
| **Must Have (P0)** | F-01 | Login & Pembagian Hak Akses (Operator TPST vs Admin) | Keamanan kendali motor/aktuator mesin |
| **Must Have (P0)** | F-02 | Dashboard Monitoring Realtime (Padat, Cair, Daya/Sistem) | Inti utama proyek TA |
| **Must Have (P0)** | F-03 | Tombol Baca Sensor Manual (`nonce`/`ack`) | Wajib sesuai flowchart sistem |
| **Must Have (P0)** | F-04 | Kontrol Aktuator (Pencacah + Konfirmasi, Pengaduk Manual/Auto, Status Pompa & Dosing) | Inti kontrol sistem otomasi |
| **Must Have (P0)** | F-05 | *Emergency Stop* & Reset dengan Konfirmasi (Operator & Admin) | Keselamatan fisik mesin pencacah di TPST |
| **Must Have (P0)** | F-06 | Data Adapter (`Mock` ↔ `Firebase Live`) + Simulator Flowchart | Kunci agar web selesai dulu sebelum Firebase partner jadi |
| **Should Have (P1)** | F-07 | Manajemen Batch Produksi Paralel (Padat & Cair) | Dipilih pengguna (Opsi C) untuk operasional TPST |
| **Should Have (P1)** | F-08 | Grafik Tren Historis (Recharts), Tabel Log, & Export CSV | Krusial untuk analisis data Bab 4 TA & arsip TPST |
| **Should Have (P1)** | F-09 | Alert Visual (Offline, Data Usang, pH Luar Rentang, Kelembapan Rendah, Level Tangki) | Memudahkan deteksi dini petugas TPST |
| **Should Have (P1)** | F-10 | Pengaturan Admin (Ambang Batas, Dimensi Tangki JSN-SR04T, Kelola Akun Simulasi) | Menghindari nilai ambang di-*hardcode* (termasuk `< 5%` vs `< 50%`) |
| **Could Have (P2)** | F-11 | Panduan Singkat Operator 1 Halaman di Dalam Aplikasi / Docs | Mempercepat adopsi petugas TPST |
| **Won't Have (v1)** | F-12 | Peringatan *Overload* Listrik PZEM-004T & Notifikasi WA | Disepakati monitoring daya saja untuk v1 agar selesai cepat |

---

## 6. *User Stories* & *Acceptance Criteria*

### Epic 1: Autentikasi & Hak Akses (F-01)
- **US-01:** *Sebagai petugas TPST atau Admin, saya ingin masuk menggunakan email dan kata sandi agar mesin fermentasi hanya dapat dikendalikan oleh pihak berwenang.*
  - **Given** pengguna belum login dan membuka `/` atau `/batches`, **When** halaman dimuat, **Then** sistem mengalihkan ke `/login`.
  - **Given** pengguna login sebagai `operator`, **When** mencoba membuka `/settings`, **Then** akses ditolak dan menu Pengaturan tidak ditampilkan.
  - **Given** pengguna login sebagai `admin`, **When** membuka `/settings`, **Then** seluruh panel konfigurasi dan manajemen data dapat diakses.

### Epic 2: Monitoring Realtime & Baca Sensor Manual (F-02, F-03, F-09)
- **US-02:** *Sebagai petugas TPST, saya ingin melihat seluruh data pupuk padat (NPK, suhu, kelembapan), pupuk cair (pH, TDS, level tangki), daya listrik (PZEM-004T), dan status kesiapan ESP32 pada satu layar agar cepat memahami kondisi mesin.*
  - **Given** data sensor terbaru diterima, **When** dashboard dirender di layar HP maupun desktop, **Then** nilai N, P, K, suhu, kelembapan, pH + zona (Asam/Ideal/Basa), TDS, level tangki (% & liter hasil konversi JSN-SR04T), V/A/W/kWh, jam RTC, dan status READY tampil jelas tanpa tumpang tindih.
  - **Given** `lastHeartbeat` melebihi `staleTimeoutSec` (60 dtk) atau `ready = false` (**Perangkat Offline**), **When** dashboard aktif, **Then** banner merah offline/error tampil dan kontrol aktuator manual (kecuali **Emergency Stop**) terkunci.
  - **Given** ESP32 tetap online (`ready = true` dan *heartbeat* aktif) tetapi timestamp data sensor terakhir > 60 dtk (**Pembacaan Usang**), **When** dashboard aktif, **Then** peringatan kuning tampil menyarankan klik **Baca Sensor Manual**, sementara kontrol aktuator manual tetap dapat digunakan.
- **US-03:** *Sebagai petugas TPST, saya ingin menekan tombol Baca Sensor Manual agar mendapatkan pembacaan terkini dari alat sesuai alur sistem.*
  - **Given** ESP32 dalam status READY, **When** pengguna mengklik "Baca Sensor", **Then** web mengirim `readSensorNonce`, menampilkan indikator loading, dan menghentikan loading setelah `ackReadSensorNonce` cocok (atau data baru masuk) serta menampilkan nilai terbaru.

### Epic 3: Kontrol Aktuator & Keselamatan (F-04, F-05)
- **US-04:** *Sebagai petugas TPST, saya ingin menyalakan atau mematikan Motor Pencacah dengan konfirmasi pengaman agar tidak terjadi kecelakaan kerja karena salah tekan.*
  - **Given** Motor Pencacah dalam posisi `OFF`, **When** pengguna menekan tombol ON, **Then** dialog konfirmasi pengaman muncul; perintah hanya dikirim jika pengguna memilih "Ya, Nyalakan".
  - **Given** perintah dikirim ke `/commands`, **When** tidak ada konfirmasi `/actuators/reported` dalam 10 detik, **Then** sistem melakukan *rollback* perintah ke nilai terakhir dan menampilkan pesan gagal.
- **US-05:** *Sebagai Operator TPST, saya ingin mengubah mode 1 unit Motor Pengaduk bersama (untuk Pupuk Padat & Pupuk Cair) antara Otomatis dan Manual agar bisa mengaduk sesuai kebutuhan lapangan.*
  - **Given** mode `OTOMATIS`, **When** Pompa Air menyala atau pH Pupuk Cair selesai dinormalkan ke 6–8, **Then** panel **Aktuator Bersama (Motor Pengaduk)** menampilkan status Pengaduk ON lengkap dengan sisa waktu timer 5 menit.
  - **Given** pengguna mengganti mode ke `MANUAL`, **When** pengguna menyalakan/mematikan pengaduk, **Then** lencana "Override Manual Aktif" tampil dan perintah manual mengesampingkan pemicu otomatis.
- **US-06:** *Sebagai petugas TPST atau Admin, saya ingin menekan tombol Emergency Stop kapan saja (termasuk saat koneksi terputus) dan meresetnya kembali setelah aman agar seluruh aktuator dapat dihentikan seketika.*
  - **Given** kondisi apa pun (online maupun offline), **When** pengguna menekan *Emergency Stop*, **Then** sistem menulis atomik `emergencyStop = true`, `shredder = false`, `mixerManualRun = false`, mematikan seluruh aktuator, dan mengunci tombol kontrol manual.
  - **Given** *Emergency Stop* sedang aktif, **When** Operator TPST atau Admin mengklik "Reset Emergency Stop" dan menyetujui dialog konfirmasi keamanan, **Then** *Emergency Stop* dilepas dengan seluruh motor manual tetap pada posisi `OFF` hingga dinyalakan ulang secara sadar.

### Epic 4: Manajemen Batch Produksi Paralel (F-07)
- **US-07:** *Sebagai petugas TPST, saya ingin menjalankan batch Pupuk Padat dan batch Pupuk Cair secara paralel agar proses fermentasi keduanya terdokumentasi terpisah.*
  - **Given** belum ada batch aktif untuk jenis `solid`, **When** petugas mengisi kode batch, bahan masuk TPST, jumlah, dan target tanggal panen lalu simpan, **Then** batch padat baru berstatus `active` tampil di halaman Batch dan Dashboard, sementara batch `liquid` tetap bisa dibuat secara paralel.
  - **Given** sudah ada 1 batch `solid` berstatus `active`, **When** petugas mencoba membuat batch `solid` kedua, **Then** sistem mencegah pembuatan dan memberi pesan untuk menyelesaikan batch aktif terlebih dahulu.
  - **Given** belum ada **Batch Produksi** aktif (mis. saat uji coba atau kalibrasi alat), **When** Operator TPST atau Admin mengoperasikan tombol Baca Sensor Manual atau kontrol aktuator, **Then** mesin tetap dapat dikendalikan dan **Log Sensor** tetap tersimpan untuk dilihat lewat filter Rentang Tanggal.
  - **Given** sebuah **Batch Produksi** sudah dimulai (*all-in / all-out*), **When** Operator TPST membuka detail batch, **Then** jumlah bahan awal tetap terkunci agar rasio input vs hasil panen akurat, sementara **Catatan Batch** harian tetap dapat ditambahkan.
  - **Given** batch aktif sudah siap panen, **When** Operator TPST mengklik "Selesaikan & Catat Panen" lalu mengisi hasil panen, **Then** status berubah menjadi `harvested` dan batch pindah ke daftar arsip.

### Epic 5: Riwayat, Grafik Tren, & Export CSV (F-08)
- **US-08:** *Sebagai peneliti TA dan petugas TPST, saya ingin melihat grafik perubahan sensor per batch atau rentang tanggal serta mengunduh datanya ke CSV agar dapat dianalisis di Excel untuk laporan TA.*
  - **Given** pengguna memilih sebuah batch (aktif atau selesai) di halaman Riwayat, **When** filter diterapkan, **Then** sistem memuat `/sensorLogs` pada rentang waktu batch tersebut (maks 2.000 titik dengan *downsampling* grafik jika padat) dan menampilkan grafik tren serta tabel log.
  - **Given** daftar log tampil, **When** pengguna mengklik "Export CSV", **Then** browser mengunduh file `.csv` ber-encoding UTF-8 BOM yang rapi saat langsung dibuka di Microsoft Excel.

### Epic 6: Pengaturan Admin & Simulator (F-06, F-10)
- **US-09:** *Sebagai Admin, saya ingin mengubah ambang batas kelembapan, rentang pH, dan dimensi tangki ultrasonik serta menguji skenario flowchart dengan simulator agar web dapat diverifikasi penuh sebelum Firebase partner selesai.*
  - **Given** Admin mengubah `moistureThreshold` (mis. dari `50%` ke `5%` atau sebaliknya) atau ukuran tangki JSN-SR04T dan menyimpan, **Then** kalkulasi alert dan persentase tangki di dashboard langsung menyesuaikan tanpa ubah kode.
  - **Given** build berjalan di Mode Simulasi (`VITE_DATA_SOURCE=mock`), **When** Admin memicu skenario uji (pH `< 6`, pH `> 8`, pH `6–8`, kelembapan rendah, ESP32 offline), **Then** simulator menjalankan perilaku aktuator sesuai flowchart dan banner "MODE SIMULASI" selalu terlihat jelas.
  - **Given** build produksi memakai `VITE_DATA_SOURCE=firebase`, **When** Admin membuka halaman Pengaturan, **Then** saklar kembali ke Mode Simulasi terkunci untuk mencegah kebingungan data di TPST.

---

## 7. Kebutuhan Non-Fungsional & Pengalaman Lapangan
- **Mobile-First TPST:** Navigasi *Bottom Tab Bar* di ponsel, *Sidebar* di desktop; ukuran tombol minimal `44×44 px`; kontras warna tinggi agar terbaca di bawah sinar matahari area TPST.
- **Bahasa Antarmuka:** Bahasa Indonesia yang lugas dan konsisten (mis. "Pupuk Padat", "Pupuk Cair", "Motor Pencacah", "Baca Sensor", "Selesaikan Panen").
- **Biaya Nol:** Dirancang efisien terhadap kuota **Firebase Spark Plan** (log permanen dicatat saat baca manual, perubahan aktuator, dan berkala 15 menit; query dibatasi rentang tanggal/batch).
- **Keterujian:** Logika domain dan komponen utama tercakup uji otomatis (`Vitest` + `React Testing Library`).

---

## 8. Asumsi, Dependensi & Risiko Produk
- **Asumsi:** Koneksi internet/WiFi tersedia di area TPST saat operasional; jika terputus sementara, kontrol otomatis (Pompa Air & Dosing pH) tetap berjalan mandiri di ESP32.
- **Dependensi Utama:** Penyelesaian proyek Firebase RTDB & firmware ESP32 oleh partner sesuai kontrak JSON pada Bagian 2.3 dokumen spesifikasi desain.
- **Mitigasi Keterlambatan Partner:** Seluruh web Rilis 1 berjalan 100% mandiri dengan Mode Simulasi persisten (`localStorage`), sehingga demo bimbingan dan UAT tampilan dapat dilakukan lebih awal.
