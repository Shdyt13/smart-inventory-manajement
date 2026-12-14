# PRODUCT REQUIREMENTS DOCUMENT (PRD)
# GENDIGITAL.ID — SMART INVENTORY MANAGEMENT

**Product Name:** Smart Inventory Management  
**Product Owner:** Gendigital.id  
**Product Category:** Business Management Software  
**Product Version:** 1.0.0 (MVP)  
**Document Version:** 1.0  
**Status:** Product Planning / Development Specification  
**Platform:** Progressive Web Application (PWA)  
**Primary Language:** Bahasa Indonesia  
**Target Market:** UMKM, toko retail, distributor, dan bisnis perdagangan.

---

# 1. PRODUCT OVERVIEW

## 1.1 Latar Belakang

Pengelolaan persediaan barang merupakan salah satu aspek penting dalam menjalankan bisnis. Banyak pelaku usaha, terutama UMKM, masih melakukan pencatatan stok secara manual menggunakan buku atau spreadsheet sederhana.

Metode tersebut memiliki beberapa keterbatasan, seperti:
- Kesulitan memantau jumlah persediaan.
- Risiko kesalahan pencatatan stok.
- Tidak adanya riwayat pergerakan barang yang terstruktur.
- Kesulitan mengetahui barang yang hampir habis.
- Tidak tersedianya laporan persediaan secara otomatis.
- Risiko kehilangan data akibat kerusakan perangkat.

Gendigital.id mengembangkan **Smart Inventory Management**, sebuah aplikasi pengelolaan persediaan barang yang dirancang untuk membantu pelaku usaha mengelola stok secara praktis, efisien, dan terstruktur.

Aplikasi menggunakan pendekatan Local-First Architecture sehingga data utama disimpan secara lokal di perangkat pengguna. Aplikasi tetap dapat digunakan tanpa koneksi internet.

Untuk menjaga keamanan data, pengguna diberikan fasilitas backup dan restore secara mandiri menggunakan file CSV dalam arsip ZIP.

## 1.2 Product Vision

Menjadi aplikasi manajemen inventaris yang praktis, ringan, mudah digunakan, dan terjangkau bagi pelaku usaha, dengan memberikan kendali penuh kepada pengguna atas data bisnis mereka.

## 1.3 Product Mission

1. Mempermudah pengelolaan persediaan barang.
2. Mengurangi kesalahan pencatatan stok.
3. Menyediakan informasi persediaan secara real-time di perangkat pengguna.
4. Mempermudah proses pemantauan barang masuk dan keluar.
5. Menyediakan laporan inventaris yang informatif.
6. Memberikan keamanan dan kemandirian pengelolaan data melalui backup mandiri.
7. Menghadirkan aplikasi yang dapat digunakan tanpa ketergantungan pada server database pengembang.

## 1.4 Value Proposition

**Smart Inventory Management membantu bisnis mengelola persediaan secara lebih terstruktur tanpa harus bergantung pada koneksi internet maupun layanan database cloud.**

Keunggulan utama:
- Instalasi praktis melalui browser.
- Mendukung penggunaan offline.
- Penyimpanan data lokal.
- Backup dan restore mandiri.
- Lisensi penggunaan.
- Antarmuka modern dan mudah dipahami.
- Tidak memerlukan instalasi server database.

---

# 2. PRODUCT OBJECTIVES

## 2.1 Tujuan Produk

| ID | Tujuan |
|---|---|
| OBJ-01 | Menyediakan sistem pengelolaan inventaris yang mudah digunakan. |
| OBJ-02 | Mempermudah pencatatan stok masuk dan keluar. |
| OBJ-03 | Menyediakan pemantauan persediaan secara real-time. |
| OBJ-04 | Menyediakan laporan inventaris. |
| OBJ-05 | Memastikan aplikasi dapat digunakan secara offline. |
| OBJ-06 | Menyediakan sistem backup dan restore mandiri. |
| OBJ-07 | Mengimplementasikan sistem lisensi untuk distribusi produk komersial. |
| OBJ-08 | Mengurangi ketergantungan terhadap infrastruktur server berbayar. |

## 2.2 Indikator Keberhasilan Produk

| Indikator | Target MVP |
|---|---|
| Instalasi aplikasi | Dapat dilakukan melalui browser yang mendukung PWA. |
| Operasional offline | Fungsi utama berjalan tanpa internet setelah aplikasi dimuat dan di-cache. |
| Pencatatan barang | CRUD berjalan dengan baik. |
| Pergerakan stok | Stok diperbarui berdasarkan transaksi. |
| Backup | Seluruh data operasional dapat diekspor. |
| Restore | Data dapat dipulihkan dari backup yang valid. |
| Validasi lisensi | Lisensi dapat diverifikasi melalui backend. |
| Konsistensi data | Tidak terjadi perubahan stok tanpa transaksi yang tercatat. |

---

# 3. TARGET USERS

## 3.1 Target Pengguna

### A. UMKM

Pengguna yang membutuhkan pencatatan barang dan pemantauan stok sederhana.

### B. Toko Retail

Pengguna yang mengelola banyak barang dengan transaksi masuk dan keluar.

### C. Distributor

Pengguna yang membutuhkan pengelolaan stok barang dalam jumlah lebih besar.

### D. Bisnis Perdagangan

Pengguna yang membutuhkan pengawasan persediaan dan laporan inventaris.

## 3.2 User Personas

**Persona 1 — Pemilik UMKM**

Kebutuhan:
- Mengetahui jumlah stok.
- Mencatat barang masuk.
- Mencatat barang keluar.
- Mengetahui barang yang hampir habis.

**Persona 2 — Admin Gudang**

Kebutuhan:
- Mengelola barang.
- Memantau pergerakan stok.
- Melakukan stock opname.
- Melihat riwayat transaksi.

**Persona 3 — Pemilik Toko**

Kebutuhan:
- Melihat kondisi persediaan.
- Memantau barang terlaris atau paling banyak keluar.
- Melihat nilai persediaan.
- Mengunduh laporan.

---

