# Smart Inventory Management

Aplikasi inventaris local-first oleh Gendigital.id. Pengembangan mengikuti fase pada [PRD](./PRODUCT%20REQUIREMENTS%20DOCUMENT%20(PRD).md).

## Menjalankan aplikasi

```sh
npm install
npm run dev
```

## Pemeriksaan produksi

```sh
npm run build
npm run preview
```

## Status pengembangan — versi 1.0.0 (MVP)

Implementasi mengikuti seluruh enam fase roadmap pada PRD. Fase 1–6 selesai pada sisi kode, pengujian otomatis, optimasi build/PWA, dan dokumentasi rilis. Deployment ke akun Cloudflare produksi menunggu kredensial & provisioning lingkungan produksi.

### Dokumentasi Rilis

- [Panduan Pengguna](docs/USER_GUIDE.md)
- [Panduan Administrator Lisensi](docs/ADMIN_GUIDE.md)
- [Dokumentasi Teknis & Panduan Deployment](docs/TECHNICAL_DOCUMENTATION.md)

### Sudah dikembangkan

#### Fase 1 — Fondasi aplikasi

- Vite, JavaScript ES modules, Tailwind CSS, dan Dexie sebagai wrapper IndexedDB.
- Shell aplikasi responsif, navigasi, halaman pengaturan, halaman syarat dan kebijakan privasi.
- Progressive Web App dengan manifest, ikon, pembaruan service worker, dan cache aset untuk penggunaan offline setelah pemuatan awal.
- Identitas Gendigital.id, logo, warna, dan font lokal.
- Database inventaris lokal bernama `gendigital_smart_inventory`; aplikasi tidak membutuhkan akun atau server database untuk data inventaris.

#### Fase 2 — Inventaris inti

- CRUD produk, kategori, supplier, dan satuan dasar/konversi.
- Pencarian dan filter produk, termasuk status stok, harga, supplier, kategori, dan arsip.
- Barang masuk dan keluar dengan konversi satuan, validasi stok agar tidak negatif, serta penyimpanan stok dan transaksi secara atomik.
- Dashboard ringkasan, nilai persediaan, aktivitas terbaru, dan riwayat transaksi/supplier.
- Snapshot nama produk, SKU, satuan, dan supplier di transaksi; produk yang memiliki riwayat diarsipkan agar histori tetap terjaga.
- Perlindungan penghapusan data master yang masih digunakan.

#### Fase 3 — Inventaris lanjutan

- Stock opname dalam bentuk draf: snapshot stok sistem, input stok fisik, perhitungan selisih, penyimpanan hitungan, konfirmasi penyesuaian, dan histori adjustment.
- Draf opname dapat dibatalkan. Penyelesaian ditolak jika transaksi stok atau daftar produk berubah sejak opname dibuat; pengguna perlu memulai hitungan baru.
- Peringatan stok minimum dan stok habis di dashboard, serta filter produk untuk meninjau barang yang perlu diperiksa.
- Validasi keunikan barcode, pembuatan label barcode Code 128 dan QR Code dari barcode atau SKU, serta pencarian kode manual.
- Pemindaian kamera untuk browser yang menyediakan `BarcodeDetector`; input manual tetap tersedia sebagai fallback.
- Laporan persediaan, stok minimum, dan pergerakan dengan filter tanggal/kategori/jenis transaksi.
- Ekspor laporan ke CSV dengan quoting dan mitigasi formula injection; laporan juga dapat dicetak atau disimpan ke PDF melalui dialog cetak browser.
- Harga pokok produk memakai rata-rata tertimbang berjalan untuk penerimaan stok yang mencantumkan harga. Valuasi laporan adalah estimasi stok saat ini dikalikan harga pokok tersebut.
- Fitur terkait tetap bekerja secara lokal; hasil pindai dan data inventaris tidak dikirim ke server Gendigital.id.

#### Fase 4 — Backup & Restore

- Ekspor backup lengkap seluruh tabel IndexedDB ke ZIP berisi CSV, `manifest.json`, `metadata.csv`, dan `README.txt`.
- Manifest mencatat versi format, tanggal backup, daftar dan jumlah record setiap file, jumlah data per tabel, serta checksum SHA-256 setiap CSV. Nilai null dan penanda CSV berisiko formula dilacak agar ekspor tetap aman dibuka sebagai teks sekaligus dapat dipulihkan tanpa mengubah isi data.
- Validasi ZIP, versi/kelengkapan file, header CSV, jumlah record, checksum, tipe data, ID duplikat, dan konsistensi relasi sebelum restore.
- Pratinjau backup menampilkan metadata, jumlah data, konflik ID, serta konflik kunci unik sebelum proses pemulihan.
- Restore **Replace All** dengan konfirmasi; **Merge** tanpa duplikasi ID, dengan kebijakan konflik untuk memilih data lokal atau data backup; dan pembatalan sebelum restore.
- Restore dijalankan dalam satu transaksi IndexedDB agar kegagalan membatalkan perubahan data.
- Enkripsi opsional dalam browser menggunakan AES-256-GCM dan kunci turunan PBKDF2-SHA-256; password tidak disimpan atau dikirim. File terenkripsi memakai ekstensi `.zip.enc`.
- Cache token dan kunci perangkat lisensi tidak dimasukkan ke backup bisnis. Format backup versi 1.1 tidak menyertakan cache lisensi; backup versi 1.0 tetap dapat dibaca, tetapi data cache lisensi lamanya diabaikan.
- Pengingat backup harian, 3-harian, mingguan, bulanan, atau nonaktif; pemeriksaan dilakukan ketika aplikasi dibuka.
- Riwayat aktivitas backup/restore dan jumlah record disimpan lokal. Riwayat terbaru ditampilkan pada halaman Backup & Restore.
- Ekspor CSV laporan Fase 3 tetap berbeda dari backup lengkap ini.

