# 0003 — Firebase Server Timestamp sebagai Otoritas Waktu Komputasi di Atas RTC DS3231

Meskipun perangkat keras ESP32 dilengkapi modul fisik RTC DS3231 sesuai flowchart, seluruh timestamp komputasi (`lastHeartbeat`, `sensors.latest.timestamp`, `sensorLogs.{id}.timestamp`, dan `commands.requestedAt`) menggunakan Firebase Server Timestamp (`{ ".sv": "timestamp" }`), sedangkan nilai RTC DS3231 disimpan terpisah pada field `rtcTime` untuk tampilan jam perangkat. Keputusan ini mencegah kegagalan deteksi Perangkat Offline, kesalahan penautan rentang waktu batch, dan false timeout akibat pergeseran jam RTC (*clock drift*) atau perbedaan zona waktu WIB/UTC+7.

## Considered Options

- **Menggunakan epoch langsung dari RTC DS3231:** Baterai RTC yang melemah atau salah setel offset UTC+7 dapat menyebabkan `lastHeartbeat` terbaca usang secara permanen dan mengunci seluruh kendali manual di TPST.

## Consequences

- Deteksi **Perangkat Offline** (> 60 detik), deteksi **Pembacaan Usang**, timeout rollback perintah 10 detik, dan validasi TTL firmware 15 detik bekerja konsisten di seluruh klien tanpa bergantung pada sinkronisasi jam lokal browser maupun DS3231.
- Pengujian lokal pada Mode Simulasi tetap menggunakan `Date.now()` sebagai pengganti server timestamp melalui abstraksi `MockMonitoringRepository`.
