# Spesifikasi Desain Perangkat Lunak & Manajemen Proyek
## Website Monitoring dan Kontrol Sistem Fermentasi Pupuk Organik Cair & Padat (TPST)

- **Tanggal:** 2026-12-06
- **Status:** Draf — Menunggu Review & Persetujuan Pengguna
- **Konteks Proyek:** Tugas Akhir (TA) — Website Monitoring & Kontrol Pembuatan Pupuk Organik Cair dan Padat berbasis ESP32, Web Dashboard, dan Firebase
- **Lokasi Proyek:** `e:\webta`

---

## Ringkasan Eksekutif & Konteks

### Tujuan & Alasan (*Intent & Why*)
Website ini dibuat sebagai bagian dari Tugas Akhir untuk membantu **petugas TPST (Tempat Pengolahan Sampah Terpadu)** dan **peneliti/admin TA** memantau kondisi fermentasi pupuk organik cair dan padat serta mengendalikan aktuator mesin pengolahan secara realtime. Seluruh data sensor dan kontrol aktuator dari sistem otomasi ESP32 ditampilkan dalam satu alur yang mudah dipahami oleh petugas lapangan, sekaligus menyediakan pencatatan batch produksi, grafik tren historis, dan export laporan untuk operasional TPST serta analisis data TA.

Saat pengembangan web dimulai, **bagian hardware ESP32 dan database Firebase dikerjakan oleh partner tim dan belum selesai**. Oleh karena itu, website dirancang agar dapat dibangun, diuji, dan didemokan secara penuh lebih dulu menggunakan **mode simulasi (mock)**, disertai **Kontrak Struktur Data JSON Firebase** agar proses integrasi saat Firebase partner selesai berlangsung cepat tanpa membongkar kode antarmuka.

### Goals, Non-Goals, & Anti-Goals
- **Goals (Target Keberhasilan):**
  1. Menampilkan seluruh data monitoring sensor (pupuk padat, pupuk cair, energi/mesin) dan kontrol aktuator sesuai flowchart dalam satu alur dashboard yang responsif (HP petugas TPST dan laptop).
  2. Mendukung **Manajemen Batch Produksi Penuh** secara paralel untuk jalur **Pupuk Padat** dan **Pupuk Cair** (mulai batch, input bahan masuk, catatan lapangan, progres hari fermentasi, pencatatan hasil panen).
  3. Menyediakan grafik tren historis, tabel riwayat sensor/aktuator, dan export data CSV siap buka di Excel untuk lampiran pengujian TA & laporan TPST.
  4. Menerapkan autentikasi 2 peran (**Admin/Peneliti** dan **Operator TPST**) untuk keamanan kendali mesin.
  5. Mengisolasi koneksi data lewat **Data Adapter Layer** (`Mock` ↔ `Firebase Live`) dan menyediakan kontrak skema JSON RTDB yang jelas bagi partner.
- **Non-Goals (Di Luar Ruang Lingkup Web):**
  - Pengembangan firmware C++/Arduino pada ESP32 (tanggung jawab partner; dokumen ini hanya menetapkan kontrak data dan perilaku komunikasi).
  - Pembangunan server backend custom atau database relasional (MySQL/PostgreSQL) tersendiri.
  - Fitur penjualan/keuangan, stok gudang lanjutan, atau manajemen banyak lokasi TPST.
  - Pengiriman notifikasi berbayar (SMS/WhatsApp gateway); peringatan cukup ditampilkan secara visual di dalam website.
- **Anti-Goals (Kondisi Gagal Meskipun Teknisnya Berjalan):**
  - Antarmuka terlalu rumit sehingga petugas TPST ragu atau rawan salah klik pada aktuator berisiko (seperti Motor Pencacah).
  - Perubahan nama path/key dari Firebase partner memaksa perombakan besar pada komponen UI.
  - Tombol kontrol menampilkan status "ON" seolah mesin menyala padahal ESP32 sedang offline atau gagal mengeksekusi perintah.
  - Pengguna tidak menyadari bahwa web sedang berjalan dalam mode data simulasi (tercampur dengan data lapangan asli).

### Batasan Proyek (*Constraints*)
- Tidak ada syarat teknologi khusus dari kampus/pembimbing; prioritas **selesai secepatnya**.
- Lingkungan lokal terverifikasi: **Node.js v25.8.2**, **npm 11.11.1**, **Git 2.44.0** (OS Windows).
- Biaya operasional diupayakan **gratis** (Firebase Spark Plan dan Firebase Hosting / Vercel Free).
- Pengembangan web berjalan mendahului kesiapan Firebase dan perangkat keras ESP32 dari partner.

### Pemisahan Keputusan Pengguna vs Keputusan Desain (Usulan)
| Aspek | Sumber Keputusan | Keterangan |
|---|---|---|
| Domain TA (monitoring pupuk cair & padat TPST), pengguna (petugas TPST & peneliti), alur monitoring + kontrol terlihat penuh | **Keputusan Pengguna** | Berdasarkan penjelasan pengguna & flowchart sistem |
| Web dibangun duluan, Firebase dikerjakan partner (tarik nanti) | **Keputusan Pengguna** | Menjadi dasar arsitektur Data Adapter + Mode Simulasi |
| Cakupan fitur **Opsi C** (Realtime + Riwayat/Export + Login + Manajemen Batch Penuh) | **Keputusan Pengguna** | Dipilih eksplisit |
| Arsitektur **Pendekatan 1** (React + Vite + TypeScript + Tailwind + Firebase Adapter) | **Keputusan Pengguna** | Dipilih eksplisit |
| *Emergency Stop* mematikan seluruh aktuator & dapat di-reset dari web dengan konfirmasi oleh Petugas TPST maupun Admin; PZEM-004T fokus monitoring & pencatatan saja pada v1 | **Keputusan Pengguna** | Dikonfirmasi untuk menyesuaikan SOP operasional TPST |
| Pengelompokan 3 panel (Padat, Cair, Daya/Sistem), RBAC 2 role, Batch paralel padat/cair, Kontrak RTDB berbasis *time-range* untuk log batch, *desired vs reported state* + rollback 10 dtk + TTL firmware 15 dtk, Firebase Server Timestamp + `ackReadSensorNonce`, frekuensi log 15 menit + perubahan aktuator, saklar sumber data dikunci di produksi, reset in-app khusus Mode Simulasi, default ambang kelembapan `50%` (konfigurabel), serta jadwal 4 fase | **Keputusan Desain (Usulan)** | Dirancang agar aman, selaras dengan ESP32, hemat kuota Spark Plan, dan mudah diuji; silakan koreksi saat review |
| Detail palet warna akhir, tata letak komponen mikro, versi minor library, dan data awal (*seed*) simulasi | **Diserahkan ke Builder** | Selama memenuhi standar kontras tinggi, mobile-first, dan seluruh syarat di dokumen ini |

---

## 1. Requirement Analysis (Analisis Kebutuhan)

### 1.1 Aktor & Matriks Hak Akses (RBAC)
Sistem memiliki 2 peran (*role*) pengguna yang wajib login sebelum mengakses dashboard:

| Fitur / Aksi | Operator TPST (`operator`) | Admin / Peneliti (`admin`) |
|---|:---:|:---:|
| Login / Logout & melihat profil sendiri | Ya | Ya |
| Melihat monitoring realtime seluruh sensor (Padat, Cair, Daya/Sistem) | Ya | Ya |
| Menekan tombol **Baca Sensor (Manual)** | Ya | Ya |
| Mengendalikan **Motor Pencacah** (ON/OFF dengan konfirmasi pengaman) | Ya | Ya |
| Mengubah mode **Motor Pengaduk** (Manual/Otomatis) & ON/OFF Manual | Ya | Ya |
| Mengaktifkan & mereset **Emergency Stop** (hentikan semua aktuator; reset dengan dialog konfirmasi) | Ya | Ya |
| Membuat, mencatat progres, dan menyelesaikan/panen **Batch Padat & Cair** | Ya | Ya |
| Melihat grafik tren, tabel riwayat, dan **Export CSV** | Ya | Ya |
| Mengubah konfigurasi ambang batas (kelembapan, pH min/max, dimensi tangki) | Tidak | Ya |
| Mengganti sumber data (**Mode Simulasi** ↔ **Firebase Live** pada build non-produksi) & kontrol panel simulator | Tidak | Ya |
| Mengelola daftar pengguna & reset data uji *(in-app hanya pada Mode Simulasi)* | Tidak | Ya |

### 1.2 Pemetaan Sensor & Aktuator Berdasarkan Flowchart
Berdasarkan *Diagram Alir Sistem Fermentasi Pupuk Organik* dan [GLOSSARY.md](../../../GLOSSARY.md), komponen perangkat keras dipetakan ke 4 kelompok logis pada website:

#### A. Kelompok Pupuk Padat
| Komponen | Jenis | Parameter & Satuan | Mode Kontrol & Perilaku |
|---|---|---|---|
| Sensor NPK 6-in-1 | Sensor | N (`mg/kg`), P (`mg/kg`), K (`mg/kg`), Suhu (`°C`), Kelembapan (`%`), *opsional* EC (`µS/cm`) | Dibaca saat **Baca Sensor Manual** (dan berkala sesuai kontrak partner) |
| Motor Pencacah | Aktuator | Status `ON` / `OFF` | **Manual via Web** (wajib **Konfirmasi Pengaman** sebelum `ON`) |
| Pompa Air | Aktuator | Status `ON` / `OFF` | **Otomatis (ESP32):** `ON` jika kelembapan `< threshold`, `OFF` jika `>= threshold` |

#### B. Kelompok Pupuk Cair
| Komponen | Jenis | Parameter & Satuan | Mode Kontrol & Perilaku |
|---|---|---|---|
| Sensor pH (via ADS1115) | Sensor | Nilai pH (`0.0 – 14.0`) | Zona indikator: `< 6` (Asam), `6–8` (Ideal), `> 8` (Basa) |
| Sensor TDS (via ADS1115) | Sensor | TDS (`ppm`) | Monitoring kepekatan **Pupuk Cair** |
| Ultrasonik JSN-SR04T | Sensor | Jarak permukaan (`cm`) → dikonversi ke Level (`%`) & Volume (`Liter`) | Memperhitungkan *blind zone* sensor JSN-SR04T (~20–25 cm) lewat konfigurasi dimensi tangki |
| Dosing pH UP | Aktuator | Status `ON` / `OFF` | **Otomatis (ESP32):** `ON` jika `pH < 6` (**Dosing pH DOWN** mati) |
| Dosing pH DOWN | Aktuator | Status `ON` / `OFF` | **Otomatis (ESP32):** `ON` jika `pH > 8` (**Dosing pH UP** mati) |