#### Fase 5 — Sistem lisensi

- Cloudflare Worker API dan migrasi D1 untuk lisensi, aktivasi perangkat, sesi administrator, audit, serta riwayat perangkat.
- Pembuatan kode lisensi acak sekali tampil; hanya hash SHA-256 kode lisensi yang disimpan di D1.
- Aktivasi satu atau beberapa perangkat sesuai batas lisensi, suspensi, tanggal kedaluwarsa, reset seluruh perangkat atau perangkat tertentu, dan riwayat aktivasi.
- Identitas perangkat berupa pasangan kunci ECDSA P-256 acak; private key non-extractable disimpan lokal di IndexedDB dan membuktikan kepemilikan saat aktivasi/verifikasi. Tidak menggunakan fingerprint perangkat.
- Token aktivasi bertanda tangan ES256 diverifikasi lokal; verifikasi online memperbarui token dengan toleransi offline awal 30 hari.
- Route aktivasi pengguna; route admin tersembunyi `#/admin` dengan login, pembuatan/pengelolaan lisensi, pembatasan percobaan masuk, dan token sesi admin sementara di memori.
- Dashboard admin mencatat versi produk dan catatan rilis, serta terhubung ke endpoint publik `GET /api/v1/product-versions/latest` untuk notifikasi pembaruan aplikasi pengguna.
- Cache lisensi tetap terpisah dari data inventaris dan tidak ikut backup/restore bisnis.

#### Fase 6 — Finalisasi & Kesiapan Deployment

- Notifikasi pembaruan PWA terkontrol (`registerType: 'prompt'`) dengan pilihan **Perbarui sekarang** / **Nanti** serta pemeriksaan pembaruan manual di Pengaturan tanpa menghapus data lokal.
- Koneksi Product Version Management ke aplikasi pengguna melalui endpoint publik `/api/v1/product-versions/latest` dan evaluasi semver (`updateAvailable` / `force_update` / `minimum_version`).
- Pemantauan kuota penyimpanan lokal (`navigator.storage.estimate()`) pada halaman Pengaturan, peringatan otomatis saat penggunaan ≥ 80%, serta penanganan pesan `QuotaExceededError`.
- Optimasi bundle produksi dengan pemisahan vendor chunk (`vendor-db`, `vendor-backup`, `vendor-codes`), pembersihan cache Workbox otomatis, dan header keamanan Cloudflare Pages (`public/_headers`).
- Rangkaian pengujian otomatis (`npm test`) mencakup unit test utilitas/kriptografi/keamanan API Worker, integrasi CSV Formula Injection, enkripsi backup AES-256-GCM, serta benchmark performa pencarian lokal.
- Dokumentasi rilis lengkap: Panduan Pengguna, Panduan Administrator, dan Dokumentasi Teknis & Deployment.

### Belum dilakukan (lingkungan produksi)

- Provisioning & deployment ke akun Cloudflare produksi (pembuatan D1 produksi, pengaturan secret Worker, `ALLOWED_ORIGINS` domain resmi, bootstrap admin produksi, serta build Cloudflare Pages).
- Uji lintas browser penuh di perangkat produksi (Chrome, Edge, Firefox, Safari) dan kelengkapan identitas badan usaha pada draf Syarat & Ketentuan / Kebijakan Privasi sebelum rilis komersial.

### Batasan dan status pengujian