# 4. PRODUCT SCOPE

## 4.1 MVP Features

Fitur yang wajib tersedia pada versi pertama:

1. Dashboard.
2. Manajemen produk.
3. Manajemen kategori.
4. Manajemen supplier.
5. Manajemen satuan barang.
6. Stok masuk.
7. Stok keluar.
8. Riwayat pergerakan stok.
9. Stock opname.
10. Notifikasi stok minimum.
11. Barcode dan QR Code.
12. Laporan inventaris.
13. Export data.
14. Backup dan restore.
15. PWA installation.
16. Offline operation.
17. License activation.
18. Application settings.

## 4.2 Out of Scope MVP

Fitur berikut tidak termasuk dalam pengembangan versi pertama:

- Sinkronisasi database antarperangkat secara real-time.
- Multi-warehouse.
- Multi-company dalam satu akun.
- Integrasi langsung dengan marketplace.
- Integrasi payment gateway.
- Sistem akuntansi lengkap.
- Sistem POS atau kasir.
- Cloud database untuk data operasional.
- Manajemen karyawan dan payroll.

Fitur tersebut dapat dipertimbangkan pada pengembangan versi berikutnya.

---

# 5. SYSTEM ARCHITECTURE

## 5.1 Architecture Overview

Aplikasi menggunakan arsitektur Hybrid Offline-First.

Komponen utama:

| Komponen | Teknologi | Fungsi |
|---|---|---|
| Frontend | HTML, CSS, JavaScript | Antarmuka pengguna |
| Build Tool | Vite | Bundling aplikasi |
| UI Framework | Tailwind CSS | Styling antarmuka |
| PWA | Service Worker | Offline dan instalasi |
| Database | IndexedDB | Penyimpanan data utama |
| Database Wrapper | Dexie.js | Pengelolaan IndexedDB |
| CSV Processing | Papa Parse | Import dan export CSV |
| ZIP Processing | JSZip | Pengelolaan arsip backup |
| Hosting | Cloudflare Pages | Deployment frontend |
| API | Cloudflare Workers | Validasi lisensi |
| License Database | Cloudflare D1 | Data lisensi |
| Version Control | GitHub | Source code management |

## 5.2 Architecture Diagram

```text
                 GENDIGITAL.ID
                        |
                        v
              CLOUDFLARE PAGES
                        |
                        v
               SMART INVENTORY PWA
                        |
             +----------+----------+
             |                     |
             v                     v
        SERVICE WORKER          FRONTEND
             |                     |
             v                     v
        CACHE STORAGE           INDEXEDDB
                                   |
                     +-------------+-------------+
                     |             |             |
                     v             v             v
                  PRODUCTS      SUPPLIERS    TRANSACTIONS
                     |             |             |
                     +-------------+-------------+
                                   |
                                   v
                            LOCAL DATABASE
                                   |
                     +-------------+-------------+
                     |                           |
                     v                           v
                BACKUP MODULE               LICENSE MODULE
                     |                           |
                     v                           v
                LOCAL DEVICE              CLOUDFLARE WORKER
                                                 |
                                                 v
                                           CLOUDFLARE D1
```

## 5.3 Prinsip Arsitektur

1. IndexedDB menjadi database utama aplikasi.
2. Seluruh aktivitas inventaris dilakukan secara lokal.
3. Internet tidak diperlukan untuk transaksi operasional.
4. Backend hanya digunakan untuk layanan lisensi.
5. Backup dilakukan melalui proses ekspor lokal.
6. Restore dilakukan melalui proses impor lokal.
7. Data bisnis pengguna tidak dikirim secara otomatis ke server pengembang.

---

# 6. FUNCTIONAL REQUIREMENTS

# 6.1 Authentication & License Management

## FR-LIC-001 — License Activation

Sistem harus menyediakan halaman aktivasi lisensi.

Input:
- License Key.

Proses:
1. Pengguna memasukkan kode lisensi.
2. Sistem melakukan validasi format.
3. Sistem mengirim permintaan validasi ke Cloudflare Worker.
4. Worker memeriksa lisensi pada database D1.
5. Sistem menerima status lisensi.
6. Jika valid, aplikasi menyimpan token aktivasi yang aman di perangkat.

Output:
- License Active.
- License Invalid.
- License Expired.
- License Suspended.
- Device Limit Reached.

## FR-LIC-002 — Device Binding

Sistem harus mendukung pembatasan perangkat berdasarkan lisensi.

Ketentuan MVP:
- Satu lisensi untuk satu perangkat utama.
- Perangkat dapat di-reset melalui prosedur pemindahan lisensi.
- Administrator dapat menonaktifkan perangkat.
- Setiap aktivasi dicatat.

Identitas perangkat tidak boleh bergantung pada satu identifier browser yang mudah berubah. Gunakan mekanisme device registration yang dirancang secara aman.

## FR-LIC-003 — Offline License Verification

Aplikasi harus tetap dapat digunakan ketika internet terputus.

Ketentuan:
- Token aktivasi yang valid disimpan secara lokal.
- Validasi ulang dilakukan ketika koneksi tersedia.
- Sistem memiliki masa toleransi offline yang ditentukan oleh kebijakan lisensi.
- Setelah masa toleransi berakhir, pengguna diminta melakukan verifikasi kembali.

Rekomendasi awal: masa toleransi 30 hari.

## FR-LIC-004 — License Administration

Sistem administrasi lisensi harus mendukung:

- Generate license key.
- Melihat daftar lisensi.
- Melihat status lisensi.
- Mengaktifkan lisensi.
- Menonaktifkan lisensi.
- Mengatur masa berlaku.
- Mengatur batas perangkat.
- Reset aktivasi perangkat.
- Melihat riwayat aktivasi.

---

# 6.2 Dashboard

## FR-DASH-001 — Dashboard Overview

Dashboard menampilkan ringkasan kondisi inventaris.

Komponen:

1. Total Produk.
2. Total Kategori.
3. Total Supplier.
4. Total Stok.
5. Nilai Persediaan.
6. Produk Stok Menipis.
7. Produk Stok Habis.
8. Aktivitas Terbaru.

