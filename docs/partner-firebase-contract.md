# Kontrak Integrasi Firebase RTDB (Web Dashboard <-> ESP32)

Dokumen ini adalah acuan sinkronisasi antara subsistem **Web Dashboard (Muchammad Haidar Rosyid - 21060122140160)** dan subsistem **Hardware/Firmware ESP32 (Haryo Tejo Baskoro - 21060122140172)** pada proyek TA TPST UNDIP.

> **Isolasi Path:** Jika nama path/node di proyek Firebase berbeda, perubahan di sisi Web cukup dilakukan di satu file: `src/config/firebasePaths.ts`.

## 1. Struktur Node JSON RTDB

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

## 2. Aturan Komunikasi Wajib (Firmware ESP32)

1. **Firebase Server Timestamp (`{ ".sv": "timestamp" }`):** Gunakan server timestamp untuk `device/status/lastHeartbeat`, `sensors/latest/timestamp`, `sensorLogs/{id}/timestamp`, dan `actuators/reported/updatedAt`. RTC DS3231 dikirim ke `device/status/rtcTime` khusus tampilan UI.
2. **Konfirmasi Baca Sensor Manual (`ackReadSensorNonce`):** Saat `/commands/readSensorNonce` berubah, ESP32 membaca seluruh sensor, menulis `/sensors/latest` dengan `ackReadSensorNonce` sama persis dengan `readSensorNonce`, dan mendorong 1 catatan Log Sensor ke `/sensorLogs`.
3. **Pengaman TTL 15 Detik & Desired-vs-Reported:** Abaikan perintah `shredder = true` atau `mixerManualRun = true` jika `(serverNow - commands.requestedAt) > 15000 ms` agar motor tidak menyala mendadak saat WiFi pulih. Setiap perubahan relay wajib ditulis kembali ke `/actuators/reported`.
4. **Emergency Stop Prioritas Tertinggi:** Jika `/commands/emergencyStop === true`, matikan seluruh 5 aktuator (`Motor Pencacah`, `Motor Pengaduk`, `Pompa Air`, `Dosing pH UP`, `Dosing pH DOWN`) dan laporkan ke `/actuators/reported`.
5. **Frekuensi Penulisan Hemat Kuota Spark Plan:**
   - `/device/status/lastHeartbeat`: kirim setiap 15-30 detik (offline jika > 60 detik).
   - `/sensors/latest`: perbarui saat Baca Sensor Manual dan setiap 5-10 detik ketika aktuator otomatis (`Pompa Air` / `Dosing pH`) sedang aktif.
   - `/sensorLogs`: push permanen hanya saat (a) Baca Sensor Manual, (b) perubahan status aktuator `ON <-> OFF`, dan (c) berkala setiap 15 menit. ESP32 **tidak perlu** tahu ID Batch Produksi.
6. **Security Rules:** Pasang `database.rules.json` di Firebase Console agar akses anonim ditolak dan `/sensorLogs` memiliki indeks `".indexOn": ["timestamp"]`.