#### C. Kelompok Aktuator Bersama (Pupuk Padat & Pupuk Cair)
| Komponen | Jenis | Parameter & Satuan | Mode Kontrol & Perilaku |
|---|---|---|---|
| Motor Pengaduk *(1 unit bersama)* | Aktuator | Mode `MANUAL` / `AUTO`, Status `ON` / `OFF`, sisa timer (`detik`) | **Manual / Otomatis via Web:** di mode `MANUAL`, ON/OFF langsung dari web; di mode `AUTO`, menyala 5 menit lalu mati ketika **Pompa Air** menyala (Pupuk Padat) atau setelah pH **Pupuk Cair** kembali ke rentang ideal `6–8` |

#### D. Kelompok Status Mesin, Waktu & Energi
| Komponen | Jenis | Parameter & Satuan | Perilaku di Web |
|---|---|---|---|
| PZEM-004T | Sensor | Daya (`W`), Tegangan (`V`), Arus (`A`), Energi (`kWh`) | Monitoring & pencatatan konsumsi listrik sistem *(tanpa peringatan overload pada v1)* |
| RTC DS3231 | Modul Waktu | Timestamp perangkat (`YYYY-MM-DD HH:mm:ss`) | Ditampilkan sebagai waktu pembacaan terakhir perangkat |
| Pilot Lamp READY / LCD 20x4 | Status Sistem | Status inisialisasi (`READY` / `ERROR`) + pesan error + status online (*heartbeat*) | Banner status sistem di header dashboard |
| Tombol Baca Sensor Manual | Perintah Web | Trigger pembacaan manual | Mengirim request baca sensor ke Firebase & menampilkan status menunggu pembaruan data |

### 1.3 Aturan Bisnis Kritis & Penanganan Celah Flowchart
Delapan aturan berikut menjadi dasar perilaku sistem sekaligus kontrak kesepakatan antara sisi Web dan partner ESP32 untuk mencegah bug lapangan:

1. **Sinkronisasi Baca Sensor Manual, Perangkat Offline, & Pembacaan Usang (*Stale Reading*):**
   - Flowchart menetapkan pembacaan sensor dipicu tombol manual di web, sementara kontrol Pompa Air dan Dosing pH berjalan otomatis dalam siklus berulang.
   - **Resolusi Desain:** Web menyediakan tombol **Baca Sensor Manual** sesuai flowchart, sekaligus merekomendasikan pada kontrak partner agar ESP32 tetap memperbarui pembacaan sensor secara internal/berkala (mis. tiap 5–10 detik saat aktuator otomatis aktif) sehingga pompa tidak telat berhenti memakai data lama.
   - **Pemisahan Tegas 2 Kondisi Status:**
     - **Perangkat Offline** (`ready = false` atau `lastHeartbeat` melampaui `staleTimeoutSec` / 60 dtk): banner merah tampil dan **seluruh kontrol manual dikunci** (kecuali **Emergency Stop**).
     - **Pembacaan Usang (*Stale Reading*)** (ESP32 tetap online & `READY`, tetapi timestamp data sensor terakhir > 60 dtk karena belum ada **Baca Sensor Manual** baru): **hanya menampilkan peringatan kuning** agar Operator TPST menekan *Baca Sensor Manual*; **kontrol manual tetap dapat digunakan**.
2. **Aturan Keselamatan *Emergency Stop*:**
   - **Cakupan:** Saat **Emergency Stop** diaktifkan, sistem **menghentikan seluruh aktuator** (**Motor Pencacah**, **Motor Pengaduk**, **Pompa Air**, **Dosing pH UP**, dan **Dosing pH DOWN**).
   - **Penulisan Atomik Anti-Restart:** Web secara atomik menulis `commands.emergencyStop = true`, `commands.shredder = false`, dan `commands.mixerManualRun = false` agar Motor Pencacah dan Motor Pengaduk tidak pernah menyala kembali secara tiba-tiba ketika Emergency Stop dilepas.
   - **Tetap Aktif Saat Perangkat Offline:** Berbeda dari kontrol aktuator lain yang dikunci saat **Perangkat Offline**, tombol **Emergency Stop tetap dapat diklik** agar perintah berhenti segera terkunci di RTDB begitu konektivitas ESP32 pulih.
   - **Alur Reset:** Baik **Operator TPST (`operator`)** maupun **Admin (`admin`)** dapat melepas Emergency Stop dari web melalui **Konfirmasi Pengaman** (memastikan area mesin aman). Setelah dilepas (`commands.emergencyStop = false`), seluruh aktuator manual tetap berada pada posisi `OFF` hingga diaktifkan manual oleh pengguna, sedangkan logika otomatis (Pompa Air & Dosing pH) kembali aktif normal.
3. **Hierarki Prioritas Motor Pengaduk (1 Unit Bersama):**
   - Karena 1 unit **Motor Pengaduk** dapat dipicu dari 3 kondisi (Manual Web, Otomatis saat Pompa Air ON, Otomatis 5 menit saat pH 6–8), urutan prioritas yang diterapkan adalah:
     1. **Emergency Stop / Perangkat Offline** (tertinggi — seluruh aktuator berhenti saat E-Stop; kontrol manual dikunci saat Perangkat Offline).
     2. **Mode `MANUAL` via Web** (mengesampingkan pemicu otomatis sampai dikembalikan ke `AUTO`; UI menampilkan lencana "Override Manual Aktif").
     3. **Mode `AUTO`** (ESP32 menjalankan timer 5 menit ketika Pompa Air ON atau setelah pH kembali ke 6–8; jika keduanya bertemu, timer 5 menit di-reset bukan dimatikan lebih awal).
4. **Konfigurasi Ambang Batas Kelembapan (`< 5%` vs `< 50%`):**
   - Pada flowchart tertulis `Kelembapan < 5%`, namun fermentasi Pupuk Padat umumnya memerlukan kelembapan sekitar `40%–60%`.
   - **Resolusi Desain:** Ambang kelembapan tidak di-*hardcode*, melainkan disimpan di `/config/moistureThreshold` dengan **nilai default usulan `50%`** dan dapat diubah langsung oleh Admin di halaman Pengaturan (termasuk diset ke `5%` apabila kalibrasi alat memang menggunakan skala tersebut).
5. **Umpan Balik *Desired vs Reported State*, Timeout Rollback, & Firmware TTL *(Keputusan Desain)*:**
   - Saat Operator TPST mengklik tombol aktuator, web menulis perintah ke `/commands` (*desired state*) disertai `requestedAt` (Firebase Server Timestamp) dan menampilkan indikator *"Menunggu konfirmasi alat..."*.
   - Tampilan tombol berubah ke status final ketika `/actuators/reported` mengonfirmasi perubahan.
   - Jika tidak ada konfirmasi dalam **10 detik (*timeout*)**, web **otomatis mengembalikan (*rollback*) nilai `/commands/{field}` ke nilai terakhir dari `/actuators/reported`** dan menampilkan pesan kegagalan. Sebagai pengaman lapis kedua di sisi kontrak partner, firmware ESP32 juga **wajib mengabaikan perintah `shredder = true` atau `mixerManualRun = true` jika usia `requestedAt` > 15 detik (TTL)** agar mesin tidak tiba-tiba menyala saat WiFi tersambung kembali.
6. **Otoritas Timestamp & Konfirmasi Baca Sensor Manual *(Keputusan Desain — lihat [ADR-0003](../../adr/0003-server-timestamp-over-rtc-for-logic.md))*:**
   - Untuk mencegah error pergeseran jam DS3231 atau zona waktu WIB/UTC+7, seluruh timestamp komputasi (`device.status.lastHeartbeat`, `sensors.latest.timestamp`, `sensorLogs.{id}.timestamp`, `commands.requestedAt`) **wajib menggunakan Firebase Server Timestamp (`{ ".sv": "timestamp" }`)** pada mode Live; sedangkan `device.status.rtcTime` tetap disimpan sebagai string tampilan dari RTC DS3231 sesuai flowchart.
   - Untuk memastikan tombol **Baca Sensor Manual** tidak salah dianggap selesai oleh pembacaan berkala, `sensors.latest` menyertakan field `ackReadSensorNonce` yang memantulkan `commands.readSensorNonce` yang telah dieksekusi ESP32 (dengan *fallback* pembandingan kenaikan `timestamp` jika partner belum mengirim `ackReadSensorNonce`).
7. **Frekuensi Pencatatan `/sensorLogs` vs `/sensors/latest` *(Keputusan Desain)*:**
   - `/sensors/latest` diperbarui saat klik manual dan setiap **5–10 detik** selama aktuator otomatis aktif (hanya menimpa 1 node kecil sehingga hemat kuota).
   - `/sensorLogs/{pushId}` (riwayat permanen) hanya ditambahkan pada 3 pemicu: **(a)** klik **Baca Sensor Manual**, **(b)** setiap perubahan status aktuator (`ON`↔`OFF`), dan **(c)** interval berkala **tiap 15 menit**. Untuk 1 batch berdurasi 14 hari, jumlah data hanya ~1.350–1.800 baris (< 1 MB), tetap aman di Firebase Spark Plan dan ringan di HP; di sisi web diterapkan batas query maks `2.000` titik per tampilan dengan *downsampling* otomatis untuk grafik Recharts bila terlampaui.
8. **Aturan Domain Batch Produksi *(Keputusan Pengguna — lihat [ADR-0002](../../adr/0002-time-range-batch-log-linking.md))*:**
   - Setiap **Batch Produksi** bersifat *all-in / all-out* (bahan baku dimasukkan sekali di awal dengan jumlah `inputAmount` tetap hingga batch dipanen atau dibatalkan) agar rasio input vs hasil panen akurat.
   - Pengoperasian mesin (baca sensor, kontrol aktuator) dan pencatatan **Log Sensor** tetap berjalan mandiri meskipun belum ada **Batch Produksi** aktif, sehingga proses uji alat/kalibrasi tidak terblokir dan riwayat tetap dapat dilihat melalui filter Rentang Tanggal.