## FR-DASH-002 — Inventory Summary

Menampilkan ringkasan pergerakan stok:

- Barang masuk.
- Barang keluar.
- Penyesuaian stok.
- Aktivitas terbaru.

## FR-DASH-003 — Quick Actions

Dashboard menyediakan akses cepat:

- Tambah Produk.
- Stok Masuk.
- Stok Keluar.
- Tambah Supplier.
- Stock Opname.
- Backup Data.

---

# 6.3 Product Management

## FR-PROD-001 — Product List

Menampilkan seluruh produk yang terdaftar.

Informasi:
- Kode produk.
- SKU.
- Barcode.
- Nama produk.
- Kategori.
- Satuan.
- Harga beli.
- Harga jual (opsional).
- Stok tersedia.
- Stok minimum.
- Status persediaan.

## FR-PROD-002 — Add Product

Pengguna dapat menambahkan produk baru.

Field:

| Field | Tipe | Required |
|---|---|---|
| Product ID | UUID | Yes |
| SKU | String | Yes |
| Product Name | String | Yes |
| Barcode | String | No |
| Category | Relation | Yes |
| Unit | Relation | Yes |
| Purchase Price | Decimal | Yes |
| Selling Price | Decimal | No |
| Minimum Stock | Integer | Yes |
| Initial Stock | Decimal | Yes |
| Description | Text | No |
| Created At | DateTime | Yes |

## FR-PROD-003 — Edit Product

Pengguna dapat mengubah informasi produk.

Perubahan informasi produk tidak boleh mengubah histori transaksi yang sudah terjadi.

## FR-PROD-004 — Delete Product

Pengguna dapat menghapus produk.

Ketentuan:
- Produk yang belum memiliki transaksi dapat dihapus.
- Produk yang sudah memiliki histori transaksi sebaiknya menggunakan soft delete atau status archived.
- Histori transaksi harus tetap dapat dibaca.

## FR-PROD-005 — Product Search

Pencarian mendukung:
- Nama produk.
- SKU.
- Barcode.
- Kategori.

## FR-PROD-006 — Product Filter

Filter berdasarkan:
- Kategori.
- Status stok.
- Supplier.
- Rentang harga.

---

# 6.4 Category Management

## FR-CAT-001 — Category CRUD

Pengguna dapat:
- Menambahkan kategori.
- Mengubah kategori.
- Menghapus kategori.
- Melihat seluruh kategori.

Field:
- Category ID.
- Category Name.
- Description.
- Created At.
- Updated At.

Ketentuan:
Kategori yang masih digunakan produk tidak dapat dihapus tanpa memindahkan atau mengarsipkan produk terkait.

---

# 6.5 Supplier Management

## FR-SUP-001 — Supplier CRUD

Pengguna dapat mengelola data pemasok.

Field:

| Field | Tipe |
|---|---|
| Supplier ID | UUID |
| Supplier Name | String |
| Contact Person | String |
| Phone | String |
| Email | String |
| Address | Text |
| Notes | Text |
| Created At | DateTime |

## FR-SUP-002 — Supplier History

Menampilkan riwayat barang masuk berdasarkan supplier.

---

# 6.6 Unit Management

## FR-UNIT-001 — Unit CRUD

Pengguna dapat mengelola satuan barang.

Contoh:
- Pcs.
- Unit.
- Box.
- Dus.
- Kg.
- Gram.
- Liter.
- Meter.

## FR-UNIT-002 — Unit Conversion

Sistem mendukung konversi satuan.

Contoh:

1 Dus = 12 Pcs.

Jika pengguna memasukkan 2 dus, sistem menghitung:

2 × 12 = 24 Pcs.

Konversi harus menggunakan aturan yang konsisten agar tidak terjadi kesalahan perhitungan stok.

---

# 6.7 Inventory Management

## FR-INV-001 — Stock In

Pengguna dapat mencatat barang masuk.

Input:
- Product.
- Quantity.
- Unit.
- Supplier (optional).
- Purchase Price.
- Transaction Date.
- Reference Number.
- Notes.

Proses:
1. Pengguna memilih produk.
2. Memasukkan jumlah barang.
3. Mengisi informasi transaksi.
4. Sistem memvalidasi input.
5. Sistem menyimpan transaksi.
6. Sistem memperbarui stok.

## FR-INV-002 — Stock Out

Pengguna dapat mencatat barang keluar.

Input:
- Product.
- Quantity.
- Transaction Date.
- Destination / Purpose.
- Reference Number.
- Notes.

Ketentuan:
- Jumlah barang keluar tidak boleh melebihi stok tersedia.
- Sistem harus melakukan validasi stok sebelum transaksi disimpan.
- Setiap transaksi harus memiliki identitas unik.

## FR-INV-003 — Stock Movement History

Sistem mencatat seluruh pergerakan stok.

Jenis:
- IN.
- OUT.
- ADJUSTMENT.
- RETURN.

Informasi:
- Transaction ID.
- Product ID.
- Transaction Type.
- Quantity.
- Stock Before.
- Stock After.
- Date.
- Notes.

## FR-INV-004 — Stock Calculation

Rumus dasar:

Stok Akhir = Stok Awal + Total Barang Masuk - Total Barang Keluar ± Penyesuaian.

Perhitungan stok harus mempertimbangkan satuan dasar dan konversinya.

## FR-INV-005 — Stock Alert

Sistem memberikan indikator ketika:
- Stok mencapai batas minimum.
- Stok berada di bawah batas minimum.
- Stok habis.

---

# 6.8 Stock Opname

## FR-OPN-001 — Physical Stock Recording

Pengguna dapat memasukkan jumlah stok fisik hasil pemeriksaan.

## FR-OPN-002 — Stock Difference Calculation

Rumus:

Selisih Stok = Stok Fisik - Stok Sistem.

## FR-OPN-003 — Stock Adjustment

Sistem menyediakan penyesuaian stok berdasarkan hasil stock opname.

