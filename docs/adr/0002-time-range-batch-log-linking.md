# 0002: Penautan Log Sensor ke Batch Produksi Melalui Rentang Waktu

Node `/sensorLogs` di Firebase RTDB tidak menyimpan foreign key `batchId`; sebagai gantinya, website menautkan **Log Sensor** ke setiap **Batch Produksi** berdasarkan rentang waktunya (`startDate <= log.timestamp <= actualHarvestDate || now`). Keputusan ini memisahkan sepenuhnya logika manajemen batch dari firmware ESP32 partner sehingga mikrokontroler cukup mendorong rekaman sensor secara statis tanpa melacak alur produksi di web.

## Considered Options

- **ESP32 membaca active `batchId` dan menuliskannya ke setiap log:** Membebani firmware partner dengan state sinkronisasi tambahan dan rawan salah tag jika **Operator TPST** baru mencatat batch setelah mesin sempat dinyalakan.
- **Web menyalin log sensor ke sub-node `/batches/{id}/logs`:** Log berhenti tercatat saat tidak ada browser yang sedang terbuka di TPST.

## Consequences

- Sistem memberlakukan aturan domain ketat: maksimal hanya boleh ada **1 Batch Produksi aktif per jenis** (`solid` dan `liquid` berjalan paralel, tetapi dua batch `solid` tidak boleh aktif bersamaan) agar rentang waktu tidak pernah tumpang tindih. Pembuatan batch baru pada tanggal WIB yang sama dengan batch yang baru dipanen otomatis menyesuaikan `startDate` agar tidak tumpang tindih dengan `actualHarvestDate` sebelumnya.
- Pengoperasian mesin dan pencatatan **Log Sensor** tetap berjalan mandiri meskipun belum ada **Batch Produksi** yang dibuka (tetap dapat dilihat melalui filter Rentang Tanggal).
- Query log dibatasi rentang tanggal dan maksimum 2.000 titik dengan *downsampling* grafik (yang tetap mempertahankan titik ekstrem anomali) agar tetap ringan di ponsel TPST dan hemat kuota Firebase Spark Plan.
