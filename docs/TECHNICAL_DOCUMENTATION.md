# Dokumentasi Teknis & Deployment — Smart Inventory Management

**Versi:** 1.0.0  
**Arsitektur:** Hybrid Offline-First PWA (Frontend Statis + IndexedDB Lokal + Cloudflare Worker/D1 untuk Lisensi)

---

## 1. Gambaran Arsitektur

| Lapisan | Teknologi | Peran |
|---|---|---|
| Frontend | HTML5, CSS3 (Tailwind CSS v4), Vanilla JS ES Modules, Vite 6 | SPA ringan dengan hash routing (`#/...`) |
| PWA & Offline | `vite-plugin-pwa` (Workbox, `registerType: 'prompt'`) | Precaching aset statis, pembaruan terkontrol, pembersihan cache lama |
| Database Lokal | IndexedDB via Dexie.js (`gendigital_smart_inventory`) | Penyimpanan utama seluruh data inventaris dan cache lisensi |
| Backup & Ekspor | Papa Parse, JSZip, Web Crypto API (AES-256-GCM + PBKDF2-SHA-256) | Ekspor/impor ZIP CSV tervalidasi SHA-256 dengan enkripsi opsional |
| Barcode & QR | JsBarcode (Code 128), qrcode, `BarcodeDetector` (opsional) | Pembuatan label & pemindaian lokal |
| Backend Lisensi | Cloudflare Workers (`workers/license-api`) | Aktivasi, verifikasi ES256, manajemen lisensi & versi produk |
| Database Lisensi | Cloudflare D1 (`gendigital-license`) | Penyimpanan hash lisensi, aktivasi perangkat, admin, audit, versi produk |
| Hosting Frontend | Cloudflare Pages (`dist/` + `public/_headers`) | Distribusi statis dengan header keamanan |

---

## 2. Struktur Direktori

```text
smart-inventory-management/
├── docs/
│   ├── USER_GUIDE.md
│   ├── ADMIN_GUIDE.md
│   └── TECHNICAL_DOCUMENTATION.md
├── public/
│   ├── icons/
│   └── _headers                    # Header keamanan & caching Cloudflare Pages
├── src/
│   ├── db.js                       # Skema Dexie IndexedDB (10 tabel)
│   ├── main.js                     # Entry point + inisialisasi PWA update
│   ├── app.js                      # Shell, routing, license gate, storage monitor, update banner
│   ├── styles.css
│   ├── services/
│   │   ├── inventory-service.js    # CRUD master, transaksi stok atomik, stock opname
│   │   ├── backup-service.js       # Backup ZIP v1.1, validasi, restore atomic, AES-256-GCM
│   │   └── license-service.js      # Registrasi kunci ECDSA P-256, verifikasi ES256, API admin
│   ├── ui/                         # Komponen halaman & handler interaksi
│   └── utils/
│       ├── pwa.js                  # Wrapper virtual:pwa-register
│       ├── storage.js              # Pemantauan kuota penyimpanan & QuotaExceededError
│       └── version.js              # Semver & evaluasi rilis terbaru
├── tests/
│   ├── unit/                       # Uji utilitas, kriptografi Worker, CORS & keamanan API
│   └── integration/                # Uji CSV injection, enkripsi backup, benchmark performa
├── workers/license-api/
│   ├── migrations/                 # Skema D1 (0001_init.sql, 0002_product_versions.sql)
│   ├── scripts/                    # generate-signing-keys, create-admin, smoke-test
│   ├── src/                        # index.js, crypto.js, licenses.js, admin.js
│   └── wrangler.toml
├── package.json
└── vite.config.js
```

---

## 3. Skema Database

### A. IndexedDB Lokal (`gendigital_smart_inventory`)
Didefinisikan di `src/db.js`:
- `products`, `categories`, `suppliers`, `units`
- `stock_movements`, `stock_opnames`, `stock_opname_items`
- `settings`, `backup_logs`
- `license_cache` *(terpisah dari backup bisnis; menyimpan kunci privat perangkat non-extractable dan token aktivasi bertanda tangan)*

### B. Cloudflare D1 (`gendigital-license`)
Didefinisikan di `workers/license-api/migrations/`:
- `licenses` — menyimpan `license_key_hash` (SHA-256), `status`, `max_devices`, `expires_at`
- `license_activations` & `license_activation_events` — binding perangkat & histori aktivasi
- `admin_users`, `admin_login_attempts`, `admin_audit_log` — autentikasi PBKDF2-SHA-256, rate limit, dan audit
- `product_versions` — metadata rilis produk (`draft`, `current`, `retired`)

---

## 4. Kontrak API Lisensi (`/api/v1`)

| Method | Endpoint | Akses | Fungsi |
|---|---|---|---|
| `GET` | `/api/v1/health` | Publik | Cek kesehatan Worker dan koneksi D1 |
| `GET` | `/api/v1/product-versions/latest` | Publik | Mengambil metadata rilis `current` untuk notifikasi pembaruan aplikasi |
| `POST` | `/api/v1/licenses/activate` | Publik | Aktivasi lisensi dengan bukti tanda tangan perangkat (ECDSA P-256) |
| `POST` | `/api/v1/licenses/verify` | Publik | Verifikasi ulang token & perpanjangan toleransi offline (30 hari) |
| `POST` | `/api/v1/admin/login` | Publik (rate-limited) | Login admin, mengembalikan token sesi HS256 (4 jam) |
| `GET/POST` | `/api/v1/admin/licenses` | Admin Bearer | Daftar dan pembuatan lisensi baru |
| `PATCH` | `/api/v1/admin/licenses/:id` | Admin Bearer | Pembaruan status, batas perangkat, dan masa berlaku |
| `POST` | `/api/v1/admin/licenses/:id/reset-devices` | Admin Bearer | Reset seluruh perangkat pada lisensi |
| `POST` | `/api/v1/admin/licenses/:id/devices/:activationId/reset` | Admin Bearer | Reset satu perangkat tertentu |
| `GET` | `/api/v1/admin/licenses/:id/activations` | Admin Bearer | Riwayat aktivasi dan event perangkat |
| `GET/POST/PATCH` | `/api/v1/admin/product-versions(/:id)` | Admin Bearer | Pengelolaan daftar versi dan catatan rilis produk |