Ketentuan:
- Pengguna harus melakukan konfirmasi.
- Selisih harus tercatat.
- Sistem membuat histori adjustment.
- Data sebelumnya tidak boleh dihapus dari histori.

---

# 6.9 Barcode & QR Code

## FR-BAR-001 — Barcode Generation

Sistem dapat menghasilkan barcode berdasarkan SKU atau kode produk.

## FR-BAR-002 — QR Code Generation

Sistem dapat menghasilkan QR Code untuk identifikasi produk.

## FR-BAR-003 — Barcode Scanning

Sistem menyediakan pemindaian barcode melalui kamera perangkat apabila browser mendukungnya.

Jika tidak didukung, pengguna dapat memasukkan kode secara manual.

---

# 6.10 Reporting

## FR-REP-001 — Inventory Report

Menampilkan seluruh data persediaan.

## FR-REP-002 — Stock Movement Report

Menampilkan:
- Barang masuk.
- Barang keluar.
- Penyesuaian stok.
- Pergerakan berdasarkan periode.

## FR-REP-003 — Low Stock Report

Menampilkan produk yang berada di bawah stok minimum.

## FR-REP-004 — Inventory Valuation

Menampilkan estimasi nilai persediaan berdasarkan metode valuasi yang ditetapkan.

Rekomendasi MVP: Moving Average atau metode rata-rata tertimbang bergerak.

## FR-REP-005 — Report Export

Pengguna dapat mengekspor laporan ke:
- CSV.
- PDF.
- Print View.

---

# 7. BACKUP & RESTORE SYSTEM

Bagian ini merupakan salah satu fitur utama yang membedakan Smart Inventory Management Gendigital.id.

## 7.1 Backup Philosophy

Sistem menerapkan prinsip:

**Your Data, Your Control.**

Pengguna memiliki kendali penuh terhadap data bisnisnya.

Ketentuan:
1. Data utama berada di perangkat pengguna.
2. Backup dibuat secara lokal.
3. File backup dapat disimpan di lokasi pilihan pengguna.
4. Pengembang tidak mendapatkan akses otomatis ke data backup.
5. Restore dapat dilakukan tanpa koneksi internet.
6. Backup tidak bergantung pada server pengembang.

## 7.2 Backup Architecture

```text
             INDEXEDDB
                 |
                 v
          BACKUP ENGINE
                 |
                 v
         DATA SERIALIZATION
                 |
                 v
           CSV GENERATOR
                 |
                 v
            JSZIP ENGINE
                 |
                 v
          BACKUP ZIP FILE
                 |
                 v
         USER DEVICE STORAGE
                 |
       +---------+----------+
       |         |          |
       v         v          v
     Laptop   Flashdisk   Cloud Drive
```

## 7.3 Backup File Structure

Format utama: ZIP.

Nama file:

gendigital_smart_inventory_backup_YYYYMMDD_HHMMSS.zip

Struktur:

```text
gendigital_smart_inventory_backup.zip
│
├── manifest.json
├── metadata.csv
├── products.csv
├── categories.csv
├── suppliers.csv
├── units.csv
├── stock_movements.csv
├── stock_opnames.csv
├── settings.csv
└── README.txt
```

Catatan:
- manifest.json menyimpan informasi versi format, daftar file, jumlah record, dan checksum.
- Metadata menyimpan informasi aplikasi dan waktu backup.
- Seluruh relasi antar-data menggunakan ID yang konsisten.
- Backup harus mencakup seluruh data operasional yang diperlukan untuk memulihkan aplikasi.

## 7.4 FR-BACK-001 — Manual Backup

Pengguna dapat melakukan backup kapan saja.

Alur:
1. Membuka menu Backup & Restore.
2. Memilih Export Backup.
3. Sistem membaca seluruh tabel IndexedDB.
4. Sistem membuat file CSV.
5. Sistem membungkus file menjadi ZIP.
6. Browser mengunduh file.
7. Pengguna menyimpan file di perangkat.

## 7.5 FR-BACK-002 — Backup Reminder

Sistem memberikan pengingat backup.

Pilihan interval:
- Setiap hari.
- Setiap 3 hari.
- Setiap minggu.
- Setiap bulan.
- Tidak ada pengingat.

Pengingat diperiksa ketika aplikasi dibuka, bukan melalui proses background yang tidak dijamin berjalan ketika aplikasi ditutup.

## 7.6 FR-BACK-003 — Backup Validation

Sebelum file dinyatakan valid, sistem memeriksa:
- Format ZIP.
- Keberadaan manifest.
- Versi backup.
- Kelengkapan file.
- Struktur kolom CSV.
- Jumlah data.
- Checksum setiap file.
- Konsistensi ID dan relasi.
- Validitas tipe data.

File yang rusak atau tidak lengkap harus ditolak.

## 7.7 FR-BACK-004 — Backup Preview

Sebelum restore, sistem menampilkan:

| Informasi | Contoh |
|---|---|
| Backup Version | 1.0 |
| Backup Date | 13 Desember 2026 |
| Products | 150 |
| Categories | 12 |
| Suppliers | 8 |
| Stock Movements | 1.250 |
| Stock Opnames | 25 |

Angka di atas merupakan contoh tampilan.

## 7.8 FR-BACK-005 — Restore Modes

Sediakan tiga pilihan:

**A. Replace All**

Menghapus data operasional lama dan menggantinya dengan data backup.

Sistem wajib meminta konfirmasi.

**B. Merge Data**

Menggabungkan data backup dengan data lokal.

Ketentuan:
- ID yang sama diperiksa.
- Data yang sudah ada tidak boleh diduplikasi.
- Konflik data harus ditampilkan.
- Pengguna dapat menentukan kebijakan penyelesaian konflik.

**C. Cancel**

Membatalkan proses restore.

## 7.9 FR-BACK-006 — Restore Process

Alur:

1. Pengguna memilih file ZIP.
2. Sistem membaca file.
3. Sistem memvalidasi struktur.
4. Sistem menampilkan preview.
5. Pengguna memilih metode restore.
6. Sistem membuat snapshot sementara database saat ini.
7. Sistem memproses data.
8. Sistem memvalidasi relasi.
9. Sistem melakukan restore.
10. Sistem menampilkan hasil.

