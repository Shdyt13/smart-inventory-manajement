# Panduan Administrator Lisensi — Smart Inventory Management

**Versi:** 1.0.0  
**Pengembang:** Gendigital.id

Dashboard Administrator Lisensi digunakan oleh tim internal Gendigital.id untuk mengelola lisensi pelanggan, aktivasi perangkat, dan pencatatan rilis versi produk. Administrator **tidak memiliki akses** ke data inventaris lokal pelanggan.

---

## 1. Mengakses Dashboard Admin

1. Buka aplikasi pada route tersembunyi: `<URL-Aplikasi>/#/admin` (contoh lokal: `http://localhost:5173/#/admin`).
2. Masukkan **Username** dan **Password** akun admin.
3. Sesi admin disimpan sementara di memori browser (berlaku 4 jam) dan otomatis berakhir saat tab ditutup atau tombol **Keluar** diklik.
4. Untuk mencegah *brute-force*, sistem membatasi maksimal **8 percobaan login gagal per 15 menit** per alamat IP.

---

## 2. Mengelola Lisensi Pelanggan

### Membuat Lisensi Baru
1. Pada bagian **Buat Lisensi Baru**, isi:
   - **Nama Pelanggan** (misalnya nama usaha atau pemilik lisensi).
   - **Batas Perangkat** (`1` sampai `100`; standar MVP adalah `1`).
   - **Tanggal Kedaluwarsa** (opsional; kosongkan untuk lisensi tanpa batas waktu).
2. Klik **Buat Lisensi**.
3. **Kode lisensi (`GDI-SI-...`) hanya ditampilkan satu kali.** Segera salin dan kirimkan ke pelanggan melalui kanal resmi. Database D1 hanya menyimpan hash SHA-256 dari kode tersebut.

### Mengubah, Menangguhkan, atau Mengaktifkan Kembali Lisensi
- Pada daftar lisensi, ubah **Status** (`active` / `suspended`), **Batas Perangkat**, atau **Tanggal Kedaluwarsa**, lalu klik **Simpan**.
- Lisensi berstatus `suspended` akan ditolak saat pelanggan melakukan verifikasi online berikutnya.

### Reset Aktivasi Perangkat
- **Reset Semua Perangkat**: Mencabut seluruh perangkat aktif pada lisensi tersebut (misalnya saat pelanggan mengganti perangkat atau menghapus storage browser).
- **Reset Satu Perangkat**: Buka panel **Riwayat Aktivasi** pada lisensi terkait, lalu klik **Reset** pada perangkat tertentu yang ingin dicabut.

### Memantau Riwayat Aktivasi
- Klik **Riwayat Aktivasi** untuk melihat daftar perangkat aktif (`device_id`, label, waktu aktivasi, waktu verifikasi terakhir) serta log kejadian (`activated`, `verified`, `reset`, dll.).

---

## 3. Manajemen Versi Produk (*Product Version Management*)

Bagian **Versi Produk** memungkinkan administrator mencatat dan mempublikasikan informasi rilis aplikasi:

1. Isi **Versi** (format semver, contoh `1.1.0`), **Versi Minimum** (contoh `1.0.0`), **Status** (`draft`, `current`, `retired`), **Catatan Rilis**, **URL Unduhan** (opsional, wajib HTTPS), dan opsi **Force Update**.
2. Hanya satu versi yang dapat berstatus `current` pada satu waktu; menandai versi baru sebagai `current` otomatis mengubah versi `current` sebelumnya menjadi `retired`.
3. Aplikasi pengguna secara otomatis memeriksa endpoint publik `GET /api/v1/product-versions/latest` saat online dan menampilkan banner notifikasi pembaruan beserta catatan rilis jika versi `current` lebih baru daripada versi aplikasi terpasang.

---

## 4. Bootstrap Akun Admin (CLI)

Akun admin baru dibuat melalui skrip CLI agar password tidak pernah ditulis dalam plaintext di repositori:

```sh
npm run license:admin-seed -- <username>
```

1. Simpan password sekali tampil yang dicetak oleh skrip ke password manager internal.
2. Simpan pernyataan SQL yang dihasilkan ke file sementara (jangan di-commit, mis. `workers/license-api/.dev-admin-seed.sql`).
3. Jalankan migrasi pada database D1:
   - **Lokal:**
     ```sh
     npx wrangler d1 execute gendigital-license --local --file workers/license-api/.dev-admin-seed.sql --config workers/license-api/wrangler.toml
     ```
   - **Produksi:**
     ```sh
     npx wrangler d1 execute gendigital-license --remote --file workers/license-api/.dev-admin-seed.sql --config workers/license-api/wrangler.toml
     ```
4. Hapus file `.dev-admin-seed.sql` setelah selesai dieksekusi.

---

## 5. Praktik Keamanan Operasional

- Jangan pernah membagikan `LICENSE_SIGNING_PRIVATE_KEY` atau `ADMIN_SESSION_SECRET`, dan jangan masukkan keduanya ke konfigurasi frontend (Cloudflare Pages).
- Gunakan origin HTTPS resmi pada `ALLOWED_ORIGINS` di Worker produksi.
- Lakukan rotasi kredensial admin secara berkala dan tinjau `admin_audit_log` di D1 bila diperlukan.