### 1.4 Daftar Kebutuhan Fungsional (*Functional Requirements*)
- **FR-01 (Autentikasi & Otorisasi):** Pengguna wajib login dengan email dan kata sandi; sistem membatasi tampilan dan aksi sesuai role (`admin` atau `operator`).
- **FR-02 (Monitoring Realtime Terpadu):** Dashboard menampilkan seluruh parameter sensor pupuk padat, pupuk cair, energi listrik, status kesiapan ESP32, dan waktu terakhir diperbarui secara realtime.
- **FR-03 (Trigger Baca Sensor Manual):** Pengguna dapat menekan tombol **Baca Sensor** untuk memicu siklus pembacaan baru pada ESP32 dan melihat indikator progres hingga data terbaru diterima.
- **FR-04 (Kontrol Aktuator & Pengaman):** Pengguna dapat mengendalikan Motor Pencacah (`ON`/`OFF` dengan modal konfirmasi pengaman), memilih mode Motor Pengaduk (`MANUAL`/`AUTO`) serta kontrol `ON`/`OFF` saat manual, dan mengaktifkan tombol **Emergency Stop**; sistem menampilkan status realtime Pompa Air dan Dosing Pump pH UP/DOWN beserta penyebab otomatisnya.
- **FR-05 (Manajemen Batch Produksi Paralel):** Pengguna dapat membuat dan mengelola maksimal 1 batch aktif untuk **Pupuk Padat** dan 1 batch aktif untuk **Pupuk Cair** secara bersamaan, mencatat bahan baku masuk (jenis & berat/volume), estimasi tanggal panen, catatan kejadian harian, serta menutup batch dengan input hasil panen.
- **FR-06 (Riwayat & Grafik Tren):** Pengguna dapat melihat grafik tren parameter sensor (NPK, suhu & kelembapan, pH & TDS, level tangki, daya listrik) dan tabel riwayat pembacaan berdasarkan filter **Batch** atau **Rentang Tanggal**.
- **FR-07 (Export Laporan CSV):** Pengguna dapat mengunduh data riwayat sensor (per batch atau rentang tanggal terpilih) dalam format `.csv` dengan encoding UTF-8 BOM agar langsung rapi saat dibuka di Microsoft Excel.
- **FR-08 (Peringatan Visual / Alert):** Sistem menampilkan banner/notifikasi peringatan apabila ESP32 offline/error, data sensor usang (*stale*), pH berada di luar rentang ideal, kelembapan di bawah ambang batas, atau level cairan tangki hampir habis (`< 15%`) / penuh (`> 95%`).
- **FR-09 (Pengaturan Admin & Sumber Data):** Admin dapat mengatur parameter ambang batas, dimensi tangki ultrasonik, memilih sumber data (**Mode Simulasi** atau **Firebase Live**), serta melihat status koneksi konfigurasi Firebase.
- **FR-10 (Simulator IoT Terpadu):** Saat berjalan di **Mode Simulasi**, sistem menyediakan banner penanda jelas "MODE SIMULASI" serta panel simulasi (khusus Admin) untuk memicu skenario flowchart (kelembapan rendah, pH asam `< 6`, pH basa `> 8`, pH ideal `6–8`, ESP32 offline/error) sehingga seluruh alur web bisa diuji dan didemokan sebelum Firebase partner siap.

### 1.5 Kebutuhan Non-Fungsional (*Non-Functional Requirements*)
- **NFR-01 (Performa & Latensi):** Pembaruan tampilan UI dari event data masuk maksimal `< 1 detik` (lokal/Firebase listener realtime); waktu muat halaman awal `< 3 detik` pada jaringan 4G standar.
- **NFR-02 (Responsivitas & Keterpakaian Lapangan):** Desain *mobile-first* yang nyaman dipakai di ponsel petugas TPST (area sentuh tombol minimal `44×44 px`, teks berlabel Bahasa Indonesia jelas, kontras tinggi untuk area terang/semi-terbuka) sekaligus lapang di layar laptop/desktop.
- **NFR-03 (Keamanan):** Kontrol aktuator tidak dapat diakses tanpa login; pada mode Firebase Live, proteksi penegakan role dilakukan melalui **Firebase RTDB Security Rules**; aksi berisiko tinggi (Motor Pencacah & Emergency Stop) memiliki pengaman konfirmasi.
- **NFR-04 (Isolasi Integrasi Partner):** Perubahan struktur path/key Firebase dari partner hanya berdampak pada maksimal 2 file (`firebasePaths.ts` dan `FirebaseMonitoringRepository.ts`), tanpa menyentuh komponen halaman UI.
- **NFR-05 (Reliabilitas Data Simulasi):** Perubahan batch, konfigurasi, catatan, dan riwayat pada Mode Simulasi tersimpan persisten di `localStorage` browser sehingga tidak hilang saat halaman dimuat ulang, dengan tombol reset demo kapan saja.
- **NFR-06 (Keterujian):** Seluruh logika domain kritis (kalkulasi ultrasonik, evaluasi pH/kelembapan, prioritas kontrol, export CSV, dan perilaku repository) tercakup oleh *automated test*.

---

## 2. System Design (Perancangan Sistem)

### 2.1 Pendekatan Arsitektur yang Dipertimbangkan (*Approaches*)
Sebelum menetapkan arsitektur, tiga pendekatan nyata dibandingkan (opsi backend custom Laravel/Express + MySQL dicoret karena menimbulkan *double database* di samping Firebase dan memperlambat proyek):

| Pendekatan | Deskripsi Singkat | Kelebihan | Kekurangan / Trade-off |
|---|---|---|---|
| **Pendekatan 1: React + Vite + TypeScript + Tailwind + Firebase Adapter *(DIPILIH)*** | Web SPA terhubung langsung ke Firebase RTDB & Auth melalui 1 lapisan Data Adapter (`Mock` ↔ `Firebase Live`), deploy di Firebase Hosting / Vercel. | Paling cepat dibangun, 100% cocok dengan arsitektur ESP32 ↔ Firebase, nol biaya/maintenance backend, responsif & mudah diuji otomatis. | Keamanan penegakan akses bergantung pada Firebase Security Rules; pembuatan akun baru di mode Live dilakukan via Firebase Console. |
| **Pendekatan 2: Next.js (Client + API Routes) + Firebase Admin** | Full-stack Next.js dengan sebagian logika manajemen user dan laporan berjalan di server API Routes. | Validasi server-side lebih ketat dan pembuatan akun operator bisa dari web tanpa logout admin. | Butuh *service account* Firebase dari partner, setup & debugging lebih lama, hosting server lebih terbatas di paket gratis. |
| **Pendekatan 3: HTML + CSS + Vanilla JS + Firebase CDN** | File statis tanpa build tool, memuat SDK lewat CDN. | Setup awal sangat minim. | Untuk cakupan Opsi C (realtime + kontrol + grafik + export + RBAC + batch paralel + simulator), state cepat kusut dan sulit dilakukan automated testing. |

**Keputusan Final:** **Pendekatan 1** dipilih oleh pengguna karena tanpa batasan teknologi dari kampus, mengejar target selesai secepatnya, dan paling fleksibel terhadap keterlambatan kesiapan Firebase partner.

### 2.2 Arsitektur Sistem Tingkat Tinggi

```mermaid
flowchart LR
    subgraph Hardware ["Perangkat Lapangan TPST (Partner)"]
        ESP["ESP32 + Sensor (NPK, pH, TDS, JSN-SR04T, PZEM-004T, RTC)"]
        ACT["Aktuator (Pencacah, Pompa Air, Pengaduk, Dosing pH UP/DOWN)"]
        ESP <--> ACT
    end

    subgraph Cloud ["Firebase Cloud (Partner - Integrasi Tahap Akhir)"]
        RTDB["Firebase Realtime Database"]
        AUTH["Firebase Authentication"]
    end

    subgraph WebApp ["Web Dashboard React + Vite + TS (Proyek Ini)"]
        UI["Halaman UI (Dashboard, Batch, Riwayat, Pengaturan)"]
        DOM["Domain Logic (Kalkulasi Tangki, Prioritas, Alert, CSV)"]
        IFACE["Interface: MonitoringRepository"]
        MOCK["MockMonitoringRepository + Simulator Flowchart + localStorage"]
        FBAD["FirebaseMonitoringRepository + firebasePaths.ts"]

        UI <--> DOM
        UI <--> IFACE
        IFACE -. "Mode Simulasi (Default Awal)" .-> MOCK
        IFACE -. "Mode Live (Setelah Firebase Siap)" .-> FBAD
    end

    ESP <--> RTDB
    FBAD <--> RTDB
    FBAD <--> AUTH
```

**Catatan Arsitektur Penting (Integrasi dengan Partner):**
- Layanan default yang ditargetkan adalah **Firebase Realtime Database (RTDB)** karena merupakan standar paling ringan dan cepat untuk mikrokontroler ESP32 (`Firebase_ESP_Client`). Apabila partner ternyata memilih Cloud Firestore, perubahan tetap terisolasi hanya pada implementasi `FirebaseMonitoringRepository` tanpa mengubah UI.

### 2.3 Kontrak Struktur Data JSON Firebase RTDB *(Untuk Disepakati Bersama Partner)*

> **Keputusan Desain Kunci — Penautan Log Sensor ke Batch:**  
> ESP32 **tidak perlu** mengetahui ID batch yang sedang berjalan di TPST. ESP32 cukup menulis snapshot pembacaan ke `/sensorLogs/{pushId}` lengkap dengan `timestamp`. Website mengaitkan log ke setiap batch berdasarkan **rentang waktu batch** (`batch.startDate <= log.timestamp <= batch.actualHarvestDate || sekarang`), yang dijamin tidak tumpang tindih karena maksimal hanya ada 1 batch aktif per jenis (`solid` / `liquid`). Pendekatan ini membuat firmware partner jauh lebih sederhana dan anti-error.

```json
{
  "device": {
    "status": {
      "ready": true,
      "errorMessage": "",
      "lastHeartbeat": 1796572800000,
      "rtcTime": "2026-12-06 23:10:00",
      "firmwareVersion": "1.0.0"
    }
  },
  "sensors": {
    "latest": {
      "timestamp": 1796572800000,
      "ackReadSensorNonce": 1796572800000,
      "source": "manual",
      "solid": {
        "nitrogen": 145,
        "phosphorus": 62,
        "potassium": 180,
        "temperature": 36.4,
        "moisture": 54.2,
        "ec": 820
      },
      "liquid": {
        "ph": 6.8,
        "tds": 950,
        "distanceCm": 45.0
      },
      "power": {
        "voltageV": 221.5,
        "currentA": 1.42,
        "powerW": 314.5,
        "energyKwh": 12.64
      }
    }
  },
  "actuators": {
    "reported": {
      "shredder": false,
      "waterPump": false,
      "mixerMode": "AUTO",
      "mixerRunning": false,
      "mixerTimerRemainingSec": 0,
      "dosingPhUp": false,
      "dosingPhDown": false,
      "emergencyStop": false,
      "updatedAt": 1796572800000
    }
  },
  "commands": {
    "readSensorNonce": 1796572800000,
    "shredder": false,
    "mixerMode": "AUTO",
    "mixerManualRun": false,
    "emergencyStop": false,
    "requestedBy": "uid_operator_01",
    "requestedAt": 1796572800000
  },
  "config": {
    "moistureThreshold": 50,
    "phMin": 6.0,
    "phMax": 8.0,
    "tankEmptyDistanceCm": 120,
    "tankFullDistanceCm": 20,
    "tankCapacityLiters": 200,
    "staleTimeoutSec": 60
  },
  "batches": {
    "batch_solid_001": {
      "id": "batch_solid_001",
      "code": "PDT-2026-001",
      "type": "solid",
      "status": "active",
      "startDate": 1796054400000,
      "targetHarvestDate": 1797264000000,
      "actualHarvestDate": null,
      "inputMaterialDesc": "Sampah organik pasar + serbuk gergaji + EM4",
      "inputAmount": 85,
      "inputUnit": "kg",
      "harvestYield": null,
      "harvestUnit": "kg",
      "createdBy": "Petugas TPST 1",
      "notes": [
        {
          "id": "note_1",
          "timestamp": 1796313600000,
          "author": "Petugas TPST 1",
          "text": "Aroma fermentasi normal, tidak menyengat."
        }
      ]
    }
  },
  "sensorLogs": {
    "-O1abc123": {
      "timestamp": 1796572800000,
      "source": "manual",
      "solid": { "nitrogen": 145, "phosphorus": 62, "potassium": 180, "temperature": 36.4, "moisture": 54.2 },
      "liquid": { "ph": 6.8, "tds": 950, "distanceCm": 45.0 },
      "power": { "voltageV": 221.5, "currentA": 1.42, "powerW": 314.5, "energyKwh": 12.64 },
      "actuators": { "shredder": false, "waterPump": false, "mixerRunning": false, "dosingPhUp": false, "dosingPhDown": false }
    }
  },
  "users": {
    "uid_admin_01": {
      "name": "Peneliti TA",
      "email": "admin@tpst.id",
      "role": "admin",
      "active": true
    },
    "uid_operator_01": {
      "name": "Petugas TPST",
      "email": "operator@tpst.id",
      "role": "operator",
      "active": true
    }
  }
}
```