Restore harus bersifat atomic sejauh didukung oleh transaksi IndexedDB. Jika terjadi kegagalan, database harus kembali ke keadaan sebelumnya.

## 7.10 FR-BACK-007 — Backup Encryption

Sediakan opsi password protection.

Ketentuan:
- Password dimasukkan oleh pengguna.
- Enkripsi dilakukan di browser.
- Gunakan Web Crypto API.
- Gunakan AES-GCM.
- Gunakan derivasi kunci berbasis password yang aman seperti PBKDF2 dengan parameter yang memadai.
- Password tidak dikirim ke server.
- Password tidak disimpan oleh pengembang.
- Sistem menyediakan pesan bahwa backup terenkripsi tidak dapat dipulihkan tanpa password.

## 7.11 FR-BACK-008 — Backup History

Aplikasi mencatat:
- Waktu backup terakhir.
- Waktu restore terakhir.
- Jumlah record.
- Status backup.
- Nama file.

Riwayat bersifat lokal dan tidak menggantikan keberadaan file backup yang disimpan pengguna.

## 7.12 Backup Acceptance Criteria

- Pengguna dapat mengunduh backup.
- Backup dapat dibuat tanpa internet.
- Backup dapat dibuka menggunakan aplikasi pengarsip ZIP.
- Setiap CSV memiliki header yang konsisten.
- Backup dapat dipindahkan ke perangkat lain.
- Restore dapat dilakukan tanpa server pengembang.
- Data yang direstore sesuai dengan data backup.
- File tidak valid ditolak.
- Backup terenkripsi memerlukan password yang benar.
- Kegagalan restore tidak merusak database lama.

---

# 8. PWA & OFFLINE SYSTEM

## 8.1 FR-PWA-001 — Installable Application

Aplikasi harus dapat diinstal sebagai PWA.

Komponen:
- Web App Manifest.
- Service Worker.
- Application Icons.
- Start URL.
- Display Standalone.
- Theme Color.

## 8.2 FR-PWA-002 — Offline Access

Aplikasi harus dapat digunakan tanpa internet setelah proses instalasi dan caching awal selesai.

Fungsi offline:
- Membuka dashboard.
- Mengelola produk.
- Mengelola kategori.
- Mengelola supplier.
- Mencatat barang masuk.
- Mencatat barang keluar.
- Stock opname.
- Melihat laporan.
- Backup dan restore.

## 8.3 FR-PWA-003 — Cache Management

Service Worker harus:
- Menyimpan aset aplikasi.
- Memperbarui versi cache.
- Menghapus cache lama.
- Menghindari caching respons sensitif yang tidak diperlukan.
- Memastikan aplikasi tetap dapat dibuka setelah koneksi terputus.

## 8.4 FR-PWA-004 — App Update

Sistem menyediakan notifikasi ketika versi baru tersedia.

Pengguna dapat:
- Memperbarui sekarang.
- Memperbarui kemudian.

Pembaruan aplikasi tidak boleh menghapus database lokal.

---

# 9. USER INTERFACE & USER EXPERIENCE

## 9.1 Design Direction

Identitas visual mengikuti brand Gendigital.id.

Primary Colors:

| Color | HEX | Usage |
|---|---|---|
| Deep Midnight Navy | #020617 | Dark background |
| Primary Navy | #0B1844 | Primary identity |
| Royal Blue | #1E6BFF | Primary action |
| Bright Cyan | #00A8FF | Accent |
| Sky Cyan | #42B0FF | Highlight |
| White | #FFFFFF | Light background |

Typography:
- Plus Jakarta Sans: Heading.
- Inter: Body text.

## 9.2 Design Principles

- Minimalist.
- Modern.
- Professional.
- Responsive.
- Easy to navigate.
- Consistent components.
- Clear information hierarchy.

## 9.3 Main Navigation

Navigasi utama:

1. Dashboard.
2. Produk.
3. Kategori.
4. Supplier.
5. Persediaan.
6. Stock Opname.
7. Laporan.
8. Backup & Restore.
9. Pengaturan.

## 9.4 Main Pages

| Page | Description |
|---|---|
| License Activation | Aktivasi lisensi |
| Dashboard | Ringkasan inventaris |
| Product Management | Manajemen barang |
| Category Management | Manajemen kategori |
| Supplier Management | Manajemen supplier |
| Inventory | Barang masuk dan keluar |
| Stock Opname | Penyesuaian stok |
| Reports | Laporan inventaris |
| Backup & Restore | Backup dan pemulihan |
| Settings | Konfigurasi aplikasi |

## 9.5 Backup UI Requirements

Halaman Backup & Restore harus memiliki tiga bagian utama.

**A. Backup Data**

- Tombol Backup Now.
- Informasi backup terakhir.
- Jumlah data yang akan dicadangkan.
- Pengaturan pengingat.

**B. Restore Data**

- Upload file backup.
- Preview isi backup.
- Pilihan Replace All.
- Pilihan Merge Data.
- Tombol Restore.
- Konfirmasi pemulihan.

**C. Backup Information**

- Format file.
- Versi backup.
- Panduan penyimpanan.
- Panduan pemulihan.
- Peringatan keamanan.

---

# 10. DATABASE DESIGN

Database utama menggunakan IndexedDB melalui Dexie.js.

## 10.1 Database Name

gendigital_smart_inventory

## 10.2 Tables

### 1. products

| Field | Type |
|---|---|
| id | UUID |
| sku | String |
| barcode | String |
| name | String |
| category_id | UUID |
| unit_id | UUID |
| purchase_price | Decimal |
| selling_price | Decimal |
| minimum_stock | Decimal |
| current_stock | Decimal |
| description | String |
| status | String |
| created_at | DateTime |
| updated_at | DateTime |
| deleted_at | DateTime Nullable |

### 2. categories

