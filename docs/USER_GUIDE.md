# Panduan Pengguna — Smart Inventory Management

**Versi Aplikasi:** 1.0.0  
**Pengembang:** Gendigital.id — *Solusi Aplikasi Digital*

Smart Inventory Management adalah aplikasi pengelolaan persediaan berbasis Progressive Web Application (PWA) dengan arsitektur **Local-First**. Seluruh data inventaris Anda disimpan secara lokal di perangkat (IndexedDB), dapat digunakan tanpa koneksi internet, dan dapat dicadangkan kapan saja melalui file backup ZIP.

---

## 1. Instalasi Aplikasi (PWA) & Penggunaan Offline

1. Buka alamat resmi Smart Inventory Management melalui Google Chrome, Microsoft Edge, atau Safari.
2. Pada Chrome/Edge desktop, klik ikon **Install** di bilah alamat browser. Pada Android, pilih menu browser lalu ketuk **Tambahkan ke layar utama (Install app)**.
3. Setelah pemuatan awal selesai, aplikasi otomatis menyimpan aset antarmuka di perangkat sehingga seluruh fungsi inventaris (dashboard, produk, transaksi, stock opname, laporan, dan backup/restore) tetap dapat berjalan **tanpa koneksi internet**.
4. Jika versi aplikasi baru tersedia, akan muncul notifikasi pembaruan di bagian atas halaman. Pilih **Perbarui sekarang** untuk memuat versi terbaru atau **Nanti**. Pembaruan aplikasi **tidak menghapus data lokal Anda**.

---

## 2. Aktivasi Lisensi (Build Komersial)

Jika build aplikasi Anda menggunakan lisensi komersial:

1. Buka menu **Lisensi** (atau Anda akan diarahkan otomatis saat pertama kali membuka aplikasi).
2. Masukkan kode lisensi (`GDI-SI-...`) yang Anda terima dari Gendigital.id, lalu klik **Aktifkan Lisensi**.
3. Pastikan perangkat terhubung ke internet saat aktivasi pertama.
4. Setelah aktif, aplikasi tetap dapat digunakan secara offline sesuai masa toleransi offline (standar 30 hari) dan akan memverifikasi ulang secara otomatis ketika perangkat kembali online.

> **Penting:** Menghapus data situs/browser dapat menghapus identitas perangkat lokal. Jika hal ini terjadi, hubungi administrator Gendigital.id untuk melakukan reset perangkat pada lisensi Anda.

---

## 3. Memulai Pencatatan Inventaris

Disarankan menyiapkan data master dengan urutan berikut:

1. **Kategori (`#/categories`)**: Buat kelompok barang (misalnya: Makanan, Minuman, Elektronik). Kategori yang masih dipakai produk tidak dapat dihapus sebelum produknya dipindahkan.
2. **Satuan (`#/units`)**: Buat satuan dasar (misalnya: `Pcs`, `Kg`, `Liter`) dan satuan konversi bila diperlukan (misalnya: `1 Dus = 12 Pcs`).
3. **Supplier (`#/suppliers`)**: Catat nama pemasok, kontak, telepon, email, dan alamat. Anda juga dapat melihat riwayat barang masuk per supplier.
4. **Produk (`#/products`)**: Tambahkan barang lengkap dengan SKU unik, nama produk, kategori, satuan dasar, harga beli, harga jual (opsional), stok minimum, dan stok awal.

---

## 4. Transaksi Stok Masuk & Stok Keluar

Buka menu **Persediaan (`#/inventory`)**:

- **Stok Masuk**: Pilih produk, jumlah, satuan (mendukung konversi otomatis ke satuan dasar), supplier (opsional), harga beli, tanggal transaksi, nomor referensi, dan catatan. Harga pokok produk otomatis diperbarui menggunakan metode rata-rata tertimbang berjalan (*moving average*).
- **Stok Keluar**: Pilih produk, jumlah, tanggal, tujuan/keperluan, nomor referensi, dan catatan. Sistem otomatis menolak transaksi jika jumlah keluar melebihi stok tersedia agar stok tidak pernah negatif.
- **Riwayat Pergerakan**: Setiap transaksi mencatat stok sebelum dan sesudah perubahan sehingga histori selalu dapat diaudit.

