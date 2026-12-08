# 0003: Firebase Server Timestamp sebagai Otoritas Waktu Komputasi di Atas RTC DS3231

Meskipun perangkat keras ESP32 dilengkapi modul fisik RTC DS3231 sesuai flowchart, seluruh timestamp komputasi (`device.status.lastHeartbeat`, `sensors.latest.timestamp`, `actuators.reported.updatedAt`, `sensorLogs.{id}.timestamp`, dan `commands.requestedAt`) menggunakan Firebase Server Timestamp (`{ ".sv": "timestamp" }`), sedangkan nilai RTC DS3231 disimpan terpisah pada field `rtcTime` khusus tampilan jam perangkat. Di sisi web, `FirebaseMonitoringRepository` juga berlangganan node sistem `.info/serverTimeOffset` sehingga jam komputasi pada `MonitoringContext` selalu tersinkron dengan waktu server Firebase (`Date.now() + serverTimeOffsetMs`). Keputusan ini mencegah kegagalan deteksi **Perangkat Offline**, kesalahan penautan rentang waktu batch, dan false timeout akibat pergeseran jam RTC (*clock drift*), jam perangkat klien yang tidak akurat, atau perbedaan zona waktu WIB/UTC+7.

## Considered Options

- **Menggunakan epoch langsung dari RTC DS3231:** Baterai RTC yang melemah atau salah setel offset UTC+7 dapat menyebabkan `lastHeartbeat` terbaca usang secara permanen dan mengunci seluruh kendali manual di TPST.
- **Membandingkan server timestamp dengan `Date.now()` browser tanpa offset:** Ponsel lapangan dengan jam lokal miring beberapa puluh detik dapat memicu deteksi **Perangkat Offline** palsu atau gagal mendeteksi perangkat yang benar-benar offline.

## Consequences

- Deteksi **Perangkat Offline** (> `staleTimeoutSec`, default 60 detik), deteksi **Pembacaan Usang**, timeout rollback perintah 10 detik, dan validasi TTL firmware 15 detik bekerja konsisten di seluruh klien tanpa bergantung pada sinkronisasi jam lokal browser maupun DS3231.
- Pengujian lokal pada Mode Simulasi tetap menggunakan `Date.now()` dengan offset `0` melalui abstraksi `MockMonitoringRepository`.