| Field | Type |
|---|---|
| id | UUID |
| name | String |
| description | String |
| created_at | DateTime |
| updated_at | DateTime |

### 3. suppliers

| Field | Type |
|---|---|
| id | UUID |
| name | String |
| contact_person | String |
| phone | String |
| email | String |
| address | String |
| notes | String |
| created_at | DateTime |
| updated_at | DateTime |

### 4. units

| Field | Type |
|---|---|
| id | UUID |
| name | String |
| symbol | String |
| conversion_factor | Decimal |
| base_unit_id | UUID Nullable |
| created_at | DateTime |

### 5. stock_movements

| Field | Type |
|---|---|
| id | UUID |
| product_id | UUID |
| transaction_type | String |
| quantity | Decimal |
| unit_id | UUID |
| base_quantity | Decimal |
| stock_before | Decimal |
| stock_after | Decimal |
| purchase_price | Decimal Nullable |
| supplier_id | UUID Nullable |
| reference_number | String |
| notes | String |
| transaction_date | DateTime |
| created_at | DateTime |

### 6. stock_opnames

| Field | Type |
|---|---|
| id | UUID |
| opname_number | String |
| opname_date | DateTime |
| status | String |
| notes | String |
| created_at | DateTime |

### 7. stock_opname_items

| Field | Type |
|---|---|
| id | UUID |
| opname_id | UUID |
| product_id | UUID |
| system_stock | Decimal |
| physical_stock | Decimal |
| difference | Decimal |
| notes | String |

### 8. settings

| Field | Type |
|---|---|
| id | String |
| key | String |
| value | JSON |
| updated_at | DateTime |

### 9. backup_logs

| Field | Type |
|---|---|
| id | UUID |
| backup_date | DateTime |
| backup_type | String |
| filename | String |
| total_records | Integer |
| status | String |

### 10. license_cache

| Field | Type |
|---|---|
| id | String |
| license_id | String |
| activation_token | String |
| device_id | String |
| last_verified_at | DateTime |
| expires_at | DateTime Nullable |

Catatan:
- Token lisensi harus disimpan dengan perlindungan yang sesuai.
- Data lisensi tidak boleh dimasukkan ke backup bisnis.
- Data transaksi historis harus tetap dipertahankan.
- Struktur database dapat berkembang melalui migration.

---

# 11. NON-FUNCTIONAL REQUIREMENTS

## 11.1 Performance

- Aplikasi harus memiliki waktu pemuatan awal yang efisien.
- Operasi CRUD harus responsif.
- Pencarian produk harus berjalan tanpa reload halaman.
- Penggunaan IndexedDB harus dioptimalkan.
- Pagination atau virtual scrolling digunakan jika jumlah data besar.

Target awal pengujian:
- Interaksi CRUD sederhana: respons kurang dari 500 ms pada perangkat pengujian yang ditentukan.
- Pencarian lokal: respons kurang dari 300 ms pada dataset pengujian standar.
- Tidak ada pemuatan ulang halaman untuk transaksi normal.

Target tersebut harus divalidasi melalui benchmark.

## 11.2 Security

- Semua komunikasi backend menggunakan HTTPS.
- Input pengguna harus divalidasi.
- Pencegahan XSS.
- Pencegahan CSV Formula Injection saat ekspor.
- Validasi file saat impor.
- Pembatasan akses lisensi.
- Token aktivasi tidak disimpan sebagai plaintext yang tidak terlindungi.
- Backup terenkripsi tersedia.
- Data backup tidak dikirim ke server tanpa persetujuan pengguna.

## 11.3 Reliability

- Transaksi stok harus konsisten.
- Kegagalan transaksi tidak boleh menyebabkan stok berubah sebagian.
- Restore harus dapat dibatalkan jika gagal.
- Migrasi database harus aman.
- Penghapusan aplikasi tidak boleh menjadi satu-satunya mekanisme pengelolaan data.

## 11.4 Compatibility

Target:
- Google Chrome.
- Microsoft Edge.
- Firefox dengan fallback PWA sesuai dukungan.
- Safari.
- Android.
- Windows.
- macOS.

Dukungan fitur PWA harus mengikuti kemampuan masing-masing browser.

## 11.5 Data Integrity

- ID menggunakan UUID.
- Relasi data harus tervalidasi.
- Transaksi memiliki timestamp.
- Data historis tidak boleh berubah ketika informasi produk diedit.
- Restore harus memeriksa foreign key.
- Perhitungan stok harus dapat direkonsiliasi dengan histori pergerakan stok.

---

# 12. ERROR HANDLING

Sistem harus menyediakan penanganan kondisi berikut:

| Error | System Response |
|---|---|
| Database unavailable | Tampilkan notifikasi kegagalan database |
| Storage quota exceeded | Berikan peringatan penyimpanan |
| Invalid license | Tolak aktivasi |
| Expired license | Tampilkan instruksi perpanjangan |
| Invalid CSV | Tampilkan kesalahan struktur |
| Corrupted ZIP | Batalkan restore |
| Missing backup file | Minta file backup lengkap |
| Wrong encryption password | Tolak proses dekripsi |
| Restore failed | Rollback database |
| Insufficient stock | Tolak transaksi barang keluar |
| Duplicate SKU | Tampilkan peringatan |

Pesan error harus mudah dipahami pengguna nonteknis.

---

# 13. ADMINISTRATOR SYSTEM

Gendigital.id memerlukan dashboard administrator terpisah untuk mengelola lisensi.

## 13.1 Admin Features

- Admin Login.
- Dashboard.
- License Management.
- Generate License.
- Edit License.
- Suspend License.
- Activate License.
- Reset Device.
- License Expiration.
- Customer Information.
- Activation History.
- Product Version Management.

## 13.2 Admin Database

Menggunakan Cloudflare D1.

Tabel utama:

**licenses**
- id
- license_key_hash
- product_code
- customer_name
- status
- max_devices
- activated_at
- expires_at
- created_at

**license_activations**
- id
- license_id
- device_id
- activated_at
- last_verified_at
- status

**admin_users**
- id
- username
- password_hash
- role
- created_at

