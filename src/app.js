import brandLogoLight from '../brand_assets/horizontal-16x9/gendigital-horizontal-light_transparant.png';
import { listInventoryData } from './services/inventory-service.js';
import { getBackupReminderStatus, getBackupState } from './services/backup-service.js';
import {
  fetchLatestProductVersion,
  getAdminPageState,
  getLicenseAccess,
  getLicensePageState,
  isLicenseConfigured,
} from './services/license-service.js';
import { APP_VERSION, evaluateReleaseUpdate } from './utils/version.js';
import { formatBytes, formatDatabaseError, getStorageEstimate } from './utils/storage.js';
import {
  applyPwaUpdate,
  checkForPwaUpdate,
  dismissPwaUpdate,
  getPwaState,
  isStandaloneMode,
  subscribePwaState,
  triggerInstallShortcut,
} from './utils/pwa.js';
import {
  renderReportsPage,
  renderStockOpnamePage,
  refreshReportResults,
} from './ui/advanced-inventory-pages.js';
import { bindAdvancedInventoryInteractions } from './ui/advanced-inventory-interactions.js';
import { renderBackupPage } from './ui/backup-pages.js';
import { bindBackupInteractions } from './ui/backup-interactions.js';
import { renderAdminPage, renderLicensePage } from './ui/license-pages.js';
import { bindLicenseInteractions } from './ui/license-interactions.js';
import { renderShowcasePage } from './ui/showcase-page.js';
import { renderInstallPage } from './ui/install-page.js';
import { icon } from './ui/icons.js';
import {
  animateRollingNumbers,
  bindBeforeAfterSlider,
  bindMagneticButtons,
  bindSpotlight,
  closeAnimatedDialog,
  dismissBannerWithExit,
  setButtonMorphState,
  showAnimatedToast,
  waitMs,
} from './utils/motion.js';
import {
  renderCategoriesPage,
  renderDashboard as renderInventoryDashboard,
  renderInventoryPage,
  renderProductsPage,
  renderSuppliersPage,
  renderUnitsPage,
} from './ui/inventory-pages.js';
import { bindInventoryInteractions } from './ui/inventory-interactions.js';

const navigation = [
  { label: 'Ringkasan', route: 'dashboard', icon: 'grid' },
  { label: 'Daftar Produk', route: 'products', icon: 'box' },
  { label: 'Stok Masuk & Keluar', route: 'inventory', icon: 'arrows' },
  { label: 'Hitung Stok Fisik', route: 'stock-opname', icon: 'clipboard' },
  { label: 'Laporan', route: 'reports', icon: 'chart' },
  { label: 'Kategori', route: 'categories', icon: 'layers' },
  { label: 'Satuan Barang', route: 'units', icon: 'ruler' },
  { label: 'Pemasok (Supplier)', route: 'suppliers', icon: 'users' },
  { label: 'Cadangkan Data', route: 'backup', icon: 'download' },
  { label: 'Panduan & Keunggulan', route: 'showcase', icon: 'shield' },
  { label: 'Lisensi', route: 'license', icon: 'shield' },
];

const pages = {
  dashboard: { title: 'Ringkasan Usaha', eyebrow: 'Kondisi stok hari ini' },
  products: { title: 'Daftar Produk', eyebrow: 'Kelola barang dagangan' },
  categories: { title: 'Kategori Barang', eyebrow: 'Kelompokkan produk agar rapi' },
  units: { title: 'Satuan Barang', eyebrow: 'Atur satuan seperti Pcs, Dus, Kg' },
  suppliers: { title: 'Pemasok (Supplier)', eyebrow: 'Catatan kontak pemasok barang' },
  inventory: { title: 'Stok Masuk & Keluar', eyebrow: 'Catat keluar masuk barang' },
  'stock-opname': { title: 'Hitung Stok Fisik', eyebrow: 'Cocokkan stok di gudang dan catatan' },
  reports: { title: 'Laporan Persediaan', eyebrow: 'Pantau nilai dan pergerakan stok' },
  backup: { title: 'Cadangkan & Pulihkan Data', eyebrow: 'Amankan data usaha Anda' },
  showcase: { title: 'Panduan & Keunggulan', eyebrow: 'Mudah dipahami untuk pemilik usaha' },
  install: { title: 'Pasang Shortcut Aplikasi', eyebrow: 'Langkah pertama sebelum aktivasi' },
  license: { title: 'Lisensi Aplikasi', eyebrow: 'Aktivasi produk resmi' },
  admin: { title: 'Administrator Lisensi', eyebrow: 'Dashboard pengelolaan lisensi' },
  settings: { title: 'Pengaturan', eyebrow: 'Informasi & preferensi aplikasi' },
  terms: { title: 'Syarat & Ketentuan', eyebrow: 'Informasi penggunaan' },
  privacy: { title: 'Kebijakan Privasi', eyebrow: 'Perlindungan data Anda' },
};

