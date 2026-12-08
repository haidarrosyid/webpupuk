# Sistem Monitoring & Kontrol Fermentasi Pupuk Organik TPST

Konteks domain ini mencakup pemantauan parameter fermentasi, pengendalian aktuator mesin, serta pencatatan proses produksi **Pupuk Padat** dan **Pupuk Cair** di fasilitas TPST (Tempat Pengolahan Sampah Terpadu).

## Language

### Peran Pengguna

**Operator TPST**:
Staf lapangan TPST yang mengoperasikan mesin fermentasi harian, memantau sensor, menjalankan kontrol aktuator, mengelola **Batch Produksi**, dan mengunduh laporan.
_Avoid_: Petugas TPST, Orang TPST, User

**Admin**:
Pengelola sistem (peneliti TA) yang mewarisi seluruh hak akses **Operator TPST** sekaligus berwenang mengatur **Ambang Batas**, dimensi tangki, dan daftar akun pengguna.
_Avoid_: Peneliti TA, Superuser, Pemilik

### Produk & Produksi

**Pupuk Padat**:
Hasil fermentasi bahan organik padat yang dipantau melalui kadar N, P, K, suhu, dan kelembapan, serta didukung oleh **Motor Pencacah** dan **Pompa Air**.
_Avoid_: Kompos, Media Padat

**Pupuk Cair**:
Hasil fermentasi organik berbentuk cairan yang dipantau melalui pH, TDS, dan level tangki, serta dijaga keseimbangan keasamannya oleh **Dosing pH UP** dan **Dosing pH DOWN**.
_Avoid_: Larutan Nutrisi, Cairan Nutrisi

**Batch Produksi**:
Satu periode fermentasi terisolasi (*all-in / all-out*) untuk **Pupuk Padat** atau **Pupuk Cair** sejak bahan baku dimasukkan di awal hingga berstatus panen atau dibatalkan; maksimal satu **Batch Produksi** aktif per jenis pada satu waktu.
_Avoid_: Siklus, Lot, Gelombang

**Catatan Batch**:
Catatan lapangan harian bertanggal yang ditambahkan **Operator TPST** atau **Admin** pada sebuah **Batch Produksi** untuk mendokumentasikan kondisi fisik seperti aroma, warna, atau kendala proses.
_Avoid_: Komentar, Log Harian

### Pengukuran & Status Perangkat

**Baca Sensor Manual**:
Perintah yang dipicu **Operator TPST** atau **Admin** untuk meminta pembacaan langsung seluruh sensor pada mesin fermentasi beserta pencatatan **Log Sensor**.
_Avoid_: Refresh Sensor, Tarik Data

**Log Sensor**:
Rekaman historis nilai seluruh sensor dan status aktuator pada satu titik waktu, yang tetap tercatat secara mandiri meski tidak ada **Batch Produksi** aktif dan dapat ditautkan ke suatu **Batch Produksi** berdasarkan rentang waktunya. (Catatan kode internal: tipe TypeScript `SensorSnapshot` merepresentasikan struktur pembacaan terkini `/sensors/latest`, sedangkan UI dan dokumentasi selalu menggunakan istilah **Log Sensor** atau pembacaan sensor.)
_Avoid_: Riwayat Mentah, Snapshot

**Perangkat Offline**:
Kondisi ketika mesin fermentasi tidak mengirimkan sinyal detak hidup melewati batas waktu atau gagal inisialisasi, sehingga seluruh kendali manual dikunci kecuali **Emergency Stop**.
_Avoid_: Mati, Error Koneksi, Stale

**Pembacaan Usang**:
Kondisi ketika mesin tetap daring dan siap, tetapi data sensor terakhir telah melampaui batas kesegaran waktu karena belum ada **Baca Sensor Manual** baru; kondisi ini hanya memicu peringatan visual tanpa mengunci kendali manual.
_Avoid_: Offline, Data Rusak

**Ambang Batas**:
Nilai referensi yang dapat dikonfigurasi **Admin** (meliputi batas bawah kelembapan **Pupuk Padat**, rentang pH ideal **Pupuk Cair**, dimensi tangki, dan batas timeout perangkat) sebagai acuan peringatan serta kontrol otomatis.
_Avoid_: Setting Sensor, Limit

### Aktuator & Keselamatan

**Motor Pencacah**:
Aktuator pencacah bahan baku **Pupuk Padat** yang dikendalikan secara manual dan wajib melewati **Konfirmasi Pengaman** sebelum dinyalakan.
_Avoid_: Shredder, Mesin Giling

**Pompa Air**:
Aktuator otomatis yang mengalirkan air untuk menjaga kelembapan **Pupuk Padat** ketika nilai kelembapan turun di bawah **Ambang Batas**.
_Avoid_: Water Pump, Penyiram

**Dosing pH UP**:
Pompa takar otomatis yang menaikkan tingkat pH **Pupuk Cair** ketika pH turun di bawah batas ideal (`< 6`).
_Avoid_: Dosing Nutrisi UP, Pompa Nutrisi UP

**Dosing pH DOWN**:
Pompa takar otomatis yang menurunkan tingkat pH **Pupuk Cair** ketika pH naik di atas batas ideal (`> 8`).
_Avoid_: Dosing Nutrisi DOWN, Pompa Nutrisi DOWN

**Motor Pengaduk**:
Satu unit aktuator bersama untuk **Pupuk Padat** dan **Pupuk Cair** yang dapat beroperasi dalam mode manual maupun otomatis selama 5 menit saat **Pompa Air** menyala atau saat pH **Pupuk Cair** kembali ke rentang ideal (`6–8`).
_Avoid_: Mixer, Pengaduk Kompos

**Konfirmasi Pengaman**:
Dialog verifikasi sadar yang wajib disetujui **Operator TPST** atau **Admin** sebelum menyalakan **Motor Pencacah** maupun saat melepas **Emergency Stop**.
_Avoid_: Popup, Validasi Tombol

**Emergency Stop**:
Perintah keselamatan prioritas tertinggi yang tetap dapat ditekan bahkan saat **Perangkat Offline** untuk menghentikan seluruh aktuator seketika dan mereset perintah motor manual ke posisi mati hingga dilepas kembali melalui **Konfirmasi Pengaman**.
_Avoid_: Matikan Mesin, Stop Darurat