Dashboard admin hanya mengelola informasi lisensi dan aktivasi. Administrator tidak memiliki akses terhadap database inventaris lokal pelanggan.

---

# 14. DEPLOYMENT & INFRASTRUCTURE

## 14.1 Hosting

Cloudflare Pages digunakan untuk deployment aplikasi statis.

## 14.2 Backend

Cloudflare Workers digunakan untuk:
- Validasi lisensi.
- Aktivasi perangkat.
- Verifikasi token.
- Pengelolaan lisensi.

## 14.3 Database

- IndexedDB: data inventaris.
- Cloudflare D1: informasi lisensi.

## 14.4 Repository Structure

Rekomendasi struktur proyek:

```text
smart-inventory-management/
│
├── public/
│   ├── icons/
│   ├── manifest.json
│   └── assets/
│
├── src/
│   ├── assets/
│   ├── components/
│   ├── pages/
│   │   ├── dashboard/
│   │   ├── products/
│   │   ├── categories/
│   │   ├── suppliers/
│   │   ├── inventory/
│   │   ├── stock-opname/
│   │   ├── reports/
│   │   ├── backup/
│   │   └── settings/
│   │
│   ├── database/
│   │   ├── db.js
│   │   ├── schema.js
│   │   └── migrations/
│   │
│   ├── services/
│   │   ├── product.service.js
│   │   ├── inventory.service.js
│   │   ├── supplier.service.js
│   │   ├── report.service.js
│   │   ├── backup.service.js
│   │   └── license.service.js
│   │
│   ├── utils/
│   ├── styles/
│   ├── app.js
│   └── main.js
│
├── workers/
│   └── license-api/
│       ├── src/
│       └── wrangler.toml
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
├── index.html
├── package.json
└── vite.config.js
```

Struktur dapat disesuaikan ketika implementasi dimulai.

---

# 15. TESTING & QUALITY ASSURANCE

## 15.1 Functional Testing

Pengujian:
- CRUD produk.
- CRUD kategori.
- CRUD supplier.
- Barang masuk.
- Barang keluar.
- Perhitungan stok.
- Stock opname.
- Laporan.
- Export.
- Import.
- Backup.
- Restore.
- Aktivasi lisensi.

## 15.2 Offline Testing

Skenario:
1. Pengguna membuka aplikasi saat online.
2. Aplikasi selesai di-cache.
3. Koneksi internet dimatikan.
4. Pengguna membuka kembali aplikasi.
5. Pengguna melakukan transaksi.
6. Pengguna membuat backup.
7. Pengguna melakukan restore.

Expected Result:

Seluruh fitur operasional lokal tetap berjalan.

## 15.3 Backup Testing

Skenario:
1. Membuat sejumlah produk.
2. Menambahkan kategori dan supplier.
3. Mencatat stok masuk.
4. Mencatat stok keluar.
5. Melakukan stock opname.
6. Mengekspor backup.
7. Menghapus database pengujian.
8. Mengimpor backup.
9. Memeriksa konsistensi seluruh data.

Expected Result:

Data hasil restore harus sama dengan kondisi database sebelum backup.

## 15.4 Security Testing

- Manipulasi license key.
- Akses API tanpa autentikasi.
- Penggunaan token kedaluwarsa.
- File CSV berbahaya.
- File ZIP rusak.
- Data relasi yang tidak valid.
- Password backup yang salah.
- Percobaan restore yang gagal.

---

# 16. DEVELOPMENT ROADMAP

Pengembangan dibagi menjadi enam fase.

## PHASE 1 — FOUNDATION

Fokus:
- Inisialisasi proyek.
- Setup Vite.
- Setup Tailwind CSS.
- Setup Dexie.js.
- Setup IndexedDB.
- Design system.
- PWA configuration.

Deliverables:
- Struktur proyek.
- Database lokal.
- Layout utama.
- Navigasi aplikasi.

## PHASE 2 — CORE INVENTORY

Fokus:
- Dashboard.
- Product Management.
- Category Management.
- Supplier Management.
- Unit Management.
- Stock In.
- Stock Out.
- Stock Movement.

Deliverables:
- Sistem inventaris berfungsi.
- Perhitungan stok.
- Riwayat transaksi.

## PHASE 3 — ADVANCED INVENTORY

Fokus:
- Stock Opname.
- Stock Alert.
- Barcode.
- QR Code.
- Inventory Reports.
- CSV Export.

Deliverables:
- Sistem inventaris lengkap.
- Laporan persediaan.

## PHASE 4 — BACKUP & RESTORE

Fokus:
- Backup Engine.
- CSV Generator.
- ZIP Generator.
- Import Engine.
- Data Validation.
- Restore Preview.
- Replace All.
- Merge Data.
- Encryption.
- Backup Reminder.

Deliverables:
- Backup ZIP.
- Restore System.
- Backup Documentation.

## PHASE 5 — LICENSE SYSTEM

Fokus:
- License Activation.
- Cloudflare Workers.
- Cloudflare D1.
- Device Binding.
- Offline Verification.
- Admin Dashboard.

Deliverables:
- Sistem lisensi.
- Sistem administrasi lisensi.

## PHASE 6 — FINALIZATION & DEPLOYMENT

Fokus:
- Functional Testing.
- Offline Testing.
- Security Testing.
- Performance Optimization.
- PWA Testing.
- Bug Fixing.
- Cloudflare Deployment.
- Documentation.

Deliverables:
- Production Release.
- User Guide.
- Admin Guide.
- Technical Documentation.

---

# 17. ACCEPTANCE CRITERIA

Produk dapat dinyatakan siap dirilis apabila:

**Inventory**
- Pengguna dapat menambahkan produk.
- Pengguna dapat mengelola kategori.
- Pengguna dapat mengelola supplier.
- Pengguna dapat mencatat stok masuk.
- Pengguna dapat mencatat stok keluar.
- Perhitungan stok berjalan benar.
- Histori transaksi tersimpan.