---

## 5. Format Backup ZIP v1.1 & Keamanan

- **Struktur arsip**: `manifest.json`, `metadata.csv`, `README.txt`, serta CSV untuk 9 tabel operasional (`products`, `categories`, `suppliers`, `units`, `stock_movements`, `stock_opnames`, `stock_opname_items`, `settings`, `backup_logs`). `license_cache` tidak pernah disertakan.
- **Integritas**: Setiap file CSV memiliki checksum SHA-256 di `manifest.json`. Seluruh header, tipe data, keunikan ID, dan foreign key divalidasi sebelum restore.
- **CSV Formula Injection**: Sel teks yang diawali `=`, `+`, `-`, `@` (termasuk dengan karakter whitespace awal) diberi prefix apostrof saat ekspor dan dilacak di `manifest.json` agar dapat dipulihkan persis seperti semula saat restore.
- **Enkripsi (`.zip.enc`)**: Header magic `GDINVENC` (8 byte) + salt acak (16 byte) + IV acak (12 byte) + ciphertext AES-256-GCM dengan kunci turunan PBKDF2-SHA-256 (310.000 iterasi).
- **Restore Atomik**: Dijalankan dalam satu transaksi read-write Dexie/IndexedDB sehingga kegagalan membatalkan seluruh perubahan.

---

## 6. Pengujian & Validasi

Jalankan rangkaian pengujian otomatis:

```sh
# Unit & integration test (Node.js built-in test runner)
npm test

# Production build & verifikasi bundle/PWA
npm run build

# Smoke test end-to-end Worker lokal (memerlukan npm run license:dev aktif)
$env:LICENSE_API_TEST_USERNAME = "admin"
$env:LICENSE_API_TEST_PASSWORD = "<password-admin>"
npm run test:license
```

Cakupan pengujian:
- **Unit (`tests/unit/`)**: Perbandingan semver & evaluasi pembaruan rilis, format & deteksi `QuotaExceededError`, kriptografi Worker (PBKDF2, ES256, HS256, tamper & expiry rejection), CORS, validasi Content-Type/ukuran body, autentikasi admin, dan endpoint versi publik.
- **Integrasi & Performa (`tests/integration/`)**: Mitigasi CSV Formula Injection, round-trip ZIP terenkripsi AES-256-GCM, penolakan password salah & ZIP rusak, serta benchmark pencarian lokal 1.000 produk (< 300 ms).

---

## 7. Panduan Deployment Produksi (Cloudflare)

### A. Backend Lisensi (Cloudflare Workers + D1)
1. Buat database D1 produksi:
   ```sh
   npx wrangler d1 create gendigital-license --config workers/license-api/wrangler.toml
   ```
2. Salin `database_id` ke `workers/license-api/wrangler.toml` dan perbarui `ALLOWED_ORIGINS` ke domain HTTPS Cloudflare Pages resmi Anda.
3. Terapkan migrasi skema ke D1 remote:
   ```sh
   npm run license:migrate:remote
   ```
4. Buat pasangan kunci signing produksi:
   ```sh
   node workers/license-api/scripts/generate-signing-keys.mjs
   ```
5. Simpan secret ke Cloudflare Worker (jangan commit ke git):
   ```sh
   npx wrangler secret put LICENSE_SIGNING_PRIVATE_KEY --config workers/license-api/wrangler.toml
   npx wrangler secret put LICENSE_SIGNING_PUBLIC_KEY --config workers/license-api/wrangler.toml
   npx wrangler secret put ADMIN_SESSION_SECRET --config workers/license-api/wrangler.toml
   ```
6. Buat akun admin produksi menggunakan `npm run license:admin-seed -- <username>` dan eksekusi SQL hasilnya ke D1 remote.
7. Deploy Worker:
   ```sh
   npm run license:deploy
   ```

### B. Frontend PWA (Cloudflare Pages)
1. Hubungkan repositori ke **Cloudflare Pages** dengan konfigurasi:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
2. Tambahkan environment variables produksi pada Cloudflare Pages (hanya jika aktivasi lisensi diaktifkan):
   - `VITE_LICENSE_API_URL` = `https://<domain-worker-anda>/api/v1`
   - `VITE_LICENSE_PUBLIC_KEY` = `<public-key-base64-dari-langkah-A4>`
3. File `public/_headers` otomatis ikut disalin ke `dist/_headers` untuk menerapkan header keamanan (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, dan kebijakan cache aset/Service Worker).
4. Setelah deploy, verifikasi:
   - `GET https://<domain-worker-anda>/api/v1/health` mengembalikan `{"status":"ok",...}`.
   - Aplikasi dapat diinstal sebagai PWA dan tetap berjalan saat mode offline diaktifkan.
