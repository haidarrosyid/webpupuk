# 0001 — Client-Side SPA dengan Data Adapter Layer Tanpa Backend Server

Web dashboard dibangun sebagai Single Page Application (React + Vite + TypeScript) yang berkomunikasi langsung ke Firebase Realtime Database dan Firebase Authentication melalui satu interface `MonitoringRepository`, tanpa server backend custom maupun database SQL tersendiri. Keputusan ini diambil karena perangkat ESP32 pada arsitektur TA sudah menggunakan Firebase sebagai pusat data, proyek harus selesai secepatnya dengan biaya gratis, dan Firebase sedang dikerjakan secara paralel oleh partner sehingga web wajib berjalan penuh lebih dulu menggunakan `MockMonitoringRepository`.

## Considered Options

- **Next.js Full-Stack (Client + API Routes + Firebase Admin):** Memungkinkan pembuatan akun operator langsung dari web tanpa logout Admin, tetapi membutuhkan service account dari partner, konfigurasi server tambahan, serta hosting server berbayar/terbatas yang memperlambat jadwal TA.
- **Backend Custom (Laravel/Express + MySQL):** Menimbulkan *double database* di samping Firebase dan menambah kompleksitas sinkronisasi dengan ESP32.
- **HTML + Vanilla JS via CDN:** Setup awal ringan, tetapi tidak terstruktur untuk manajemen state Opsi C (realtime + batch paralel + grafik + simulator) dan sulit diuji otomatis.

## Consequences

- Keamanan akses dan pembatasan role pada mode Firebase Live sepenuhnya bergantung pada Firebase RTDB Security Rules yang wajib dipasang bersama partner.
- Pembuatan akun Firebase Auth baru pada mode Live dilakukan melalui Firebase Console, bukan dari endpoint server di dalam aplikasi.
- Seluruh perubahan struktur path dari Firebase partner terisolasi di `src/config/firebasePaths.ts` dan `FirebaseMonitoringRepository`, sementara demo & pengujian tetap berjalan mandiri melalui `MockMonitoringRepository` (`localStorage`).