**Offline**
- Aplikasi dapat dibuka secara offline setelah cache awal tersedia.
- Database dapat diakses tanpa internet.
- Transaksi tetap dapat dilakukan tanpa internet.

**Backup**
- Seluruh data penting dapat diekspor.
- File backup dapat dipindahkan.
- Backup dapat dipulihkan di perangkat lain.
- Restore tidak membutuhkan koneksi internet.
- File backup dapat divalidasi.
- Pengguna dapat menggunakan password untuk backup.

**License**
- Lisensi dapat diaktivasi.
- Lisensi tidak valid ditolak.
- Lisensi dapat dinonaktifkan.
- Batas perangkat diterapkan.
- Aplikasi dapat bekerja offline sesuai masa toleransi.

**Deployment**
- Aplikasi tersedia melalui domain resmi.
- PWA dapat diinstal pada perangkat yang mendukung.
- Pembaruan aplikasi tidak menghapus data lokal.

---

# 18. PRODUCT DEVELOPMENT PRIORITIES

Prioritas implementasi:

| Priority | Feature | Status |
|---|---|---|
| P0 | Database IndexedDB | Required |
| P0 | Product Management | Required |
| P0 | Category Management | Required |
| P0 | Stock In / Stock Out | Required |
| P0 | Stock Movement | Required |
| P0 | Backup & Restore | Required |
| P0 | Offline PWA | Required |
| P1 | Supplier Management | High |
| P1 | Stock Opname | High |
| P1 | Reporting | High |
| P1 | License System | High |
| P1 | Admin Dashboard | High |
| P2 | Barcode / QR Code | Medium |
| P2 | Advanced Analytics | Medium |
| P2 | Multi-Warehouse | Future |
| P2 | Multi-Device Synchronization | Future |

---

# 19. BUSINESS MODEL

Smart Inventory Management merupakan produk komersial Gendigital.id.

Model penjualan:

### Basic License
- Lisensi penggunaan.
- Fitur inventaris dasar.
- Penggunaan satu perangkat.
- Backup dan restore manual.

### Professional License
- Seluruh fitur inventaris.
- Laporan lanjutan.
- Barcode.
- Backup terenkripsi.
- Fitur tambahan sesuai paket.

### Business / Enterprise
- Implementasi khusus.
- Customisasi.
- Pendampingan.
- Dukungan teknis.
- Pengembangan fitur sesuai kebutuhan.

Catatan: Seluruh paket tetap mendapatkan fitur backup dan restore mandiri. Fitur keamanan data dasar tidak boleh menjadi fitur berbayar yang menghalangi pengguna menyelamatkan datanya.

---

# 20. RISKS & MITIGATION

| Risiko | Mitigasi |
|---|---|
| Data browser terhapus | Backup mandiri dan pengingat berkala |
| Perangkat rusak | Restore dari backup eksternal |
| Browser menghapus IndexedDB | Edukasi backup dan storage monitoring |
| File backup rusak | Checksum dan validasi |
| Restore gagal | Snapshot sementara dan rollback |
| Lisensi dimanipulasi | Validasi backend |
| Source code disalin | License enforcement dan perlindungan API |
| Internet terputus | Offline-first architecture |
| Aplikasi diperbarui | Database migration |
| Penyimpanan penuh | Peringatan storage quota |

---

# 21. PRODUCT PRINCIPLES

Seluruh keputusan pengembangan Smart Inventory Management harus mengikuti prinsip berikut:

**1. User Data Ownership**

Data bisnis adalah milik pengguna.

**2. Offline First**

Fungsi utama tidak bergantung pada internet.

**3. User-Controlled Backup**

Pengguna dapat mengelola backup secara mandiri.

**4. Privacy by Design**

Data bisnis tidak dikirim ke server pengembang secara otomatis.

**5. Simplicity**

Aplikasi harus mudah dipahami oleh pengguna nonteknis.

**6. Scalability**

Struktur aplikasi memungkinkan penambahan fitur tanpa harus membangun ulang keseluruhan sistem.

**7. Reliability**

Setiap transaksi dan pemulihan data harus menjaga konsistensi database.

---

# 22. FUTURE DEVELOPMENT

Setelah MVP berhasil dirilis dan divalidasi pasar, pengembangan dapat diarahkan ke:

### Version 1.1
- Advanced Reporting.
- Barcode Optimization.
- Product Import.
- Improved Backup.
- UI/UX Improvements.

### Version 1.2
- Purchase Order.
- Supplier Payment Tracking.
- Sales Integration.
- Advanced Stock Valuation.

### Version 2.0
- Multi-Warehouse.
- Multi-User.
- Role-Based Access Control.
- Cloud Synchronization.
- Centralized Business Dashboard.

### Version 3.0
- Smart Inventory Ecosystem.
- Integration with Smart POS.
- Financial Management Integration.
- Business Intelligence.
- AI-Based Inventory Insights.

---

# 23. FINAL PRODUCT DEFINITION

**Smart Inventory Management by Gendigital.id** adalah aplikasi pengelolaan inventaris berbasis Progressive Web Application yang dirancang untuk membantu pelaku usaha mengelola persediaan barang secara praktis, efisien, dan terstruktur.

Aplikasi menggunakan pendekatan Local-First Architecture dengan IndexedDB sebagai penyimpanan utama, memungkinkan penggunaan secara offline tanpa memerlukan server database khusus.

Sistem dilengkapi manajemen produk, kategori, supplier, barang masuk, barang keluar, stock opname, laporan inventaris, serta sistem lisensi untuk distribusi produk komersial.

Salah satu fitur utama adalah User-Controlled Backup & Restore, yang memungkinkan pengguna mengekspor seluruh data bisnis ke dalam arsip ZIP berisi file CSV, menyimpannya pada perangkat atau penyimpanan pribadi, dan memulihkannya kembali kapan saja tanpa ketergantungan terhadap server pengembang.

**Product Tagline:**

SMART INVENTORY MANAGEMENT

*Manage Your Stock. Control Your Business.*

**Developed by Gendigital.id**

SOLUSI APLIKASI DIGITAL.

---

**END OF DOCUMENT**
