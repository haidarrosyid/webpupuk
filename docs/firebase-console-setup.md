# Panduan Setup Firebase Console (`fermentasi-pupuk-organik`)

Panduan klik-demi-klik untuk mengaktifkan mode **Firebase Live** pada Web Dashboard TA TPST UNDIP agar sinkron 100% dengan kontrak data ESP32 (`docs/partner-firebase-contract.md`) dan aturan keamanan (`database.rules.json`).

---

## Prasyarat

- Akses Editor/Owner ke proyek Firebase **`fermentasi-pupuk-organik`** (region `asia-southeast1`) di [Firebase Console](https://console.firebase.google.com/).
- File `.env` lokal di root proyek (`e:\webta\.env`) sudah terisi 7 kredensial `VITE_FIREBASE_*` (jangan pernah commit `.env` ke GitHub).

---

## Langkah 1 — Pasang Security Rules RTDB

1. Buka Firebase Console -> proyek **`fermentasi-pupuk-organik`** -> **Build -> Realtime Database -> tab Rules**.
2. Salin seluruh isi file [`database.rules.json`](../database.rules.json) dan tempelkan ke editor Rules.
3. Klik **Publish**.

> **Catatan keamanan:** Rules ini menolak semua akses anonim, memastikan hanya akun dengan `users/{uid}/active === true` yang dapat membaca/mengirim perintah, membatasi penulisan `/config` dan `/users` khusus `role === "admin"`, serta memasang indeks `".indexOn": ["timestamp"]` pada `/sensorLogs`.

---

## Langkah 2 — Aktifkan Authentication (Email/Password) & Buat Akun Admin Pertama

1. Buka menu **Build -> Authentication -> Sign-in method**.
2. Klik **Add new provider -> Email/Password** -> aktifkan toggle **Enable** (Email link passwordless tidak perlu) -> klik **Save**.
3. Pindah ke tab **Users** -> klik **Add user**.
4. Masukkan email dan password untuk akun **Admin** pertama (mis. `admin@tpst.id`), lalu klik **Add user**.
5. Pada tabel daftar Users, salin nilai **User UID** akun Admin tersebut (contoh: `AbCdEf1234567890...`).

---

## Langkah 3 — Inisialisasi Struktur Data Awal RTDB (Seed)

Buka [`docs/firebase-setup-seed.json`](./firebase-setup-seed.json) dan ganti `GANTI_DENGAN_UID_ADMIN_ANDA` serta `email` sesuai akun Admin dari Langkah 2.

- **Jika Realtime Database masih kosong (belum ada data dari ESP32):**
  1. Buka **Realtime Database -> tab Data**.
  2. Klik ikon menu tiga titik (`⋮`) di kanan atas pohon data root -> pilih **Import JSON**.
  3. Pilih file `firebase-setup-seed.json` yang sudah diganti UID-nya -> klik **Import**.
- **Jika ESP32 (Haryo) sudah mulai menulis data ke RTDB:**
  > **JANGAN pakai Import JSON di root `/`** karena akan menimpa node yang sudah dibuat ESP32.
  1. Tambahkan node `users` secara manual (klik `+` pada root -> isi key `users`, lalu buat child `<UID_ADMIN>` berisi `name`, `email`, `role: "admin"`, `active: true`).
  2. Tambahkan node `config` sesuai nilai default di `firebase-setup-seed.json` jika belum ada.

---

## Langkah 4 — Uji Login & Beralih ke Mode Firebase Live

1. Pastikan dev server berjalan (`npm run dev`).
2. Di halaman **Pengaturan Admin -> Sumber Data Adapter**, klik **Pindah ke Firebase Live** (atau ubah `VITE_DATA_SOURCE=firebase` di `.env` lokal lalu restart dev server).
3. Login di halaman `/login` menggunakan email & password akun Admin dari Langkah 2.
4. Setelah masuk:
   - Status perangkat akan tampil **Perangkat Offline** sampai ESP32 mulai mengirim heartbeat ke `/device/status/lastHeartbeat` (ini perilaku pengaman yang benar).
   - Untuk mendaftarkan **Operator TPST** tambahan:
     1. Buat akunnya terlebih dahulu di **Firebase Console -> Authentication -> Users -> Add user**, lalu salin UID-nya.
     2. Di Web Dashboard -> **Pengaturan Admin -> Kelola Akun Pengguna (RBAC)** -> klik **+ Daftarkan UID**, masukkan UID, Nama, Email, dan pilih role `Operator TPST`.

---

## Langkah 5 — Sinkronisasi dengan Firmware ESP32 (Haryo)

Bagikan dokumen [`docs/partner-firebase-contract.md`](./partner-firebase-contract.md) ke tim Hardware/ESP32. Pastikan 4 hal berikut selaras:

1. **Path node RTDB** cocok dengan [`src/config/firebasePaths.ts`](../src/config/firebasePaths.ts). Jika di firmware ESP32 ada penamaan node yang berbeda, cukup sesuaikan path di satu file `src/config/firebasePaths.ts` tanpa mengubah komponen UI.
2. **Server Timestamp:** ESP32 menulis `{ ".sv": "timestamp" }` pada `device/status/lastHeartbeat`, `sensors/latest/timestamp`, `sensorLogs/{id}/timestamp`, dan `actuators/reported/updatedAt`.
3. **Konfirmasi Baca Sensor Manual:** ESP32 menyalin `/commands/readSensorNonce` ke `/sensors/latest/ackReadSensorNonce` setiap kali pembacaan manual selesai.
4. **Pengaman TTL 15 Detik & Emergency Stop Latch:** ESP32 mengabaikan perintah motor yang usianya > 15 detik (`serverNow - commands.requestedAt > 15000`) dan selalu mematikan seluruh 5 aktuator jika `/commands/emergencyStop === true`.