function routeFromHash() {
  const [path = '', query = ''] = window.location.hash.replace(/^#\/?/, '').split('?');
  return {
    route: pages[path] ? path : 'dashboard',
    params: new URLSearchParams(query),
  };
}

function renderNavigation(activeRoute) {
  const links = navigation
    .filter(({ route }) => route !== 'license' || isLicenseConfigured())
    .map(({ label, route, icon: iconName }) => `
    <a class="nav-link ${activeRoute === route ? 'is-active' : ''}" href="#/${route}" aria-label="${label}" ${activeRoute === route ? 'aria-current="page"' : ''}>
      ${icon(iconName)}<span>${label}</span>
    </a>
  `).join('');

  return `
    <aside class="sidebar" aria-label="Menu navigasi">
      <div class="sidebar-top">
        <a class="brand-lockup" href="#/dashboard" aria-label="Smart Inventory Management">
          <img class="product-brand-icon" src="/icons/icon.svg" alt="" width="38" height="38">
          <span class="product-brand-text">
            <strong>Smart Inventory</strong>
            <small>Manajemen Persediaan</small>
          </span>
        </a>
        <button class="drawer-close-button" type="button" data-action="close-overlays" aria-label="Tutup menu">×</button>
      </div>
      <div class="workspace-label">MENU UTAMA</div>
      <nav class="primary-nav" aria-label="Navigasi utama">${links}</nav>
      <div class="sidebar-bottom">
        <a class="nav-link ${activeRoute === 'settings' ? 'is-active' : ''}" href="#/settings" aria-label="Pengaturan" ${activeRoute === 'settings' ? 'aria-current="page"' : ''}>
          ${icon('settings')}<span>Pengaturan</span>
        </a>
        <div class="local-status">${icon('shield')}<span><strong>Data aman di perangkat</strong><small>Tetap jalan tanpa internet</small></span></div>
      </div>
    </aside>
  `;
}

function renderMobileBottomNav(activeRoute) {
  const items = [
    { label: 'Ringkasan', route: 'dashboard', icon: 'grid' },
    { label: 'Produk', route: 'products', icon: 'box' },
    { label: 'Stok', route: 'inventory', icon: 'arrows' },
    { label: 'Cadangkan', route: 'backup', icon: 'download' },
  ];
  return `
    <nav class="mobile-bottom-nav" aria-label="Navigasi cepat handphone">
      ${items.map((item) => `
        <a class="bottom-nav-item ${activeRoute === item.route ? 'is-active' : ''}" href="#/${item.route}" ${activeRoute === item.route ? 'aria-current="page"' : ''}>
          ${icon(item.icon)}<span>${item.label}</span>
        </a>
      `).join('')}
      <button class="bottom-nav-item" type="button" data-action="toggle-nav-drawer" aria-label="Menu lainnya">
        ${icon('layers')}<span>Menu</span>
      </button>
    </nav>
  `;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderSettings() {
  const releaseSummary = latestReleaseInfo?.updateAvailable
    ? `Versi ${escapeHtml(latestReleaseInfo.release.version)} tersedia${latestReleaseInfo.updateRequired ? ' (segera perbarui)' : ''}.`
    : 'Smart Inventory Management — Siap dipakai usaha Anda';
  return `
    <section class="surface-card settings-card">
      <span class="section-kicker">INFORMASI APLIKASI</span>
      <h2>Pengaturan & Status</h2>
      <div class="setting-row"><span><strong>Penyimpanan data</strong><small id="storage-copy">Seluruh data usaha tersimpan aman langsung di perangkat ini.</small></span><span class="status-pill" id="storage-status">Di Perangkat</span></div>
      <div class="setting-row"><span><strong>Status internet</strong><small id="connection-copy">Memeriksa koneksi…</small></span><span class="status-pill" id="connection-status">Memeriksa</span></div>
      <div class="setting-row"><span><strong>Versi aplikasi</strong><small id="app-version-copy">${releaseSummary}</small></span><div class="setting-actions"><span class="status-pill">v${APP_VERSION}</span><button class="button button-secondary" type="button" data-action="check-app-update">Cek pembaruan</button></div></div>
      <div class="setting-row"><span><strong>Cadangan data</strong><small>Simpan salinan data usaha Anda ke file agar aman jika ganti perangkat.</small></span><a class="button button-secondary" href="#/backup">Buka Cadangkan Data</a></div>
      <div class="setting-row"><span><strong>Panduan penggunaan</strong><small>Lihat langkah mudah memulai dan keunggulan keamanan aplikasi.</small></span><a class="button button-secondary" href="#/showcase">Buka Panduan</a></div>
      ${isLicenseConfigured() ? '<div class="setting-row"><span><strong>Lisensi aplikasi</strong><small>Lihat status aktif atau masukkan kode lisensi perangkat ini.</small></span><a class="button button-secondary" href="#/license">Kelola Lisensi</a></div>' : ''}
      <div class="settings-legal"><h3>Dokumen & informasi</h3><a href="#/terms">Syarat & Ketentuan ${icon('arrow')}</a><a href="#/privacy">Kebijakan Privasi ${icon('arrow')}</a><a href="https://gendigital.id" target="_blank" rel="noreferrer">Gendigital.id — Solusi Aplikasi Digital ${icon('arrow')}</a></div>
    </section>
  `;
}

function renderTerms() {
  return `
    <article class="legal-document">
      <header class="legal-brand"><img src="${brandLogoLight}" alt="Gendigital.id — Solusi Aplikasi Digital"><span class="draft-badge">DRAF UNTUK PENINJAUAN</span></header>
      <span class="section-kicker">SMART INVENTORY MANAGEMENT</span>
      <h2>Syarat & Ketentuan Pengguna</h2>
      <p class="legal-lead">Ketentuan awal penggunaan Smart Inventory Management, aplikasi pengelolaan persediaan yang dikembangkan oleh Gendigital.id.</p>
      <p class="legal-meta">Pengembang: <strong>Gendigital.id</strong> · <a href="https://gendigital.id" target="_blank" rel="noreferrer">gendigital.id</a> · Versi ${APP_VERSION}</p>
      <div class="legal-notice">${icon('shield')}<p>Dokumen ini masih berupa draf produk dan perlu ditinjau sebelum digunakan sebagai perjanjian komersial. Informasi badan usaha dan kontak resmi belum disertakan karena belum tersedia pada panduan brand.</p></div>
      <section><h3>1. Tentang layanan</h3><p>Smart Inventory Management membantu pengguna mencatat dan memantau persediaan usaha. Aplikasi dirancang dengan pendekatan local-first: data inventaris utama disimpan pada perangkat pengguna dan bukan pada server database Gendigital.id.</p></section>
      <section><h3>2. Penggunaan yang bertanggung jawab</h3><p>Pengguna bertanggung jawab atas keakuratan data barang dan transaksi yang dimasukkan, keamanan perangkat serta browser yang digunakan, dan kepatuhan terhadap hukum yang berlaku dalam menjalankan usahanya.</p><p>Jangan menggunakan aplikasi untuk kegiatan yang melanggar hukum, mencoba mengganggu layanan, atau mengakses sistem yang bukan hak Anda.</p></section>
      <section><h3>3. Kepemilikan dan kendali data</h3><p>Data usaha yang Anda masukkan tetap berada dalam kendali Anda. Gunakan fitur backup untuk membuat dan menyimpan salinan di lokasi aman secara berkala. Penghapusan data browser atau kerusakan perangkat dapat menyebabkan data lokal tidak dapat dipulihkan tanpa file backup yang valid.</p></section>
      <section><h3>4. Ketersediaan dan perubahan</h3><p>Selama tahap pengembangan, fitur dapat berubah, belum tersedia, atau mengalami gangguan. Kami akan berupaya menjaga keandalan aplikasi, tetapi draf ini belum menjanjikan tingkat layanan, dukungan, atau ketersediaan tertentu.</p></section>
      <section><h3>5. Lisensi dan fitur berbayar</h3><p>Build komersial dapat memerlukan aktivasi lisensi daring. Satu lisensi dibatasi sesuai jumlah perangkat yang ditentukan administrator; status suspensi, masa berlaku, verifikasi ulang, dan pemindahan perangkat mengikuti informasi paket yang diberikan kepada pengguna. Setelah verifikasi online, token bertanda tangan memungkinkan penggunaan offline selama masa toleransi yang ditentukan lisensi. Penghapusan data browser dapat menghapus identitas perangkat lokal dan memerlukan reset aktivasi oleh administrator.</p></section>
      <section><h3>6. Perubahan ketentuan</h3><p>Ketentuan final akan mencantumkan tanggal berlaku dan cara pemberitahuan perubahan. Jangan menganggap versi draf ini sebagai persetujuan final sebelum informasi tersebut diterbitkan oleh Gendigital.id.</p></section>
      <footer class="legal-signoff"><strong>Gendigital.id</strong><span>SOLUSI APLIKASI DIGITAL</span><a href="https://gendigital.id" target="_blank" rel="noreferrer">gendigital.id</a></footer>
    </article>
  `;
}

function renderPrivacy() {
  return `
    <article class="legal-document">
      <header class="legal-brand"><img src="${brandLogoLight}" alt="Gendigital.id — Solusi Aplikasi Digital"><span class="draft-badge">DRAF UNTUK PENINJAUAN</span></header>
      <span class="section-kicker">SMART INVENTORY MANAGEMENT</span>
      <h2>Kebijakan Privasi</h2>
      <p class="legal-lead">Penjelasan awal tentang bagaimana Smart Inventory Management menyimpan dan melindungi data Anda.</p>
      <p class="legal-meta">Pengembang: <strong>Gendigital.id</strong> · <a href="https://gendigital.id" target="_blank" rel="noreferrer">gendigital.id</a> · Versi ${APP_VERSION}</p>
      <div class="legal-notice">${icon('shield')}<p>Data inventaris dan hasil pemindaian tetap lokal. Jika aktivasi lisensi diaktifkan oleh build, hanya kode lisensi saat aktivasi, identitas kunci publik perangkat, dan data status/verifikasi lisensi yang dikirim ke layanan lisensi; isi database inventaris tidak dikirim.</p></div>
      <section><h3>1. Data yang disimpan</h3><p>Produk, kategori, satuan, pemasok, dan pergerakan stok disimpan di IndexedDB pada browser/perangkat Anda. Formulir supplier dapat memuat nama kontak, nomor telepon, email, alamat, dan catatan yang Anda masukkan tentang pemasok. Jika aktivasi lisensi digunakan, token bertanda tangan dan kunci privat perangkat non-extractable juga disimpan lokal secara terpisah dari data inventaris dan tidak disertakan dalam backup bisnis.</p></section>
      <section><h3>2. Tujuan dan akses data</h3><p>Data lokal digunakan untuk menjalankan fungsi inventaris pada perangkat Anda. Versi aplikasi ini tidak mengirimkan data persediaan atau kontak supplier ke server Gendigital.id, dan Gendigital.id tidak dapat mengakses database lokal tersebut melalui aplikasi. Data dapat hilang jika data situs/browser dihapus, perangkat rusak, atau penyimpanan browser dibersihkan.</p><p>Pastikan Anda berwenang memasukkan informasi kontak supplier dan mengamankan perangkat yang menyimpan data tersebut.</p></section>
      <section><h3>3. Pemindaian barcode dan QR</h3><p>Pemindaian kamera hanya dimulai setelah Anda memilih fitur pindai dan memberikan izin kamera pada browser. Pengenalan kode dilakukan di perangkat; gambar kamera tidak disimpan atau dikirim oleh aplikasi. Anda dapat menolak atau mencabut izin kamera dan memasukkan kode secara manual.</p></section>
      <section><h3>4. Backup, restore, dan ekspor laporan</h3><p>Backup, pemulihan data, ekspor laporan CSV, dan cetak laporan dilakukan atas tindakan Anda. Backup dapat berisi seluruh data inventaris lokal, tetapi tidak menyertakan cache lisensi maupun kunci privat perangkat. Jika menggunakan enkripsi password, simpan password secara aman; backup terenkripsi tidak dapat dipulihkan tanpa password tersebut. File yang diunduh atau dicetak dapat berisi informasi produk, stok, harga, transaksi, kontak supplier, dan catatan; simpan serta bagikan file tersebut dengan hati-hati.</p></section>
      <section><h3>5. Koneksi dan layanan lisensi</h3><p>Aplikasi memerlukan koneksi untuk pemuatan awal dan pembaruan. Pada build dengan lisensi aktif, kode lisensi dikirim melalui HTTPS saat aktivasi lalu hanya hash kode disimpan di Cloudflare D1. Layanan juga menerima identitas perangkat yang berasal dari kunci kriptografis acak lokal, status lisensi, dan waktu aktivasi/verifikasi untuk pembatasan perangkat. Data produk, supplier, stok, transaksi, backup, dan gambar kamera tidak dikirim ke layanan lisensi. Browser, sistem operasi, penyedia hosting, serta Cloudflare dapat memproses informasi teknis koneksi sesuai kebijakan mereka.</p></section>
      <section><h3>6. Keamanan</h3><p>Identitas perangkat lisensi dibuat dari pasangan kunci ECDSA acak di browser; private key ditandai non-extractable dan hanya digunakan untuk membuktikan perangkat saat aktivasi/verifikasi. Token aktivasi diverifikasi dengan tanda tangan publik dan memiliki batas toleransi offline. Penyimpanan lokal memberi kendali lebih besar kepada pengguna, tetapi keamanan juga bergantung pada perlindungan perangkat dan akun sistem operasi Anda. Gunakan kunci layar, hindari perangkat bersama yang tidak tepercaya, dan simpan file ekspor dengan aman.</p></section>
      <section><h3>7. Perubahan kebijakan</h3><p>Dokumen ini adalah draf untuk versi tahap pengembangan. Kebijakan final perlu mencantumkan tanggal berlaku, identitas badan usaha, dan kanal kontak resmi sebelum aplikasi dirilis untuk penggunaan komersial.</p></section>
      <footer class="legal-signoff"><strong>Gendigital.id</strong><span>SOLUSI APLIKASI DIGITAL</span><a href="https://gendigital.id" target="_blank" rel="noreferrer">gendigital.id</a></footer>
    </article>
  `;
}

function renderPage(route, data, params) {
  if (route === 'dashboard') return renderInventoryDashboard(data);
  if (route === 'products') return renderProductsPage(data, params);
  if (route === 'categories') return renderCategoriesPage(data);
  if (route === 'units') return renderUnitsPage(data);
  if (route === 'suppliers') return renderSuppliersPage(data);
  if (route === 'inventory') return renderInventoryPage(data, params.get('supplier') ?? '');
  if (route === 'stock-opname') return renderStockOpnamePage(data);
  if (route === 'reports') return renderReportsPage(data, params);
  if (route === 'backup') return renderBackupPage(data);
  if (route === 'showcase') return renderShowcasePage();
  if (route === 'license') return renderLicensePage(data);
  if (route === 'admin') return renderAdminPage(data);
  if (route === 'settings') return renderSettings();
  if (route === 'terms') return renderTerms();
  if (route === 'privacy') return renderPrivacy();
  return renderInventoryDashboard(data);
}

function updateConnectionStatus() {
  const status = document.querySelector('#connection-status');
  const copy = document.querySelector('#connection-copy');
  if (!status || !copy) return;
  const online = navigator.onLine;
  status.textContent = online ? 'Terhubung' : 'Offline';
  status.classList.toggle('is-offline', !online);
  copy.textContent = online
    ? 'Perangkat terhubung ke internet.'
    : 'Tidak ada internet — semua fitur pencatatan stok tetap bisa digunakan.';
}

const dataRoutes = new Set(['dashboard', 'products', 'categories', 'units', 'suppliers', 'inventory', 'stock-opname', 'reports', 'backup']);
let renderGeneration = 0;
let inventoryInteractions;
let advancedInventoryInteractions;
let backupInteractions;
let licenseInteractions;
let backupReminderChecked = false;
let licenseGatePromise = null;
let licenseAccessReady = false;
let licenseExpiryTimer = null;
let latestReleaseInfo = null;
let releaseCheckDone = false;
let releaseBannerDismissed = false;
let appGlobalEventsBound = false;
let storageWarningToastShown = false;
let installStepBypassed = false;
let showInstallManualHelp = false;
const publicLicenseRoutes = new Set(['install', 'license', 'admin', 'terms', 'privacy', 'showcase']);
const installBypassRoutes = new Set(['install', 'admin', 'terms', 'privacy']);

function renderUpdateBanner() {
  const pwa = getPwaState();
  if (pwa.updateReady && !pwa.updateDismissed) {
    return `
      <aside class="app-update-banner" role="status" aria-live="polite">
        <span><strong>Pembaruan aplikasi tersedia.</strong> Perbarui sekarang untuk mendapatkan perbaikan terbaru. Data inventaris lokal Anda tetap aman.</span>
        <div class="app-update-actions">
          <button class="button button-primary" type="button" data-action="apply-pwa-update">Perbarui sekarang</button>
          <button class="button button-secondary" type="button" data-action="dismiss-pwa-update">Nanti</button>
        </div>
      </aside>
    `;
  }
  if (latestReleaseInfo?.updateAvailable && !releaseBannerDismissed) {
    const { release, updateRequired } = latestReleaseInfo;
    const notes = release.release_notes ? ` — ${escapeHtml(release.release_notes)}` : '';
    const downloadLink = release.download_url
      ? `<a class="button button-primary" href="${escapeHtml(release.download_url)}" target="_blank" rel="noreferrer">Lihat rilis</a>`
      : '<button class="button button-primary" type="button" data-action="check-app-update">Muat pembaruan</button>';
    return `
      <aside class="app-update-banner ${updateRequired ? 'is-required' : ''}" role="status" aria-live="polite">
        <span><strong>Versi ${escapeHtml(release.version)} tersedia${updateRequired ? ' (wajib diperbarui)' : ''}.</strong>${notes}</span>
        <div class="app-update-actions">
          ${downloadLink}
          ${updateRequired ? '' : '<button class="button button-secondary" type="button" data-action="dismiss-release-banner">Nanti</button>'}
        </div>
      </aside>
    `;
  }
  return '';
}

function updateStorageIndicator(root) {
  getStorageEstimate().then((estimate) => {
    const status = document.querySelector('#storage-status');
    const copy = document.querySelector('#storage-copy');
    if (status && copy && estimate.supported) {
      const percent = Math.min(100, Math.round(estimate.ratio * 100));
      status.textContent = `${formatBytes(estimate.usage)} (${percent}%)`;
      status.classList.toggle('is-offline', estimate.warning);
      copy.textContent = estimate.warning
        ? `Ruang penyimpanan perangkat hampir penuh (${formatBytes(estimate.usage)} dari ${formatBytes(estimate.quota)}). Segera simpan file cadangan.`
        : `Data usaha memakai ${formatBytes(estimate.usage)} dari ruang tersedia sekitar ${formatBytes(estimate.quota)}.`;
    }
    if (estimate.warning && root) {
      if (!storageWarningToastShown) {
        storageWarningToastShown = true;
        showAnimatedToast(
          root,
          `Perhatian: Ruang penyimpanan perangkat terpakai ${Math.round(estimate.ratio * 100)}%. Segera simpan file cadangan.`,
          'warning',
          6000,
        );
      }
      const pageBody = root.querySelector('.page-body');
      if (pageBody && !root.querySelector('.storage-warning-alert')) {
        pageBody.insertAdjacentHTML(
          'afterbegin',
          `<aside class="backup-reminder-alert storage-warning-alert" role="alert"><span>Ruang penyimpanan perangkat hampir penuh (${Math.round(estimate.ratio * 100)}%). Segera simpan file cadangan agar data usaha tetap aman.</span><a class="text-link" href="#/backup">Cadangkan Sekarang ${icon('arrow')}</a></aside>`,
        );
      }
    }
  }).catch(() => {});
}

async function checkRemoteRelease(root, { notifyIfLatest = false } = {}) {
  if (!isLicenseConfigured() || !navigator.onLine) return null;
  try {
    const result = await fetchLatestProductVersion();
    latestReleaseInfo = evaluateReleaseUpdate(APP_VERSION, result?.release);
    if (latestReleaseInfo.updateAvailable) {
      releaseBannerDismissed = false;
      renderApp(root);
    } else if (notifyIfLatest) {
      showAppToast(root, `Aplikasi sudah menggunakan versi terbaru (v${APP_VERSION}).`);
    }
    return latestReleaseInfo;
  } catch {
    return null;
  }
}

function showAppToast(root, message, type = 'success') {
  showAnimatedToast(root, message, type, 3600);
}

function closeOverlays(root) {
  root?.querySelector('.sidebar')?.classList.remove('is-drawer-open');
  root?.querySelector('#product-filters-sheet')?.classList.remove('is-sheet-open');
  root?.querySelector('#drawer-backdrop')?.classList.remove('is-open');
}

function bindGlobalAppActions(root) {
  if (appGlobalEventsBound) return;
  appGlobalEventsBound = true;
  subscribePwaState(() => renderApp(document.querySelector('#app')));
  root.addEventListener('cancel', (event) => {
    if (event.target?.id === 'app-dialog') {
      event.preventDefault();
      closeAnimatedDialog(event.target);
    }
  }, true);
  root.addEventListener('click', (event) => {
    if (event.target?.id === 'drawer-backdrop') {
      closeOverlays(root);
      return;
    }
    if (event.target.closest('.nav-link')) {
      closeOverlays(root);
    }
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'close-overlays') {
      closeOverlays(root);
    } else if (action === 'install-shortcut') {
      setButtonMorphState(button, 'loading', 'Memasang shortcut…');
      triggerInstallShortcut().then(async (result) => {
        if (result.outcome === 'accepted') {
          setButtonMorphState(button, 'success', 'Shortcut terpasang');
          await waitMs(700);
          showAnimatedToast(root, 'Shortcut Smart Inventory berhasil terpasang di perangkat Anda.');
          renderApp(root);
        } else if (result.outcome === 'manual') {
          setButtonMorphState(button, 'idle');
          showInstallManualHelp = true;
          const helpBox = root.querySelector('#install-manual-help');
          if (helpBox) helpBox.hidden = false;
          showAnimatedToast(root, 'Ikuti 2 langkah singkat di bawah untuk memasang shortcut di perangkat ini.', 'warning', 5200);
        } else {
          setButtonMorphState(button, 'idle');
          showAnimatedToast(root, 'Pemasangan shortcut dibatalkan. Anda bisa mencoba lagi kapan saja.', 'warning', 4200);
        }
      }).catch(() => {
        setButtonMorphState(button, 'idle');
        showInstallManualHelp = true;
        renderApp(root);
      });
    } else if (action === 'continue-to-license') {
      installStepBypassed = true;
      window.location.hash = '#/license';
    } else if (action === 'toggle-nav-drawer') {
      const sidebar = root.querySelector('.sidebar');
      const backdrop = root.querySelector('#drawer-backdrop');
      const open = sidebar?.classList.toggle('is-drawer-open');
      backdrop?.classList.toggle('is-open', Boolean(open));
    } else if (action === 'apply-pwa-update') {
      applyPwaUpdate();
    } else if (action === 'dismiss-pwa-update') {
      dismissBannerWithExit(button.closest('.app-update-banner'), () => dismissPwaUpdate());
    } else if (action === 'dismiss-release-banner') {
      dismissBannerWithExit(button.closest('.app-update-banner'), () => {
        releaseBannerDismissed = true;
      });
    } else if (action === 'check-app-update') {
      button.disabled = true;
      Promise.all([
        checkForPwaUpdate().catch(() => false),
        checkRemoteRelease(root, { notifyIfLatest: false }),
      ]).then(([, release]) => {
        const pwa = getPwaState();
        if (!pwa.updateReady && !release?.updateAvailable) {
          showAppToast(root, `Aplikasi sudah menggunakan versi terbaru (v${APP_VERSION}).`);
        }
      }).finally(() => {
        button.disabled = false;
      });
    }
  });
}

function markLicenseAccess(access) {
  licenseAccessReady = Boolean(access.active);
  window.clearTimeout(licenseExpiryTimer);
  if (!licenseAccessReady) return;
  const deadlines = [Date.parse(access.offline_until), Date.parse(access.expires_at)]
    .filter(Number.isFinite);
  if (!deadlines.length) return;
  const remaining = Math.max(0, Math.min(...deadlines) - Date.now());
  licenseExpiryTimer = window.setTimeout(() => {
    licenseAccessReady = false;
    renderApp(document.querySelector('#app'));
  }, Math.min(remaining, 24 * 60 * 60 * 1000));
}

export function renderApp(root) {
  if (!root) throw new Error('Elemen aplikasi #app tidak ditemukan.');
  const { route: requestedRoute } = routeFromHash();
  if (
    isLicenseConfigured()
    && !isStandaloneMode()
    && !installStepBypassed
    && !licenseAccessReady
    && !installBypassRoutes.has(requestedRoute)
  ) {
    window.location.hash = '#/install';
    return;
  }
  if (requestedRoute === 'install') {
    bindGlobalAppActions(root);
    root.innerHTML = `
      <div class="install-standalone-wrap">
        ${renderUpdateBanner()}
        ${renderInstallPage(getPwaState(), { showManualHelp: showInstallManualHelp })}
        <div id="app-toast" class="app-toast" role="status" aria-live="polite"></div>
      </div>
    `;
    return;
  }
  if (isLicenseConfigured() && !licenseAccessReady && !publicLicenseRoutes.has(requestedRoute)) {
    root.innerHTML = `
      <div class="boot-splash" role="status">
        <div class="boot-splash-inner">
          <div class="boot-logo-wrap">
            <img src="/icons/icon.svg" alt="Smart Inventory" width="88" height="88" />
          </div>
          <p class="boot-title">Smart Inventory Management</p>
          <p class="boot-sub">Memeriksa aktivasi lisensi…</p>
          <div class="boot-bar" aria-hidden="true"><i></i></div>
        </div>
      </div>
    `;
    if (!licenseGatePromise) {
      licenseGatePromise = getLicenseAccess().then((access) => {
        licenseGatePromise = null;
        markLicenseAccess(access);
        if (access.active) renderApp(root);
        else window.location.hash = '#/license';
      }).catch((error) => {
        licenseGatePromise = null;
        console.error('Gagal memeriksa lisensi:', error);
        root.innerHTML = '<p class="database-error" role="alert">Status lisensi tidak dapat diperiksa. Coba muat ulang aplikasi atau buka halaman lisensi.</p><a class="button button-secondary" href="#/license">Buka lisensi</a>';
      });
    }
    return;
  }
  if (!inventoryInteractions) inventoryInteractions = bindInventoryInteractions(root, () => renderApp(root));
  if (!advancedInventoryInteractions) advancedInventoryInteractions = bindAdvancedInventoryInteractions(root, () => renderApp(root));
  if (!backupInteractions) backupInteractions = bindBackupInteractions(root, () => renderApp(root));
  if (!licenseInteractions) licenseInteractions = bindLicenseInteractions(root, () => renderApp(root));
  bindGlobalAppActions(root);
  const { route, params } = routeFromHash();
  const page = pages[route];
  const generation = ++renderGeneration;
  const initialContent = dataRoutes.has(route)
    ? '<div class="page-loading" role="status">Memuat data inventaris lokal…</div>'
    : renderPage(route, null, params);

  if (route === 'admin') {
    root.innerHTML = `
      <div class="admin-portal-shell">
        <header class="admin-portal-topbar">
          <div class="admin-portal-topbar-inner">
            <a class="admin-portal-brand" href="#/admin" aria-label="Portal Administrator Lisensi Smart Inventory">
              <img class="admin-portal-icon" src="/icons/smart-inventory.svg" alt="" width="36" height="36">
              <span>
                <strong>Portal Administrator Lisensi</strong>
                <small>Smart Inventory Management · Gendigital.id</small>
              </span>
            </a>
            <div class="admin-portal-actions">
              <span class="admin-portal-badge">${icon('shield')} Panel Admin</span>
              <a class="button admin-portal-app-link" href="#/dashboard">Buka Aplikasi</a>
            </div>
          </div>
        </header>
        <main class="admin-portal-main">
          ${renderUpdateBanner()}
          <div class="page-body">${initialContent}</div>
          <footer class="admin-portal-footer">
            <span>Dikembangkan oleh <strong>Gendigital.id</strong> · Portal Khusus Pengelolaan Lisensi</span>
            <a href="https://gendigital.id" target="_blank" rel="noreferrer">gendigital.id</a>
          </footer>
        </main>
        <dialog id="app-dialog" class="app-dialog"><div class="dialog-content"></div></dialog>
        <div id="app-toast" class="app-toast" role="status" aria-live="polite"></div>
      </div>
    `;
  } else {
    root.innerHTML = `
      <div class="app-shell">
        ${renderNavigation(route)}
        <div id="drawer-backdrop" class="drawer-backdrop" aria-hidden="true"></div>
        <div class="main-column">
          <header class="topbar"><div class="breadcrumb"><button class="mobile-menu-button" type="button" data-action="toggle-nav-drawer" aria-label="Buka menu navigasi">☰</button><span>Smart Inventory</span><span class="breadcrumb-divider">/</span><strong>${page.title}</strong></div><div class="topbar-right"><span class="connection-indicator"><i></i> Tersimpan di Perangkat</span><span class="topbar-divider"></span><span class="user-avatar" title="Smart Inventory Management"><img src="/icons/smart-inventory.svg" alt="Smart Inventory" width="28" height="28"></span></div></header>
          <main class="page-content">${renderUpdateBanner()}<div class="page-heading"><div><span class="section-kicker">${page.eyebrow}</span><h1>${page.title}</h1></div>${route === 'dashboard' ? `<span class="date-label">${new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(new Date())}</span>` : ''}</div>
            <div class="page-body">${initialContent}</div>
            <footer class="app-footer"><span>Dikembangkan oleh <strong>Gendigital.id</strong></span><span><a href="#/terms">Syarat & Ketentuan</a><a href="#/privacy">Kebijakan Privasi</a><a href="https://gendigital.id" target="_blank" rel="noreferrer">gendigital.id</a></span></footer>
          </main>
        </div>
        <dialog id="app-dialog" class="app-dialog"><div class="dialog-content"></div></dialog>
        <div id="app-toast" class="app-toast" role="status" aria-live="polite"></div>
        ${renderMobileBottomNav(route)}
      </div>
    `;
  }

  updateConnectionStatus();
  updateStorageIndicator(root);
  if (!releaseCheckDone) {
    releaseCheckDone = true;
    checkRemoteRelease(root);
  }

  if (dataRoutes.has(route)) {
    listInventoryData().then((data) => {
      if (generation !== renderGeneration) return;
      inventoryInteractions.setData(data);
      advancedInventoryInteractions.setData(data);
      if (route === 'backup') {
        return getBackupState().then((backupState) => {
          if (generation !== renderGeneration) return;
          backupInteractions.setState(backupState);
          const pageBody = root.querySelector('.page-body');
          if (pageBody) pageBody.innerHTML = renderPage(route, backupState, params);
          if (!backupReminderChecked) showBackupReminder(root, backupState);
        });
      }
      const pageBody = root.querySelector('.page-body');
      if (pageBody) pageBody.innerHTML = renderPage(route, data, params);
      if (route === 'dashboard' && pageBody) animateRollingNumbers(pageBody);
      if (route === 'reports') refreshReportResults(root, data);
      if (!backupReminderChecked) {
        getBackupState().then((backupState) => {
          if (generation === renderGeneration) showBackupReminder(root, backupState);
        }).catch((error) => console.error('Gagal memeriksa pengingat backup:', error));
      }
    }).catch((error) => {
      console.error('Database lokal gagal dimuat:', error);
      if (generation === renderGeneration) {
        const pageBody = root.querySelector('.page-body');
        if (pageBody) {
          pageBody.innerHTML = `<p class="database-error" role="alert">${escapeHtml(formatDatabaseError(error))}</p>`;
        }
      }
    });
  } else if (route === 'showcase') {
    const pageBody = root.querySelector('.page-body');
    if (pageBody) {
      bindBeforeAfterSlider(pageBody);
      bindSpotlight(pageBody);
      bindMagneticButtons(pageBody);
    }
  } else if (route === 'license') {
    getLicensePageState().then((state) => {
      if (generation !== renderGeneration) return;
      const pageBody = root.querySelector('.page-body');
      if (pageBody) pageBody.innerHTML = renderPage(route, state, params);
    }).catch((error) => {
      console.error('Gagal memuat status lisensi:', error);
      if (generation === renderGeneration) {
        const pageBody = root.querySelector('.page-body');
        if (pageBody) pageBody.innerHTML = renderLicensePage({ configured: isLicenseConfigured(), message: 'Status lisensi tidak dapat dibaca. Coba lagi.' });
      }
    });
  } else if (route === 'admin') {
    getAdminPageState().then((state) => {
      if (generation !== renderGeneration) return;
      const pageBody = root.querySelector('.page-body');
      if (pageBody) pageBody.innerHTML = renderPage(route, state, params);
    }).catch((error) => {
      console.error('Gagal memuat dashboard lisensi:', error);
      if (generation === renderGeneration) {
        const pageBody = root.querySelector('.page-body');
        if (pageBody) pageBody.innerHTML = '<p class="database-error" role="alert">Dashboard admin tidak dapat dimuat. Coba lagi.</p>';
      }
    });
  }
}

function showBackupReminder(root, state) {
  if (backupReminderChecked) return;
  backupReminderChecked = true;
  const reminder = getBackupReminderStatus(state.reminder, state.logs);
  if (!reminder.due) return;
  const pageBody = root.querySelector('.page-body');
  if (!pageBody || root.querySelector('.backup-reminder-alert')) return;
  const message = reminder.lastBackup
    ? 'Sudah waktunya menyimpan salinan cadangan data usaha terbaru Anda.'
    : 'Anda belum menyimpan file cadangan data. Simpan salinan sekarang agar data usaha tetap aman.';
  pageBody.insertAdjacentHTML('afterbegin', `<aside class="backup-reminder-alert app-backup-reminder" role="status"><span>${message}</span><a class="text-link" href="#/backup">Cadangkan Data ${icon('arrow')}</a></aside>`);
}

window.addEventListener('hashchange', () => renderApp(document.querySelector('#app')));
window.addEventListener('online', () => {
  updateConnectionStatus();
  updateStorageIndicator(root);
  if (!releaseCheckDone) {
    releaseCheckDone = true;
    checkRemoteRelease(root);
  }
  if (!isLicenseConfigured()) return;
  getLicenseAccess({ forceOnline: true }).then((access) => {
    markLicenseAccess(access);
    const root = document.querySelector('#app');
    const { route } = routeFromHash();
    if (!access.active && !publicLicenseRoutes.has(route)) window.location.hash = '#/license';
    else if (root) renderApp(root);
  }).catch((error) => console.error('Gagal memverifikasi lisensi saat koneksi pulih:', error));
});
window.addEventListener('offline', () => {
  updateConnectionStatus();
  updateStorageIndicator(root);
  if (!releaseCheckDone) {
    releaseCheckDone = true;
    checkRemoteRelease(root);
  }
  if (!isLicenseConfigured()) return;
  licenseAccessReady = false;
  renderApp(document.querySelector('#app'));
});