---

## 5. Stock Opname

Buka menu **Stock Opname (`#/stock-opname`)**:

1. Klik **Mulai Stock Opname** untuk membuat draf dengan snapshot stok sistem saat ini.
2. Masukkan hasil hitungan **Stok Fisik** pada setiap produk. Sistem otomatis menghitung **Selisih = Stok Fisik - Stok Sistem**.
3. Simpan draf bila perlu melanjutkan nanti, atau klik **Konfirmasi & Sesuaikan Stok** untuk memperbarui stok dan mencatat riwayat `ADJUSTMENT`.
4. Jika ada transaksi stok baru saat draf belum diselesaikan, sistem akan melindungi konsistensi data dengan meminta Anda memulai draf opname baru.

---

## 6. Barcode & QR Code

- Pada halaman **Produk**, klik ikon barcode/QR pada produk untuk menampilkan dan mencetak label **Code 128** atau **QR Code**.
- Gunakan tombol **Pindai Kamera** (pada browser yang mendukung `BarcodeDetector` dengan izin kamera) atau masukkan kode SKU/barcode secara manual di kolom pencarian.

---

## 7. Laporan Inventaris

Buka menu **Laporan (`#/reports`)** untuk melihat:

- **Laporan Persediaan & Valuasi**: Total stok dan estimasi nilai persediaan berdasarkan harga pokok rata-rata tertimbang.
- **Laporan Stok Minimum**: Daftar produk yang stoknya menipis atau habis.
- **Laporan Pergerakan Stok**: Filter berdasarkan rentang tanggal, kategori, dan jenis transaksi.
- Gunakan tombol **Ekspor CSV** untuk mengunduh data ke spreadsheet, atau **Cetak / Simpan PDF** melalui dialog cetak browser.

---

## 8. Backup & Restore Mandiri (*Your Data, Your Control*)

Buka menu **Backup & Restore (`#/backup`)**:

### Membuat Backup
1. Klik **Backup Sekarang** untuk mengunduh arsip `gendigital_smart_inventory_backup_YYYYMMDD_HHMMSS.zip`.
2. Anda dapat mengaktifkan **Enkripsi Password** (AES-256-GCM) untuk menghasilkan file `.zip.enc`. **Simpan password di tempat aman** karena password tidak disimpan di aplikasi maupun server dan tidak dapat dipulihkan jika hilang.
3. Simpan file backup di lokasi terpisah (flashdisk, harddisk eksternal, atau cloud drive pribadi Anda).
4. Atur **Pengingat Backup** (harian, 3 hari, mingguan, atau bulanan) agar Anda selalu diingatkan saat membuka aplikasi.

### Memulihkan Data (Restore)
1. Pilih file `.zip` atau `.zip.enc` dari perangkat Anda (masukkan password jika terenkripsi).
2. Sistem memvalidasi format, kelengkapan file, checksum SHA-256, dan relasi data, lalu menampilkan **Pratinjau Backup**.
3. Pilih mode pemulihan:
   - **Replace All**: Mengganti seluruh data inventaris lokal dengan isi backup (memerlukan konfirmasi).
   - **Merge Data**: Menggabungkan data backup dengan data lokal tanpa duplikasi ID, dengan pilihan kebijakan konflik (pertahankan lokal atau timpa dari backup).
4. Jika terjadi kegagalan, transaksi database otomatis dibatalkan (*rollback*) sehingga data lama tetap utuh.

---

## 9. Pemantauan Penyimpanan & Pengaturan

Buka menu **Pengaturan (`#/settings`)** untuk:
- Melihat kapasitas penggunaan penyimpanan lokal browser (peringatan muncul otomatis jika penggunaan mencapai 80%).
- Memeriksa status koneksi **Online / Offline**.
- Memeriksa versi aplikasi dan pembaruan secara manual (**Periksa pembaruan**).
- Membaca **Syarat & Ketentuan** serta **Kebijakan Privasi**.
