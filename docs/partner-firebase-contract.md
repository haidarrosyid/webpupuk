# Kontrak Integrasi Firebase RTDB (Web Dashboard <-> ESP32)

Dokumen ini adalah acuan sinkronisasi antara subsistem **Web Dashboard (Muchammad Haidar Rosyid - 21060122140160)** dan subsistem **Hardware/Firmware ESP32 (Haryo Tejo Baskoro - 21060122140172)** pada proyek TA TPST UNDIP.

> **Isolasi Path:** Jika nama path/node di proyek Firebase berbeda, perubahan di sisi Web cukup dilakukan di satu file: `src/config/firebasePaths.ts`.

---

## 1. Struktur Node JSON RTDB (Zona ESP32 & Bersama)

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
  "sensorLogs": {
    "-O1abc123": {
      "timestamp": 1796572800000,
      "source": "manual",
      "solid": { "nitrogen": 145, "phosphorus": 62, "potassium": 180, "temperature": 36.4, "moisture": 54.2 },
      "liquid": { "ph": 6.8, "tds": 950, "distanceCm": 45.0 },
      "power": { "voltageV": 221.5, "currentA": 1.42, "powerW": 314.5, "energyKwh": 12.64 },
      "actuators": { "shredder": false, "waterPump": false, "mixerRunning": false, "dosingPhUp": false, "dosingPhDown": false }
    }
  }
}
```

> **Catatan `solid.ec`:** Field `ec` pada `solid` bersifat **opsional** (`number?`). Web dan `database.rules.json` menerima data baik dengan maupun tanpa `ec`; pada v1 nilai `ec` belum ditampilkan di kartu UI dashboard.

---

## 2. Aturan Autentikasi & Komunikasi Wajib (Firmware ESP32)

1. **Autentikasi Perangkat Least-Privilege (`/deviceAuth/{esp32Uid}`):**
   - ESP32 wajib login menggunakan akun Firebase Authentication Email/Password khusus perangkat (mis. `esp32-device@tpst.id`) dan UID-nya didaftarkan di node tersembunyi `/deviceAuth/{esp32Uid}: true` (bukan menggunakan database secret legacy atau akun Admin).
   - Pada `database.rules.json`, UID pada `/deviceAuth` hanya memiliki hak tulis pada Zona 1 (`/device/status`, `/sensors/latest`, `/actuators/reported`, dan *append-only* `/sensorLogs/$logId`) serta hak baca pada `/commands` dan `/config`.
2. **Firebase Server Timestamp (`{ ".sv": "timestamp" }`):** Gunakan server timestamp untuk `device/status/lastHeartbeat`, `sensors/latest/timestamp`, `sensorLogs/{id}/timestamp`, dan `actuators/reported/updatedAt`. RTC DS3231 dikirim ke `device/status/rtcTime` khusus tampilan UI.
3. **Konfirmasi Baca Sensor Manual (`ackReadSensorNonce`):** Saat `/commands/readSensorNonce` berubah, ESP32 membaca seluruh sensor, menulis `/sensors/latest` dengan `ackReadSensorNonce` sama persis dengan `readSensorNonce`, dan mendorong 1 catatan **Log Sensor** ke `/sensorLogs`.
4. **Emergency Stop & Offline E-Stop Latch (Prioritas Tertinggi, Cek Sebelum TTL):**
   - Saat boot, saat reconnect WiFi/Firebase, dan pada setiap iterasi loop, ESP32 **wajib membaca `/commands/emergencyStop` TERLEBIH DAHULU sebelum memeriksa TTL 15 detik**.
   - Jika `/commands/emergencyStop === true` (berapa pun usia `requestedAt`-nya), ESP32 wajib langsung mematikan seluruh 5 aktuator (**Motor Pencacah**, **Motor Pengaduk**, **Pompa Air**, **Dosing pH UP**, **Dosing pH DOWN**) dan menulis `emergencyStop: true` + seluruh relay `false` ke `/actuators/reported`.
5. **Pengaman TTL 15 Detik & Desired-vs-Reported (Khusus Perintah Aktifkan Motor):**
   - Setelah dipastikan `emergencyStop === false`, abaikan perintah `shredder = true` atau `mixerManualRun = true` jika `(serverNow - commands.requestedAt) > 15000 ms` agar motor tidak menyala mendadak saat WiFi pulih.
   - Setiap perubahan relay wajib segera dilaporkan kembali ke `/actuators/reported` (karena Web melakukan rollback jika tidak ada ACK dalam 10 detik).
6. **Frekuensi Penulisan Hemat Kuota Spark Plan:**
   - `/device/status/lastHeartbeat`: kirim setiap 15-30 detik (Web menandai **Perangkat Offline** jika melampaui `config.staleTimeoutSec`, default 60 detik).
   - `/sensors/latest`: perbarui saat **Baca Sensor Manual** dan setiap 5-10 detik ketika aktuator otomatis (**Pompa Air** / **Dosing pH**) sedang aktif.
   - `/sensorLogs`: push permanen (*append-only*, jangan pernah menghapus/menimpa key lama) hanya saat (a) **Baca Sensor Manual**, (b) perubahan status aktuator `ON <-> OFF`, dan (c) berkala setiap 15 menit. ESP32 **tidak perlu** tahu ID **Batch Produksi**.
7. **Security Rules:** Pasang [`database.rules.json`](../database.rules.json) di Firebase Console agar akses anonim ditolak, skema payload tervalidasi (`$other: false`), dan `/sensorLogs` memiliki indeks `".indexOn": ["timestamp"]`.

---

## 3. Node Khusus Manajemen Web (Referensi Skema Lengkap)

Node di bawah dikelola oleh Web Dashboard (tidak perlu dibaca atau ditulis oleh ESP32):

- **`/batches/{batchId}`:** Menyimpan **Batch Produksi** (`id`, `code`, `type: solid|liquid`, `status: active|harvested|cancelled`, `startDate`, `targetHarvestDate`, `actualHarvestDate`, `inputMaterialDesc`, `inputAmount`, `inputUnit`, `harvestYield`, `harvestUnit`, `createdBy` [Auth UID], `createdByName?`) beserta sub-node komposisi append-only **`/batches/{batchId}/notes/{noteId}`** (`id`, `timestamp`, `author`, `text`).
- **`/users/{uid}`:** Profil otorisasi RBAC (`name`, `email`, `role: admin|operator`, `active: boolean`). Pengguna dengan `active !== true` langsung ditolak saat login maupun saat sesi berjalan.
- **`/deviceAuth/{esp32Uid}`:** Peta boolean tersembunyi (`.read: false, .write: false` bagi seluruh klien) yang diisi oleh pemilik proyek di Firebase Console untuk mengotorisasi penulisan telemetri ESP32.