- Data utama disimpan per browser/perangkat di IndexedDB dan belum tersinkron antarperangkat. Penghapusan data browser atau kerusakan perangkat dapat menghilangkan data yang belum disalin ke backup.
- Backup saat ini membatasi ukuran file dan isi ZIP yang diekstrak hingga 100 MB. Mode merge menyelesaikan konflik berdasarkan ID; konflik kunci unik seperti SKU dengan ID berbeda ditampilkan di pratinjau dan merge ditolak sampai data dibenahi, bukan otomatis disatukan.
- Pemulihan memerlukan file ZIP utuh dan, untuk file terenkripsi, password yang benar. Password yang hilang tidak dapat dipulihkan.
- Lisensi hanya diwajibkan pada build yang diberi `VITE_LICENSE_API_URL` dan `VITE_LICENSE_PUBLIC_KEY`. Tanpa konfigurasi tersebut (default pengembangan lokal), aplikasi tidak memblokir fitur inventaris.
- Lisensi yang telah diverifikasi dapat dipakai offline hingga 30 hari sesuai waktu pada token. Suspend/reset lisensi baru diketahui perangkat saat verifikasi online berikutnya; perangkat yang tetap offline dapat menggunakan sisa toleransi. Penghapusan storage browser membuat identitas perangkat baru dan dapat memerlukan reset oleh admin.
- Kode lisensi dikirim ke Worker hanya saat aktivasi melalui HTTPS; data inventaris tidak dikirim. Cloudflare menerima hash kode, kunci publik/ID perangkat acak, data pelanggan yang dimasukkan admin, dan waktu/status aktivasi/verifikasi.
- Belum ada deployment Cloudflare produksi. Diperlukan database ID D1, origin Pages yang benar, signing key privat, secret sesi admin, dan bootstrap admin sebelum deploy. Jangan commit file `.dev.vars`, `.env.local`, kunci privat, atau kredensial admin.
- Pemindaian kamera memerlukan browser/perangkat yang kompatibel dan izin kamera. Cetak/PDF menggunakan kemampuan browser, bukan generator PDF bawaan aplikasi.
- Smoke test Worker otomatis menguji CORS, login admin, pembuatan lisensi/versi, batas perangkat, bukti perangkat, verifikasi token, suspend, dan reset; uji manual browser juga mencakup aktivasi serta akses offline. Pengujian lintas browser dan uji produksi masih diperlukan.
- Syarat & Ketentuan dan Kebijakan Privasi masih berupa draf. Identitas badan usaha dan kontak resmi perlu dilengkapi sebelum rilis komersial.

## Menjalankan backend lisensi lokal

1. Terapkan skema database lokal: `npm run license:migrate:local`.
2. Jalankan `node workers/license-api/scripts/generate-signing-keys.mjs`. Masukkan nilai hasilnya ke `workers/license-api/.dev.vars` dengan nama variabel yang sama. Salin public key ke `.env.local`:
   ```dotenv
   VITE_LICENSE_API_URL=http://127.0.0.1:8787/api/v1
   VITE_LICENSE_PUBLIC_KEY=<public-key-base64>
   ```
3. Jalankan `npm run license:dev` dan `npm run dev` di terminal terpisah. Origin default Worker mencakup `http://localhost:5173`; jika memakai origin lain, tambahkan ke `ALLOWED_ORIGINS` di `.dev.vars`.
4. Buat akun admin dengan `npm run license:admin-seed -- <username>`. Simpan password satu-kali yang dicetak; salin SQL yang dihasilkan ke `workers/license-api/.dev-admin-seed.sql`, lalu jalankan:
   ```sh
   npx wrangler d1 execute gendigital-license --local --file workers/license-api/.dev-admin-seed.sql --config workers/license-api/wrangler.toml
   ```
5. Buka `http://localhost:5173/#/admin` untuk membuat lisensi. Untuk smoke test di PowerShell, atur `LICENSE_API_TEST_USERNAME` dan `LICENSE_API_TEST_PASSWORD` ke kredensial admin uji, lalu jalankan `npm run test:license` saat Worker lokal aktif:
   ```powershell
   $env:LICENSE_API_TEST_USERNAME = "admin"
   $env:LICENSE_API_TEST_PASSWORD = "<password-admin>"
   npm run test:license
   ```
   Test hanya menerima API pada localhost dan membuat data uji di database lokal.

Untuk deployment produksi (belum dilakukan):

1. Buat D1 (`npx wrangler d1 create gendigital-license --config workers/license-api/wrangler.toml`), salin ID hasilnya ke `workers/license-api/wrangler.toml`, tetapkan origin Pages resmi pada `ALLOWED_ORIGINS`, lalu terapkan skema dengan `npm run license:migrate:remote`.
2. Buat signing key produksi baru dengan `node workers/license-api/scripts/generate-signing-keys.mjs`. Masukkan setiap nilai yang diminta oleh perintah berikut saat Wrangler memintanya; jangan gunakan private key pada build frontend:
   ```sh
   npx wrangler secret put LICENSE_SIGNING_PRIVATE_KEY --config workers/license-api/wrangler.toml
   npx wrangler secret put LICENSE_SIGNING_PUBLIC_KEY --config workers/license-api/wrangler.toml
   npx wrangler secret put ADMIN_SESSION_SECRET --config workers/license-api/wrangler.toml
   ```
3. Bootstrap admin menggunakan `npm run license:admin-seed -- <username>`. Simpan SQL hasilnya di `workers/license-api/.dev-admin-seed.sql`, lalu jalankan pada D1 remote:
   ```sh
   npx wrangler d1 execute gendigital-license --remote --file workers/license-api/.dev-admin-seed.sql --config workers/license-api/wrangler.toml
   ```
4. Deploy API dengan `npm run license:deploy`. Konfigurasikan `VITE_LICENSE_API_URL` (alamat HTTPS Worker `/api/v1`) dan `VITE_LICENSE_PUBLIC_KEY` (public key Base64 yang sama) pada build Cloudflare Pages.

Belum ada kredensial atau akun Cloudflare yang terhubung untuk menjalankan deployment dari workspace ini.

## Validasi

```sh
npm test
npm run build
npm audit --omit=dev
```