#### Rumus Konversi Ultrasonik JSN-SR04T (Domain Logic di Web)
Sensor JSN-SR04T memiliki jarak buta (*blind zone*) sekitar 20 cm dari permukaan sensor ke batas maksimum cairan:
- Tinggi efektif cairan terukur: `effectiveHeightCm = tankEmptyDistanceCm - tankFullDistanceCm`
- Tinggi cairan saat ini: `liquidHeightCm = clamp(tankEmptyDistanceCm - distanceCm, 0, effectiveHeightCm)`
- Persentase level tangki: `levelPercent = (liquidHeightCm / effectiveHeightCm) * 100`
- Estimasi volume: `volumeLiters = (levelPercent / 100) * tankCapacityLiters`

#### Draft Firebase RTDB Security Rules *(Untuk Dipasang Bersama Partner)*
```json
{
  "rules": {
    ".read": false,
    ".write": false,
    "device": {
      ".read": "auth != null && root.child('users/' + auth.uid + '/active').val() === true"
    },
    "sensors": {
      ".read": "auth != null && root.child('users/' + auth.uid + '/active').val() === true"
    },
    "actuators": {
      ".read": "auth != null && root.child('users/' + auth.uid + '/active').val() === true"
    },
    "commands": {
      ".read": "auth != null && root.child('users/' + auth.uid + '/active').val() === true",
      ".write": "auth != null && root.child('users/' + auth.uid + '/active').val() === true"
    },
    "batches": {
      ".read": "auth != null && root.child('users/' + auth.uid + '/active').val() === true",
      ".write": "auth != null && root.child('users/' + auth.uid + '/active').val() === true"
    },
    "sensorLogs": {
      ".read": "auth != null && root.child('users/' + auth.uid + '/active').val() === true",
      ".indexOn": ["timestamp"]
    },
    "config": {
      ".read": "auth != null && root.child('users/' + auth.uid + '/active').val() === true",
      ".write": "auth != null && root.child('users/' + auth.uid + '/role').val() === 'admin'"
    },
    "users": {
      ".read": "auth != null && root.child('users/' + auth.uid + '/role').val() === 'admin'",
      "$uid": {
        ".read": "auth != null && ($uid === auth.uid || root.child('users/' + auth.uid + '/role').val() === 'admin')",
        ".write": "auth != null && root.child('users/' + auth.uid + '/role').val() === 'admin'"
      }
    }
  }
}
```
*(Catatan: ESP32 terautentikasi menggunakan akun service/device tersendiri atau token database secret/custom auth sesuai metode autentikasi yang dipilih partner di `Firebase_ESP_Client`.)*

### 2.4 Rancangan Antarmuka & Navigasi (*Wireframe*)

Navigasi menggunakan **Sidebar** pada layar desktop dan **Bottom Navigation Bar** pada layar ponsel petugas TPST, berisi 4 menu utama:
1. **Dashboard** (`/`) — Monitoring & Kontrol Realtime terpadu
2. **Batch Produksi** (`/batches`) — Kelola batch paralel Pupuk Padat & Pupuk Cair
3. **Riwayat & Laporan** (`/history`) — Grafik tren, tabel log, & Export CSV
4. **Pengaturan** (`/settings`, khusus Admin) — Ambang parameter, ukuran tangki, saklar Simulasi/Firebase, & manajemen pengguna

*(Halaman `/login` muncul apabila pengguna belum masuk.)*

#### Sketsa Tata Letak Dashboard Utama (Desktop — bertumpuk 1 kolom di HP)
```text
+------------------------------------------------------------------------------+
| [Banner jika aktif: MODE SIMULASI AKTIF — Data bukan dari perangkat nyata]   |
+------------------------------------------------------------------------------+
| LOGO TPST | [● ESP32 READY] [RTC: 06 Des 23:10]  [Daya: 314 W | 12.6 kWh]    |
|           | [Tombol: Baca Sensor Manual]  [Tombol Merah: EMERGENCY STOP]     |
+------------------------------------------------------------------------------+
| [Alert Aktif jika ada, mis.: pH Cairan 5.4 (< 6) - Dosing pH UP sedang ON]   |
+------------------------------------+-----------------------------------------+
| KARTU PUPUK PADAT                  | KARTU PUPUK CAIR                        |
| Batch Aktif: PDT-2026-001 (Hari 6) | Batch Aktif: CIR-2026-001 (Hari 4)      |
| ---------------------------------- | --------------------------------------- |
| [N: 145] [P: 62] [K: 180] mg/kg    | [pH: 6.8 (IDEAL 6-8)]   [TDS: 950 ppm]  |
| [Suhu: 36.4 °C] [Kelembapan: 54%]  | [Tangki: 75% | ~150 L (Jarak: 45 cm)]   |
|                                    |                                         |
| AKTUATOR PUPUK PADAT:              | AKTUATOR PUPUK CAIR (OTOMATIS):         |
| • Motor Pencacah (Manual): [OFF]   | • Dosing pH UP   : [MATI] (pH < 6)      |
| • Pompa Air (Auto <50%)  : [MATI]  | • Dosing pH DOWN : [MATI] (pH > 8)      |
+------------------------------------+-----------------------------------------+
| AKTUATOR BERSAMA — MOTOR PENGADUK (1 Unit untuk Pupuk Padat & Pupuk Cair)    |
| Mode: (•) Otomatis  ( ) Manual | Status: MATI (Otomatis 5 mnt: Pompa / pH)   |
+------------------------------------------------------------------------------+
| RINGKASAN DAYA LISTRIK (PZEM-004T): Tegangan 221V | Arus 1.4A | Daya 314W   |
+------------------------------------------------------------------------------+
```

