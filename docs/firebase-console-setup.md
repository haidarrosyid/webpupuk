# Panduan Setup Firebase Console (`fermentasi-pupuk-organik`)

Panduan klik-demi-klik untuk mengaktifkan mode **Firebase Live** pada Web Dashboard TA TPST UNDIP agar sinkron 100% dengan kontrak data ESP32 ([`docs/partner-firebase-contract.md`](./partner-firebase-contract.md)) dan aturan keamanan ([`database.rules.json`](../database.rules.json)).

---

## Prasyarat

- Akses Editor/Owner ke proyek Firebase **`fermentasi-pupuk-organik`** (region `asia-southeast1`) di [Firebase Console](https://console.firebase.google.com/).
- File `.env` lokal di root proyek (`e:\webta\.env`) sudah terisi 7 kredensial `VITE_FIREBASE_*` (jangan pernah commit `.env` ke GitHub).
- Target proyek default sudah tersedia di [`.firebaserc`](../.firebaserc) dan konfigurasi hosting/header keamanan tersedia di [`firebase.json`](../firebase.json).

---

## Langkah 1: Pasang Security Rules RTDB

1. Buka Firebase Console -> proyek **`fermentasi-pupuk-organik`** -> **Build -> Realtime Database -> tab Rules**.
2. Salin seluruh isi file [`database.rules.json`](../database.rules.json) dan tempelkan ke editor Rules (atau deploy via `firebase deploy --only database`).
3. Klik **Publish**.

> **Catatan keamanan:** Rules ini menolak semua akses anonim, mengisolasi hak tulis telemetri Zona 1 khusus UID ESP32 di `/deviceAuth/{esp32Uid}`, memastikan hanya akun dengan `users/{uid}/active === true` yang dapat membaca/mengirim perintah, membatasi penulisan `/config` dan `/users` khusus `role === "admin"` (dengan pelindung anti-self-lockout), memvalidasi tipe dan field ilegal (`$other: false`), membatasi query `/sensorLogs` (`limitToLast <= 2000`), serta memasang indeks `".indexOn": ["timestamp"]`.

---

## Langkah 2: Aktifkan Authentication (Email/Password) & Buat Akun Admin + ESP32

1. Buka menu **Build -> Authentication -> Sign-in method**.
2. Klik **Add new provider -> Email/Password** -> aktifkan toggle **Enable** (Email link passwordless tidak perlu) -> klik **Save**.
3. Pindah ke tab **Users** -> klik **Add user** untuk membuat akun **Admin** pertama (mis. `admin@tpst.id`), lalu salin **User UID**-nya.
4. Klik **Add user** lagi untuk membuat akun perangkat khusus **ESP32** (mis. `esp32-device@tpst.id`) dengan password kuat, lalu salin **User UID** ESP32 tersebut.

---

## Langkah 3: Inisialisasi Struktur Data Awal RTDB (Seed)

Buka [`docs/firebase-setup-seed.json`](./firebase-setup-seed.json), lalu ganti:
- `GANTI_DENGAN_UID_ADMIN_ANDA` (serta `email` & `name`) dengan UID akun **Admin** dari Langkah 2.
- `GANTI_DENGAN_UID_ESP32_ANDA` pada blok `deviceAuth` dengan UID akun **ESP32** dari Langkah 2.

Pilih salah satu jalur berikut:
- **Jika Realtime Database masih kosong (belum ada data dari ESP32):**
  1. Buka **Realtime Database -> tab Data**.
  2. Klik ikon menu tiga titik (`⋮`) di kanan atas pohon data root -> pilih **Import JSON**.
  3. Pilih file `firebase-setup-seed.json` yang sudah diisi kedua UID-nya -> klik **Import**.
- **Jika ESP32 (Haryo) sudah mulai menulis data ke RTDB:**
  > **JANGAN pakai Import JSON di root `/`** karena akan menimpa node yang sudah dibuat ESP32.
  1. Tambahkan node `deviceAuth` pada root `/` berisi `<UID_ESP32>: true`.
  2. Tambahkan node `users` pada root `/` berisi `<UID_ADMIN>` dengan field `name`, `email`, `role: "admin"`, `active: true`.
  3. Tambahkan node `config` sesuai nilai default di `firebase-setup-seed.json` jika belum ada.

---

## Langkah 4: Uji Login & Beralih ke Mode Firebase Live

1. Pastikan dev server berjalan (`npm run dev`).
2. Di halaman **Pengaturan Admin -> Sumber Data Adapter**, klik **Pindah ke Firebase Live** (atau ubah `VITE_DATA_SOURCE=firebase` di `.env` lokal lalu restart dev server).
3. Login di halaman `/login` menggunakan email & password akun **Admin** dari Langkah 2.
4. Setelah masuk:
   - Status perangkat akan tampil **Perangkat Offline** sampai ESP32 mulai mengirim heartbeat ke `/device/status/lastHeartbeat` (ini perilaku pengaman yang benar).
   - Untuk mendaftarkan **Operator TPST** tambahan:
     1. Buat akunnya terlebih dahulu di **Firebase Console -> Authentication -> Users -> Add user**, lalu salin UID-nya.
     2. Di Web Dashboard -> **Pengaturan Admin -> Kelola Akun Pengguna (RBAC)** -> klik **+ Daftarkan UID**, masukkan UID, Nama, Email, dan pilih role `Operator TPST`.
   - Jika suatu akun dinonaktifkan (`active = false`), sesi browser akun tersebut langsung dikeluarkan otomatis secara realtime via listener `onValue`.

---

## Langkah 5: Sinkronisasi dengan Firmware ESP32 (Haryo)

Bagikan dokumen [`docs/partner-firebase-contract.md`](./partner-firebase-contract.md) ke tim Hardware/ESP32. Pastikan 5 hal berikut selaras:

1. **Autentikasi ESP32:** Firmware login dengan email & password akun perangkat (`esp32-device@tpst.id`) yang UID-nya sudah didaftarkan di `/deviceAuth/{esp32Uid}: true`.
2. **Path node RTDB:** Cocok dengan [`src/config/firebasePaths.ts`](../src/config/firebasePaths.ts). Jika ada perbedaan penamaan node, cukup sesuaikan di satu file tersebut tanpa mengubah komponen UI.
3. **Server Timestamp:** ESP32 menulis `{ ".sv": "timestamp" }` pada `device/status/lastHeartbeat`, `sensors/latest/timestamp`, `sensorLogs/{id}/timestamp`, dan `actuators/reported/updatedAt`.
4. **Konfirmasi Baca Sensor Manual:** ESP32 menyalin `/commands/readSensorNonce` ke `/sensors/latest/ackReadSensorNonce` setiap kali pembacaan manual selesai.
5. **Emergency Stop Latch & TTL 15 Detik:** Saat boot/reconnect dan di setiap loop, ESP32 wajib memeriksa `/commands/emergencyStop === true` **sebelum** mengevaluasi TTL 15 detik, lalu mematikan seluruh 5 aktuator jika aktif. Perintah menyalakan motor (`shredder` / `mixerManualRun`) diabaikan bila usianya > 15 detik (`serverNow - commands.requestedAt > 15000`).

---

## Langkah 6: Deploy ke Firebase Hosting (Opsional untuk Produksi)

```bash
npm run build
firebase deploy --only hosting,database
```