### 2.5 Manajemen Akun & Transisi Sumber Data (`Mock` ↔ `Firebase Live`) *(Keputusan Desain)*
- **Mode Simulasi:** Menyediakan 2 akun demo bawaan (Admin & Operator TPST) dengan tombol isi cepat di layar login untuk kemudahan demo, serta kemampuan Admin menambah/menonaktifkan akun operator dan mereset data demo secara lokal (`localStorage`).
- **Mode Firebase Live:** Login memakai `Firebase Authentication` (Email & Password) dan verifikasi profil/role pada node `/users/{uid}`. Untuk menjaga keamanan client-side SPA tanpa backend, pembuatan akun Firebase Auth baru dilakukan Admin melalui **Firebase Console**, lalu peran (`admin`/`operator`) dan status aktifnya dikelola di node `/users/{uid}` atau halaman Pengaturan Admin.
- **Aturan Saklar Sumber Data (`Mock` ↔ `Firebase Live`):**
  - Pada build produksi dengan `VITE_DATA_SOURCE=firebase`, saklar runtime ke Mode Simulasi **dikunci/disembunyikan** agar petugas TPST tidak pernah secara tidak sengaja melihat data simulasi di lingkungan produksi (Anti-Goal #4).
  - Pada build pengembangan/preview (`VITE_DATA_SOURCE=mock`), panel Sumber Data di halaman Pengaturan Admin menampilkan status ketersediaan kredensial `VITE_FIREBASE_*`. Jika kredensial belum lengkap, tombol pindah ke *Firebase Live* dinonaktifkan dengan keterangan jelas. Jika kredensial tersedia dan Admin berpindah sumber data saat runtime, aplikasi **menghentikan seluruh listener aktif, melakukan logout otomatis, dan mengarahkan ke `/login`** agar sesi auth Mock dan Firebase Auth tidak pernah bercampur.
- **Reset & Pembersihan Data Historis:** Tombol reset data uji di dalam aplikasi **hanya tersedia pada Mode Simulasi** (membersihkan `localStorage`). Pada Mode Firebase Live, `/sensorLogs` bersifat *read-only* bagi klien web (sesuai Security Rules) untuk mencegah penghapusan data TA secara tidak sengaja; arsip dilakukan lewat **Export CSV** di aplikasi dan pembersihan log lama (> 6 bulan) dilakukan Admin lewat **Firebase Console**.

### 2.6 Diagram Pemodelan Sistem (UML & Arsitektur)

> **Aset Visual FigCraft (UML 2.x, Arsitektur, Wireframe & UI/UX — Siap Lampiran Laporan TA):**  
> Seluruh diagram dan rancangan antarmuka versi final telah dibuat di FigCraft ([`docs/diagrams/uml-monitoring-pupuk.figcraft`](../../diagrams/uml-monitoring-pupuk.figcraft), terbagi dalam 7 Page) dan diekspor ke PNG `2x`:
> - **Page 1 — Use Case:** [`1-use-case-diagram.png`](../../diagrams/1-use-case-diagram.png)
> - **Page 2 — Activity Diagrams:** [`2a-activity-monitoring-otomasi.png`](../../diagrams/2a-activity-monitoring-otomasi.png), [`2b-activity-kontrol-estop.png`](../../diagrams/2b-activity-kontrol-estop.png), [`2c-activity-batch-export.png`](../../diagrams/2c-activity-batch-export.png)
> - **Page 3 — Sequence Diagrams:** [`3a-sequence-monitoring-otomasi.png`](../../diagrams/3a-sequence-monitoring-otomasi.png), [`3b-sequence-kontrol-estop.png`](../../diagrams/3b-sequence-kontrol-estop.png), [`3c-sequence-batch-export.png`](../../diagrams/3c-sequence-batch-export.png)
> - **Page 4 — Class Diagram (UML 2.x):** [`4-class-diagram.png`](../../diagrams/4-class-diagram.png)
> - **Page 5 — Arsitektur Sistem Final Tim (Haryo & Haidar):** [`5a-arsitektur-sistem-final.png`](../../diagrams/5a-arsitektur-sistem-final.png) (editable draw.io: [`5a-arsitektur-sistem-final.drawio`](../../diagrams/5a-arsitektur-sistem-final.drawio)), [`5b-diagram-blok-subsistem.png`](../../diagrams/5b-diagram-blok-subsistem.png)
> - **Page 6 — Wireframe (Lo-Fi Hitam-Putih, 14 Layar Desktop & Mobile 1:1 dengan UI/UX + 55 Link Interaktif + 2 Flow):** [`6-wireframe-lengkap.png`](../../diagrams/6-wireframe-lengkap.png) (`6a`: [`6a-wireframe-desktop-utama.png`](../../diagrams/6a-wireframe-desktop-utama.png), `6b`: [`6b-wireframe-modals-estop.png`](../../diagrams/6b-wireframe-modals-estop.png), `6c`: [`6c-wireframe-mobile.png`](../../diagrams/6c-wireframe-mobile.png)) | Prototype HTML Klik: [`prototype-wireframe-tpst.html`](../../diagrams/prototype-wireframe-tpst.html)
> - **Page 7 — Desain UI/UX (Pro Max, 14 Layar Desktop & Mobile + 55 Link Interaktif + 2 Flow):** [`7a-ui-design-system-dashboard.png`](../../diagrams/7a-ui-design-system-dashboard.png), [`7b-ui-login-modal.png`](../../diagrams/7b-ui-login-modal.png), [`7c-ui-dashboard-desktop.png`](../../diagrams/7c-ui-dashboard-desktop.png), [`7d-ui-dashboard-mobile.png`](../../diagrams/7d-ui-dashboard-mobile.png), [`7e-ui-batch-produksi.png`](../../diagrams/7e-ui-batch-produksi.png), [`7f-ui-riwayat-grafik-csv.png`](../../diagrams/7f-ui-riwayat-grafik-csv.png), [`7g-ui-pengaturan-admin.png`](../../diagrams/7g-ui-pengaturan-admin.png), [`7h-ui-modals-estop.png`](../../diagrams/7h-ui-modals-estop.png) | Prototype HTML Klik: [`prototype-ui-ux-pro-max.html`](../../diagrams/prototype-ui-ux-pro-max.html) | Design System: [`design-system/tpst-undip-fermentasi/MASTER.md`](../../../design-system/tpst-undip-fermentasi/MASTER.md)
> - **Dokumen Terkait:** [`docs/PRD.md`](../../PRD.md), [`GLOSSARY.md`](../../../GLOSSARY.md), dan Architecture Decision Records ([`ADR-0001`](../../adr/0001-spa-firebase-adapter-without-backend.md), [`ADR-0002`](../../adr/0002-time-range-batch-log-linking.md), [`ADR-0003`](../../adr/0003-server-timestamp-over-rtc-for-logic.md))

#### 2.6.1 Use Case Diagram
Memvisualisasikan seluruh interaksi fungsional antara **Operator TPST**, **Admin / Peneliti TA**, dan **Perangkat ESP32** terhadap sistem web monitoring pupuk cair dan padat.

```mermaid
flowchart LR
    OP(["Operator TPST"])
    ADM(["Admin / Peneliti TA"])
    ESP(["Perangkat ESP32"])

    subgraph SYS["Sistem Web Monitoring dan Kontrol Pupuk Organik TPST"]
        UC1(["UC-01: Login dan Logout"])
        UC2(["UC-02: Pantau Sensor Realtime Padat, Cair, dan Daya"])
        UC3(["UC-03: Picu Baca Sensor Manual"])
        UC4(["UC-04: Kontrol Motor Pencacah"])
        UC5(["UC-05: Atur Mode dan Kontrol Motor Pengaduk"])
        UC6(["UC-06: Aktifkan dan Reset Emergency Stop"])
        UC7(["UC-07: Dialog Konfirmasi Pengaman"])
        UC8(["UC-08: Kelola Batch Produksi Padat dan Cair"])
        UC9(["UC-09: Lihat Grafik Riwayat dan Export CSV"])
        UC10(["UC-10: Atur Ambang Batas dan Dimensi Tangki"])
        UC11(["UC-11: Kelola Sumber Data Simulasi / Live dan Pengguna"])
        UC12(["UC-12: Sinkronisasi Data Sensor dan Status Aktuator"])
    end

    ADM -- "mewarisi akses Operator" --> OP

    OP --> UC1
    OP --> UC2
    OP --> UC3
    OP --> UC4
    OP --> UC5
    OP --> UC6
    OP --> UC8
    OP --> UC9

    ADM --> UC10
    ADM --> UC11

    UC3 -. "extend" .-> UC2
    UC4 -. "include" .-> UC7
    UC6 -. "include" .-> UC7

    ESP --> UC12
    UC12 --- UC2
    UC12 --- UC3
    UC12 --- UC4
    UC12 --- UC5
    UC12 --- UC6
```

#### 2.6.2 Activity Diagram — Monitoring Realtime, Baca Sensor Manual, Kontrol Aktuator & Emergency Stop
Menggambarkan alur kerja lintas komponen (*swimlane*) mulai dari login, monitoring realtime, eksekusi kontrol manual beserta pengaman timeout, *Emergency Stop*, hingga siklus otomatis di ESP32.

```mermaid
flowchart TD
    subgraph SW_USER["Petugas TPST / Admin"]
        A0(["Mulai"]) --> A1["Login Email dan Password"]
        A1 --> A2["Buka Dashboard Monitoring"]
        A2 --> A3{"Pilih Aksi Pengguna"}
        A3 -- "Baca Sensor Manual" --> A4["Klik Tombol Baca Sensor"]
        A3 -- "Kontrol Pencacah / Pengaduk" --> A5["Ubah Status Aktuator"]
        A3 -- "Darurat" --> A6["Klik Emergency Stop"]
    end

    subgraph SW_WEB["Web Dashboard (React + Adapter)"]
        W1["Validasi Auth dan Role"] --> W2["Subscribe Data Realtime dan Tampilkan Kartu"]
        W3["Buat readSensorNonce dan Tampil Loading"]
        W4{"Pencacah ON?"}
        W4 -- "Ya" --> W5["Tampilkan Dialog Konfirmasi Pengaman"]
        W4 -- "Tidak" --> W6["Kirim Command dan Tunggu Max 10 Detik"]
        W5 -- "Konfirmasi Ya" --> W6
        W5 -- "Batal" --> W2
        W7{"Reported Cocok <= 10 dtk?"}
        W7 -- "Ya" --> W8["Perbarui Status Final di UI"]
        W7 -- "Timeout" --> W9["Rollback Command dan Tampil Error"]
        W10["Tulis Atomik E-Stop = true, Pencacah = false, Pengaduk = false"]
        W11["Kunci Kontrol Manual hingga Reset + Konfirmasi"]
        W12["Konversi Ultrasonik, Evaluasi Alert, dan Perbarui UI"]
    end

    subgraph SW_FB["Firebase RTDB / Mock Store"]
        F1["Simpan /commands"]
        F2["Simpan /sensors/latest dan /sensorLogs"]
        F3["Simpan /actuators/reported"]
    end

    subgraph SW_ESP["Perangkat ESP32 dan Aktuator"]
        E1["Baca NPK, pH, TDS, Ultrasonik, PZEM, RTC"]
        E2{"Cek E-Stop dan TTL <= 15 dtk"}
        E2 -- "Valid" --> E3["Eksekusi Relay Aktuator"]
        E2 -- "Ditolak" --> E4["Abaikan Perintah dan Pertahankan State Aman"]
        E5["Matikan Seluruh Aktuator: Pencacah, Pengaduk, Pompa, Dosing"]
        E6["Loop Otomatis: Kelembapan < Threshold dan pH < 6 atau > 8 atau 6-8"]
    end

    A1 --> W1
    W2 --> A2
    A4 --> W3 --> F1 --> E1 --> F2 --> W12
    A5 --> W4
    W6 --> F1 --> E2
    E3 --> F3 --> W7
    E4 --> F3
    W9 --> F1
    A6 --> W10 --> F1 --> E5 --> F3 --> W11
    E6 --> F2
    E6 --> F3
```

#### 2.6.3 Activity Diagram — Manajemen Batch Produksi Paralel (Pupuk Padat & Cair) & Pelaporan
Menggambarkan siklus pengelolaan batch produksi dari awal masuknya bahan organik TPST hingga panen dan export laporan CSV.

```mermaid
flowchart TD
    B0(["Mulai"]) --> B1["Buka Halaman Manajemen Batch"]
    B1 --> B2["Pilih Jalur: Pupuk Padat atau Pupuk Cair"]
    B2 --> B3{"Sudah Ada Batch Aktif untuk Jenis Ini?"}
    B3 -- "Tidak" --> B4["Isi Form Batch Baru: Kode, Tanggal, Target Panen, Bahan Masuk TPST"]
    B4 --> B5["Simpan Batch dengan Status ACTIVE"]
    B3 -- "Ya" --> B6["Tampilkan Kartu Batch Aktif dan Progres Hari"]
    B5 --> B6
    B6 --> B7{"Aktivitas Selama Fermentasi"}
    B7 -- "Catat Kondisi Lapangan" --> B8["Tambah Catatan Harian ke Batch"]
    B8 --> B6
    B7 -- "Pantau Data Sensor" --> B9["Data /sensorLogs Otomatis Tertaut via Rentang Waktu"]
    B9 --> B6
    B7 -- "Siap Panen" --> B10["Klik Selesaikan dan Catat Panen"]
    B10 --> B11["Input Jumlah Hasil Panen dan Tanggal Aktual"]
    B11 --> B12["Ubah Status Batch Menjadi HARVESTED"]
    B12 --> B13["Buka Halaman Riwayat dan Pilih Batch"]
    B13 --> B14["Filter /sensorLogs antara startDate s.d. actualHarvestDate"]
    B14 --> B15["Tampilkan Grafik Tren Recharts dan Tabel Log"]
    B15 --> B16["Klik Export CSV (UTF-8 BOM) untuk Arsip TPST dan TA"]
    B16 --> B17(["Selesai"])
```

#### 2.6.4 Sequence Diagram 1 — Kontrol Motor Pencacah (*Desired vs Reported* + Rollback 10 Detik) & *Emergency Stop*
```mermaid
sequenceDiagram
    actor User as Petugas TPST
    participant UI as DashboardPage
    participant Repo as MonitoringRepository
    participant FB as Firebase RTDB
    participant ESP as ESP32 Firmware

    User->>UI: Klik Nyalakan Motor Pencacah
    UI->>User: Tampilkan Dialog Konfirmasi Pengaman
    User->>UI: Konfirmasi Ya
    UI->>Repo: sendActuatorCommand(shredder = true)
    Repo->>FB: Update /commands (shredder=true, requestedAt=SERVER_TS)
    UI-->>User: Tampilkan Status Menunggu Konfirmasi Alat

    alt ESP32 Merespons dalam <= 10 Detik
        FB-->>ESP: Event Perubahan /commands
        ESP->>ESP: Verifikasi emergencyStop=false dan TTL <= 15 dtk
        ESP->>ESP: Aktifkan Relay Motor Pencacah
        ESP->>FB: Update /actuators/reported (shredder=true) dan Push /sensorLogs
        FB-->>Repo: Event /actuators/reported
        Repo-->>UI: State Reported Cocok
        UI-->>User: Status Motor Pencacah ON
    else Timeout > 10 Detik (WiFi Putus / ESP32 Gagal)
        Repo->>FB: Rollback /commands/shredder = false
        Repo-->>UI: Kembalikan Error Timeout
        UI-->>User: Notifikasi Gagal dan Status Tetap OFF
    end

    Note over User,ESP: Alur Darurat (Tetap Aktif Walau ESP32 Offline)
    User->>UI: Klik Tombol Emergency Stop
    UI->>Repo: triggerEmergencyStop()
    Repo->>FB: Tulis Atomik emergencyStop=true, shredder=false, mixerManualRun=false
    FB-->>ESP: Event Emergency Stop
    ESP->>ESP: Matikan Semua Aktuator (Pencacah, Pengaduk, Pompa, Dosing)
    ESP->>FB: Update /actuators/reported (semua OFF, emergencyStop=true)
    FB-->>UI: Tampilkan Banner Darurat dan Kunci Kontrol Manual
```

#### 2.6.5 Sequence Diagram 2 — Pembacaan Sensor Manual (`Nonce` ↔ `Ack`) & Pembaruan Dashboard
```mermaid
sequenceDiagram
    actor User as Petugas TPST
    participant UI as DashboardPage
    participant Repo as MonitoringRepository
    participant FB as Firebase RTDB
    participant ESP as ESP32 Firmware
    participant Dom as Domain Logic (Tank & Alert)

    User->>UI: Klik Tombol Baca Sensor Manual
    UI->>Repo: triggerReadSensor()
    Repo->>FB: Tulis /commands/readSensorNonce = nonceBaru
    UI-->>User: Tampilkan Indikator Membaca Sensor

    FB-->>ESP: Event readSensorNonce Berubah
    ESP->>ESP: Baca NPK 6-in-1, ADS1115 (pH & TDS), JSN-SR04T, PZEM-004T, RTC
    ESP->>FB: Update /sensors/latest (SERVER_TS, ackReadSensorNonce=nonceBaru)
    ESP->>FB: Push Snapshot Baru ke /sensorLogs/{pushId}

    FB-->>Repo: Event Perubahan /sensors/latest
    Repo-->>UI: Kirim SensorSnapshot Terbaru
    UI->>Dom: Hitung Level dan Liter Tangki (JSN-SR04T)
    UI->>Dom: Evaluasi Alert (pH, Kelembapan, Level Tangki, Stale)
    Dom-->>UI: Hasil Kalkulasi dan Daftar Alert
    UI->>UI: Cocokkan ackReadSensorNonce == nonceBaru -> Hentikan Loading
    UI-->>User: Perbarui Kartu Padat, Cair, Daya, dan Waktu RTC
```

#### 2.6.6 Sequence Diagram 3 — Autentikasi RBAC & Export Laporan Riwayat Batch ke CSV
```mermaid
sequenceDiagram
    actor User as Pengguna (Operator / Admin)
    participant Login as LoginPage
    participant Auth as AuthContext
    participant FBAuth as Firebase Auth
    participant FB as Firebase RTDB
    participant Hist as HistoryPage
    participant CSV as csvExport

    User->>Login: Masukkan Email dan Password
    Login->>Auth: signIn(email, password)
    Auth->>FBAuth: signInWithEmailAndPassword()
    FBAuth-->>Auth: Berhasil (uid)
    Auth->>FB: Baca /users/{uid}
    FB-->>Auth: UserProfile (role, active=true)
    Auth-->>Login: Akses Diterima Sesuai Role

    User->>Hist: Pilih Batch dan Klik Terapkan Filter
    Hist->>FB: Query /sensorLogs (startDate..endDate, limit 2000)
    FB-->>Hist: Daftar SensorLog Terurut
    Hist->>Hist: Downsampling Jika > Ambang Grafik dan Render Recharts
    User->>Hist: Klik Export CSV
    Hist->>CSV: generateBatchCsv(logs, batch)
    CSV-->>User: Unduh File .csv (UTF-8 BOM Siap Excel)
```

#### 2.6.7 Class Diagram — Model Domain & Pola *Data Adapter*
Memvisualisasikan relasi kelas, interface `MonitoringRepository`, implementasi `Mock` vs `Firebase`, utilitas domain, serta seluruh entitas data TypeScript.

```mermaid
classDiagram
    class MonitoringRepository {
        <<interface>>
        +signIn(email, password) Promise~UserProfile~
        +signOut() Promise~void~
        +subscribeDeviceStatus(cb) Unsubscribe
        +subscribeLatestSensors(cb) Unsubscribe
        +subscribeActuators(cb) Unsubscribe
        +subscribeConfig(cb) Unsubscribe
        +subscribeBatches(cb) Unsubscribe
        +querySensorLogs(startMs, endMs, limit) Promise~SensorLogList~
        +triggerReadSensor() Promise~void~
        +sendActuatorCommand(cmd) Promise~void~
        +triggerEmergencyStop() Promise~void~
        +resetEmergencyStop() Promise~void~
        +updateConfig(cfg) Promise~void~
        +createBatch(input) Promise~Batch~
        +addBatchNote(batchId, note) Promise~void~
        +completeBatch(batchId, yieldVal, dateMs) Promise~void~
    }

    class MockMonitoringRepository {
        -string storageKey
        -FlowchartSimulator simulator
        +resetDemoData() void
        +triggerScenario(scenarioName) void
        +manageLocalUsers(users) void
    }

    class FlowchartSimulator {
        -SystemConfig config
        +stepAutomaticLoop(sensors, actuators) ActuatorReportedState
        +applyManualRead(sensors) SensorSnapshot
        +applyScenario(name) void
    }

    class FirebaseMonitoringRepository {
        -FirebasePathsConfig paths
        -number commandTimeoutMs
        +rollbackCommand(field, reportedVal) Promise~void~
    }

    class FirebasePathsConfig {
        +string deviceStatusPath
        +string sensorsLatestPath
        +string actuatorsReportedPath
        +string commandsPath
        +string configPath
        +string batchesPath
        +string sensorLogsPath
        +string usersPath
    }

    class TankCalculator {
        +calculateTankLevel(distanceCm, config) TankLevelResult
    }

    class AlertEvaluator {
        +evaluateAlerts(device, sensors, config, nowMs) AlertList
        +isDeviceOffline(device, config, nowMs) boolean
        +isDataStale(sensors, config, nowMs) boolean
    }

    class ActuatorPriorityResolver {
        +resolveMixerControlState(device, actuators, config) MixerControlState
        +canOperateManualControl(device, actuators) boolean
    }

    class CsvExporter {
        +buildCsvContent(logs, batchMeta) string
        +downloadCsv(filename, content) void
    }

    class UserProfile {
        +string uid
        +string name
        +string email
        +string role
        +boolean active
    }

    class DeviceStatus {
        +boolean ready
        +string errorMessage
        +number lastHeartbeat
        +string rtcTime
        +string firmwareVersion
    }

    class SensorSnapshot {
        +number timestamp
        +number ackReadSensorNonce
        +string source
        +number nitrogen
        +number phosphorus
        +number potassium
        +number temperature
        +number moisture
        +number ph
        +number tds
        +number distanceCm
        +number voltageV
        +number currentA
        +number powerW
        +number energyKwh
    }

    class ActuatorReportedState {
        +boolean shredder
        +boolean waterPump
        +string mixerMode
        +boolean mixerRunning
        +number mixerTimerRemainingSec
        +boolean dosingPhUp
        +boolean dosingPhDown
        +boolean emergencyStop
        +number updatedAt
    }

    class SystemConfig {
        +number moistureThreshold
        +number phMin
        +number phMax
        +number tankEmptyDistanceCm
        +number tankFullDistanceCm
        +number tankCapacityLiters
        +number staleTimeoutSec
    }

    class Batch {
        +string id
        +string code
        +string type
        +string status
        +number startDate
        +number targetHarvestDate
        +number actualHarvestDate
        +string inputMaterialDesc
        +number inputAmount
        +number harvestYield
        +string createdBy
    }

    class BatchNote {
        +string id
        +number timestamp
        +string author
        +string text
    }

    class SensorLog {
        +string id
        +number timestamp
        +string source
        +SensorSnapshot sensors
        +ActuatorReportedState actuators
    }

    MonitoringRepository <|.. MockMonitoringRepository
    MonitoringRepository <|.. FirebaseMonitoringRepository
    MockMonitoringRepository *-- FlowchartSimulator
    FirebaseMonitoringRepository --> FirebasePathsConfig
    Batch "1" *-- "0..*" BatchNote
    SensorLog *-- SensorSnapshot
    SensorLog *-- ActuatorReportedState
    MonitoringRepository ..> UserProfile
    MonitoringRepository ..> DeviceStatus
    MonitoringRepository ..> SensorSnapshot
    MonitoringRepository ..> ActuatorReportedState
    MonitoringRepository ..> SystemConfig
    MonitoringRepository ..> Batch
    MonitoringRepository ..> SensorLog
    TankCalculator ..> SystemConfig
    AlertEvaluator ..> DeviceStatus
    AlertEvaluator ..> SensorSnapshot
    AlertEvaluator ..> SystemConfig
    ActuatorPriorityResolver ..> ActuatorReportedState
    CsvExporter ..> SensorLog
    CsvExporter ..> Batch
```

#### 2.6.8 State Diagram — Siklus Hidup Batch & Prioritas Motor Pengaduk

**A. Siklus Hidup Batch Produksi (Berlaku Paralel untuk Jalur Padat & Cair):**
```mermaid
stateDiagram-v2
    [*] --> ACTIVE : Mulai Batch Baru (Maks 1 Aktif per Jenis)
    ACTIVE --> ACTIVE : Tambah Catatan Lapangan / Rekam Log Sensor
    ACTIVE --> HARVESTED : Selesaikan dan Input Hasil Panen
    ACTIVE --> CANCELLED : Batalkan Batch (Proses Gagal)
    HARVESTED --> [*] : Arsip Permanen dan Export CSV
    CANCELLED --> [*] : Arsip Dibatalkan
```

**B. State & Prioritas Kontrol Motor Pengaduk (*Mixer*):**
```mermaid
stateDiagram-v2
    [*] --> AUTO_IDLE : Inisialisasi ESP32 READY

    AUTO_IDLE --> AUTO_RUNNING_5MIN : Pompa Air ON atau pH Masuk 6-8
    AUTO_RUNNING_5MIN --> AUTO_RUNNING_5MIN : Pemicu Kedua Aktif (Reset Timer 5 Menit)
    AUTO_RUNNING_5MIN --> AUTO_IDLE : Timer 5 Menit Habis

    AUTO_IDLE --> MANUAL_OFF : Web Set Mode MANUAL
    AUTO_RUNNING_5MIN --> MANUAL_OFF : Web Set Mode MANUAL
    MANUAL_OFF --> MANUAL_ON : Web Kirim Perintah Pengaduk ON
    MANUAL_ON --> MANUAL_OFF : Web Kirim Perintah Pengaduk OFF
    MANUAL_OFF --> AUTO_IDLE : Web Set Mode AUTO
    MANUAL_ON --> AUTO_IDLE : Web Set Mode AUTO

    AUTO_IDLE --> EMERGENCY_STOP : Emergency Stop Aktif
    AUTO_RUNNING_5MIN --> EMERGENCY_STOP : Emergency Stop Aktif
    MANUAL_OFF --> EMERGENCY_STOP : Emergency Stop Aktif
    MANUAL_ON --> EMERGENCY_STOP : Emergency Stop Aktif
    EMERGENCY_STOP --> AUTO_IDLE : Reset E-Stop + Konfirmasi (Semua Motor Tetap OFF)

    AUTO_IDLE --> OFFLINE_LOCK : ESP32 Offline / Heartbeat > 60 dtk
    MANUAL_OFF --> OFFLINE_LOCK : ESP32 Offline / Heartbeat > 60 dtk
    OFFLINE_LOCK --> AUTO_IDLE : Koneksi ESP32 Pulih
    OFFLINE_LOCK --> EMERGENCY_STOP : Klik E-Stop Saat Offline (Latch ke RTDB)
```

#### 2.6.9 Entity-Relationship Diagram (ERD) — Struktur Data Konseptual Firebase RTDB
Memvisualisasikan entitas data utama dan relasi logis antar node pada Firebase Realtime Database.

```mermaid
erDiagram
    USERS {
        string uid PK
        string name
        string email
        string role
        boolean active
    }

    BATCHES {
        string id PK
        string code
        string type
        string status
        number startDate
        number targetHarvestDate
        number actualHarvestDate
        string inputMaterialDesc
        number inputAmount
        string inputUnit
        number harvestYield
        string createdBy FK
    }

    BATCH_NOTES {
        string id PK
        string batchId FK
        number timestamp
        string author
        string text
    }

    SENSOR_LOGS {
        string id PK
        number timestamp
        string source
        number nitrogen
        number phosphorus
        number potassium
        number temperature
        number moisture
        number ph
        number tds
        number distanceCm
        number powerW
        number energyKwh
        boolean shredder
        boolean waterPump
        boolean mixerRunning
        boolean dosingPhUp
        boolean dosingPhDown
    }

    DEVICE_STATUS {
        string deviceId PK
        boolean ready
        string errorMessage
        number lastHeartbeat
        string rtcTime
        string firmwareVersion
    }

    COMMANDS {
        string deviceId PK
        number readSensorNonce
        boolean shredder
        string mixerMode
        boolean mixerManualRun
        boolean emergencyStop
        string requestedBy FK
        number requestedAt
    }

    CONFIG {
        string configId PK
        number moistureThreshold
        number phMin
        number phMax
        number tankEmptyDistanceCm
        number tankFullDistanceCm
        number tankCapacityLiters
        number staleTimeoutSec
    }

    USERS ||--o{ BATCHES : "membuat dan memanen"
    USERS ||--o{ COMMANDS : "mengirim perintah"
    BATCHES ||--o{ BATCH_NOTES : "memiliki catatan"
    BATCHES o{--o{ SENSOR_LOGS : "ditautkan via rentang waktu"
    DEVICE_STATUS ||--o{ SENSOR_LOGS : "menghasilkan log"
    DEVICE_STATUS ||--|| COMMANDS : "mengeksekusi"
    CONFIG ||--|| DEVICE_STATUS : "mengatur ambang"
```

#### 2.6.10 Deployment Diagram — Topologi Fisik & Runtime Sistem
Memvisualisasikan penempatan komponen perangkat lunak dan perangkat keras mulai dari pengguna di TPST, layanan hosting web, cloud Firebase, hingga perangkat IoT ESP32.

```mermaid
flowchart TB
    subgraph CLIENT["Perangkat Pengguna (Lapangan TPST dan Peneliti)"]
        HP["Ponsel Petugas TPST (Browser HTTPS)"]
        PC["Laptop Admin / Peneliti (Browser HTTPS)"]
    end

    subgraph HOSTING["Web Hosting Statis (CDN)"]
        SPA["Firebase Hosting / Vercel (Bundle React + Vite + TS)"]
    end

    subgraph FIREBASE["Firebase Cloud Project (Partner)"]
        FBAUTH["Firebase Authentication (Email/Password)"]
        FBRTDB["Firebase Realtime Database + Security Rules"]
    end

    subgraph TPST["Lokasi Mesin Fermentasi TPST"]
        WIFI["Router WiFi TPST"]
        ESP32["Mikrokontroler ESP32 + LCD 20x4 + Pilot Lamp"]
        SENS["Panel Sensor: NPK 6-in-1, ADS1115 pH/TDS, JSN-SR04T, PZEM-004T, RTC DS3231"]
        REL["Panel Relay Aktuator: Motor Pencacah, Pompa Air, Pengaduk, Dosing pH UP/DOWN"]
    end

    HP -- "HTTPS" --> SPA
    PC -- "HTTPS" --> SPA
    HP -- "WebSocket / HTTPS (SDK)" --> FBAUTH
    HP -- "WebSocket / HTTPS (SDK)" --> FBRTDB
    PC -- "WebSocket / HTTPS (SDK)" --> FBAUTH
    PC -- "WebSocket / HTTPS (SDK)" --> FBRTDB
    ESP32 -- "WiFi HTTPS / REST Stream" --> WIFI
    WIFI -- "Internet" --> FBRTDB
    ESP32 --- SENS
    ESP32 --- REL
```

---

## 3. Implementation (Implementasi & Manajemen Proyek)

### 3.1 Tech Stack & Dependensi Utama
- **Core:** React + Vite + TypeScript (strict mode)
- **Styling & Ikon:** Tailwind CSS + `lucide-react`
- **Grafik:** `recharts`
- **Routing:** `react-router-dom`
- **Cloud SDK:** `firebase` (modular v10/v11: `app`, `auth`, `database`)
- **Testing:** `vitest`, `@testing-library/react`, `@testing-library/user-event`, `jsdom`

### 3.2 Struktur Direktori Proyek (`e:\webta`)
```text
e:\webta\
├── docs/
│   ├── superpowers/specs/2026-12-06-monitoring-pupuk-design.md
│   └── partner-firebase-contract.md        # Ringkasan kontrak JSON siap kirim ke partner
├── src/
│   ├── config/
│   │   ├── env.ts                          # Pembacaan & validasi VITE_* env vars
│   │   └── firebasePaths.ts                # Pemetaan path RTDB terpusat (1 file ganti jika partner beda)
│   ├── types/
│   │   └── monitoring.ts                   # Tipe TypeScript sensor, aktuator, batch, log, config, user
│   ├── domain/
│   │   ├── tankCalculations.ts             # Rumus JSN-SR04T -> % & liter
│   │   ├── alertRules.ts                   # Evaluasi zona pH, kelembapan, stale data, offline
│   │   ├── actuatorPriority.ts             # Evaluasi prioritas pengaduk & status perintah
│   │   └── csvExport.ts                    # Generator CSV UTF-8 BOM
│   ├── services/
│   │   ├── repository/
│   │   │   ├── MonitoringRepository.ts     # Interface abstraksi data & auth
│   │   │   └── createRepository.ts         # Factory pemilih Mock vs Firebase
│   │   ├── mock/
│   │   │   ├── MockMonitoringRepository.ts # Persistensi localStorage + akun demo
│   │   │   └── flowchartSimulator.ts       # Mesin simulasi logika flowchart ESP32
│   │   └── firebase/
│   │       ├── firebaseApp.ts              # Inisialisasi Firebase SDK
│   │       └── FirebaseMonitoringRepository.ts
│   ├── contexts/
│   │   ├── AuthContext.tsx
│   │   └── MonitoringContext.tsx
│   ├── components/
│   │   ├── layout/                         # AppShell, Sidebar, MobileNav, SimulationBanner
│   │   ├── dashboard/                      # SolidCard, LiquidCard, PowerBar, ActuatorControls, ConfirmModal
│   │   ├── batches/                        # ActiveBatchCard, BatchFormModal, HarvestModal, BatchHistoryTable
│   │   ├── history/                        # SensorCharts, LogTable, ExportButton
│   │   └── settings/                       # ThresholdForm, DataSourcePanel, SimulatorPanel, UserManagement
│   ├── pages/
│   │   ├── LoginPage.tsx
│   │   ├── DashboardPage.tsx
│   │   ├── BatchesPage.tsx
│   │   ├── HistoryPage.tsx
│   │   └── SettingsPage.tsx
│   └── __tests__/                          # Unit & integration tests
├── .env.example
├── firebase.json                           # Konfigurasi Firebase Hosting SPA
└── package.json
```

### 3.3 Manajemen Proyek: Pembagian Kerja & Jadwal Cepat (Target 2 Minggu)
Karena target **selesai secepatnya** dan Firebase dikerjakan partner secara paralel, pelaksanaan dibagi dalam **4 Fase Singkat**:

| Fase | Estimasi | Fokus Pekerjaan | Output / Deliverable | PIC |
|---|---|---|---|---|
| **Fase 1: Fondasi & Kontrak** | Hari 1–2 | Persetujuan spesifikasi ini, serahkan kontrak JSON RTDB ke partner, inisialisasi proyek Vite+React+TS+Tailwind, buat tipe data, domain logic, dan `MockMonitoringRepository` + simulator flowchart. | Kontrak JSON partner + struktur proyek jalan & unit test domain lulus | Kamu (Web) & Partner (Review JSON) |
| **Fase 2: Dashboard & Kontrol** | Hari 3–5 | Halaman Login (RBAC), AppShell responsif HP/Desktop, Dashboard terpadu Padat/Cair/Daya, tombol Baca Sensor, kontrol Pencacah (dengan konfirmasi) & Pengaduk (Manual/Auto), Emergency Stop, banner Alert. | Demo fungsional Monitoring & Kontrol realtime (Mode Simulasi) | Kamu (Web) |
| **Fase 3: Batch, Riwayat & Admin** | Hari 6–9 | Halaman Manajemen Batch paralel Padat & Cair, halaman Riwayat (grafik Recharts + filter + Export CSV), halaman Pengaturan Admin (ambang batas, ukuran tangki, panel simulator, saklar Simulasi/Firebase). | Website fitur lengkap Opsi C (100% jalan di Mode Simulasi) | Kamu (Web) |
| **Fase 4: Testing, Integrasi & Deploy** | Hari 10–14 | Uji otomatis unit/integrasi, UAT *black-box* dengan petugas TPST, penyambungan `FirebaseMonitoringRepository` dengan Firebase partner, *dry-run* dengan ESP32, deploy produksi. | Website live terhubung ESP32/Firebase + hasil uji untuk Bab 4 TA | Kamu & Partner |

*(Catatan: Jika Firebase partner belum selesai di Hari 10, Fase 4 tetap dapat diselesaikan untuk bagian Testing otomatis, Deploy preview Mode Simulasi, dan UAT antarmuka bersama petugas TPST sehingga progres TA tidak terhambat.)*

---

## 4. Testing (Strategi & Matriks Pengujian)

### 4.1 Pengujian Otomatis (*Automated Testing*)
1. **Unit Test (`Vitest`):**
   - `tankCalculations`: jarak tepat di batas penuh/kosong, di bawah *blind zone*, dan nilai normal menghasilkan persentase `0–100%` dan liter akurat.
   - `alertRules`: deteksi pH `< 6`, `6–8`, `> 8`; kelembapan `< threshold`; status offline (`lastHeartbeat` > timeout); data usang (*stale*).
   - `actuatorPriority`: verifikasi prioritas Emergency Stop > Mode Manual > Mode Otomatis (Pompa Air / pH 6–8).
   - `csvExport`: format kolom lengkap, karakter koma/kutip ter-escape aman, dan header UTF-8 BOM valid.
2. **Component & Integration Test (`Vitest` + `React Testing Library`):**
   - Pembatasan akses: user `operator` tidak dapat membuka halaman `/settings`; user belum login diarahkan ke `/login`.
   - Pengaman Motor Pencacah: klik "Nyalakan Pencacah" memunculkan dialog konfirmasi; klik "Batal" tidak mengirim perintah.
   - Umpan balik *Desired vs Reported*: perintah menampilkan status "Menunggu konfirmasi" lalu selesai saat status *reported* berubah (atau menampilkan error saat *timeout*).
   - Batch Paralel: membuat 1 batch padat aktif + 1 batch cair aktif sekaligus diperbolehkan; mencoba membuat batch padat kedua saat masih ada batch padat aktif ditolak dengan pesan jelas.

### 4.2 Pengujian Skenario Flowchart (Menggunakan Simulator Bawaan)
| ID | Skenario Uji | Input / Kondisi | Hasil yang Diharapkan |
|---|---|---|---|
| TC-01 | Sistem Siap (*READY*) | `ready = true`, heartbeat aktif | Status hijau `READY`, waktu RTC tampil, seluruh tombol aktif |
| TC-02 | Error Inisialisasi / Offline | `ready = false` atau heartbeat > 60 dtk | Banner merah error/offline tampil, kontrol manual terkunci aman |
| TC-03 | Baca Sensor Manual | Klik tombol "Baca Sensor" | `readSensorNonce` terkirim, nilai sensor & timestamp diperbarui, log baru muncul di Riwayat |
| TC-04 | Kontrol Pencacah Manual | Klik ON → Konfirmasi Ya | Status Pencacah berubah `ON`, tercatat pada status aktuator |
| TC-05 | Kelembapan Rendah (Auto) | Simulasi kelembapan < threshold (mis. 42%) | Pompa Air otomatis `ON`; jika Pengaduk mode `AUTO`, Pengaduk menyala dengan timer 5 menit |
| TC-06 | pH Asam (`< 6`) | Simulasi pH = `5.3` | Alert Asam muncul, Dosing pH UP `ON`, Dosing pH DOWN `OFF` |
| TC-07 | pH Basa (`> 8`) | Simulasi pH = `8.6` | Alert Basa muncul, Dosing pH DOWN `ON`, Dosing pH UP `OFF` |
| TC-08 | pH Ideal (`6–8`) | pH kembali ke `7.0` | Semua Dosing Pump `OFF`, Pengaduk `AUTO` menyala 5 menit |
| TC-09 | Override Pengaduk Manual | Ubah mode Pengaduk ke `MANUAL` → ON | Pengaduk menyala sesuai perintah web, lencana "Override Manual" tampil |
| TC-10 | Siklus Batch & Export | Buat batch, catat log, selesaikan panen, Export CSV | File CSV terunduh berisi data log sesuai rentang waktu batch tersebut |
| TC-11 | Emergency Stop & Reset | Klik Emergency Stop (termasuk saat offline), lalu Reset dengan konfirmasi | Seluruh aktuator mati & `shredder`/`mixerManualRun` diset `false`; setelah reset, motor manual tetap `OFF` sampai dinyalakan ulang |

### 4.3 Pengujian UAT & Integrasi Hardware
- **UAT (*Black-Box*) bersama Petugas TPST:** Menguji langsung pada ponsel petugas TPST (login, baca indikator padat/cair, nyalakan/matikan pencacah, buat batch & input panen, unduh laporan) dan mencatat hasil lulus/gagal sebagai bahan evaluasi TA.
- **Uji Integrasi ESP32 ↔ Firebase ↔ Web:** Dilakukan setelah Firebase partner aktif: verifikasi format JSON, uji latensi update `< 2 detik`, uji *dry-run* aktuator (relay/LED uji sebelum dihubungkan ke motor daya besar), uji putus WiFi TPST, dan verifikasi *Security Rules* menolak akses anonim.

---

## 5. Deployment (Penerapan)

### 5.1 Konfigurasi Environment (`.env`)
Kredensial Firebase tidak pernah ditulis langsung di kode sumber. Proyek menyediakan template `.env.example`:
```env
# "mock" untuk pengembangan/demo sebelum Firebase partner siap, "firebase" untuk produksi
VITE_DATA_SOURCE=mock

# Diisi saat Firebase partner sudah siap
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_DATABASE_URL=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

### 5.2 Target Hosting
- **Produksi Utama:** **Firebase Hosting** (satu proyek dengan Firebase partner, HTTPS otomatis, gratis di Spark Plan, rewrite SPA di `firebase.json` agar semua route `/batches`, `/history`, `/settings` mengarah ke `index.html`).
- **Preview Cepat (Sebelum Firebase Partner Siap):** **Vercel** (terhubung ke Git, build command `npm run build`, output directory `dist`) agar dosen pembimbing dan petugas TPST langsung bisa membuka link demo kapan saja.

### 5.3 Checklist Transisi dari Mode Simulasi ke Mode Live (*Cutover*)
1. Cocokkan struktur path Firebase partner dengan `src/config/firebasePaths.ts` (sesuaikan pemetaan jika ada perbedaan nama key).
2. Pastikan Firebase Authentication (Email/Password) aktif dan akun Admin serta Operator TPST sudah dibuat beserta node `/users/{uid}`.
3. Pasang **Firebase RTDB Security Rules** dan uji bahwa akses tanpa login ditolak.
4. Isi variabel `.env.production` (atau Environment Variables di Vercel/CI) dengan `VITE_DATA_SOURCE=firebase` dan kredensial Firebase partner.
5. Jalankan `npm run test` dan `npm run build` tanpa error.
6. Lakukan uji *dry-run* bersama partner (ESP32 menyala, motor utama diputus sementara) untuk memverifikasi seluruh perintah dan pembacaan sensor.
7. Aktifkan di lingkungan TPST, verifikasi operasional penuh, dan beri tag rilis `v1.0.0`.

---

## 6. Maintenance & Risk Management (Pemeliharaan & Manajemen Risiko)

### 6.1 Pemeliharaan Operasional
- **Pemantauan Kesehatan Sistem:** Indikator status *heartbeat* ESP32 dan pesan error inisialisasi tampil permanen di header sehingga gangguan sensor/WiFi segera diketahui petugas TPST.
- **Manajemen Kuota & Arsip Data (Firebase Spark Plan):** Karena batas penyimpanan gratis RTDB adalah 1 GB dan unduhan 10 GB/bulan, dilakukan rutinitas:
  - Export CSV setiap kali satu batch selesai dipanen sebagai arsip offline TPST.
  - Pembatasan query tampilan riwayat berdasarkan rentang tanggal/batch (tidak menarik seluruh database sekaligus).
  - Pembersihan/pengarsipan node `/sensorLogs` berusia lebih dari 6 bulan secara berkala oleh Admin melalui **Firebase Console** (setelah mengunduh arsip CSV dari web).
- **Kalibrasi Tanpa Deploy Ulang:** Perubahan ambang kelembapan, batas pH, atau dimensi tangki dapat dilakukan langsung di halaman Pengaturan Admin.
- **Penanganan Perubahan Firmware Partner:** Apabila partner memperbarui struktur JSON di ESP32, penyesuaian cukup dilakukan di `firebasePaths.ts` / `FirebaseMonitoringRepository.ts`, diverifikasi lewat unit test, lalu di-deploy ulang (`npm run build && firebase deploy`).
- **Panduan Singkat Operator TPST:** Disertakan panduan penggunaan 1 halaman berbahasa Indonesia sederhana (cara login, arti warna indikator, prosedur aman menyalakan motor pencacah, dan langkah mencatat panen batch).

### 6.2 Matriks Manajemen Risiko Proyek
| No | Risiko | Dampak | Probabilitas | Mitigasi |
|---|---|---|:---:|---|
| 1 | Firebase / ESP32 partner terlambat selesai mendekati tenggat TA | Tinggi | Tinggi | Web 100% fungsional di Mode Simulasi lengkap dengan simulator flowchart sehingga bimbingan & demo UI tetap berjalan tanpa menunggu hardware. |
| 2 | Nama field/path JSON buatan partner berbeda dari rencana | Sedang | Tinggi | Kirim dokumen kontrak JSON sejak Fase 1 + isolasi pemetaan di 1 file `firebasePaths.ts`. |
| 3 | WiFi TPST sering putus atau listrik padam | Tinggi | Sedang | Logika kontrol otomatis (Pompa Air, Dosing pH) tetap dieksekusi lokal di ESP32; web menampilkan indikator *offline/stale* dan mengunci kendali manual saat terputus. |
| 4 | Salah klik mengaktifkan Motor Pencacah saat petugas dekat mesin | Kritis | Rendah | Login wajib, modal konfirmasi ganda sebelum menyalakan pencacah, serta tombol *Emergency Stop* mencolok. |
| 5 | Pembacaan sensor manual saja membuat aktuator otomatis telat berhenti | Tinggi | Sedang | Dicatat eksplisit pada kontrak partner agar ESP32 tetap membaca sensor berkala saat aktuator otomatis aktif + peringatan *stale data* di web. |
| 6 | Ambang kelembapan `< 5%` di flowchart ternyata salah ketik dari `< 50%` | Sedang | Sedang | Parameter dibuat dapat dikonfigurasi oleh Admin (default `50%`), tidak di-*hardcode*. |
