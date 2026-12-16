import brandLogoLight from '../../brand_assets/horizontal-16x9/gendigital-horizontal-light_transparant.png';
import { icon } from './icons.js';

function manualInstructionsFor(platform) {
  if (platform === 'ios') {
    return {
      title: 'Cara pasang shortcut di iPhone / iPad (Safari)',
      steps: [
        'Ketuk ikon <strong>Bagikan (Share ↑)</strong> di bagian bawah atau atas layar Safari.',
        'Geser menu lalu pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.',
        'Ketuk <strong>Tambah</strong>, lalu buka ikon <strong>Smart Inventory</strong> dari Layar Utama untuk memasukkan kode lisensi.',
      ],
    };
  }
  if (platform === 'android') {
    return {
      title: 'Cara pasang shortcut di Android',
      steps: [
        'Ketuk menu titik tiga <strong>(⋮)</strong> di pojok kanan atas browser Chrome/Edge.',
        'Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.',
        'Setelah ikon muncul di Layar Utama, buka shortcut <strong>Smart Inventory</strong> dan masukkan kode lisensi Anda.',
      ],
    };
  }
  if (platform === 'macos') {
    return {
      title: 'Cara pasang shortcut di Mac (Safari / Chrome)',
      steps: [
        'Di <strong>Chrome/Edge</strong>: klik ikon <strong>Instal (⊕)</strong> di ujung kanan bilah alamat.',
        'Di <strong>Safari</strong>: klik menu <strong>File → Add to Dock</strong>.',
        'Buka aplikasi <strong>Smart Inventory</strong> dari Dock/Applications lalu masukkan kode lisensi Anda.',
      ],
    };
  }
  return {
    title: 'Cara pasang shortcut di Windows / Laptop',
    steps: [
      'Klik ikon <strong>Instal Aplikasi (⊕)</strong> di ujung kanan bilah alamat browser Chrome atau Edge.',
      'Klik <strong>Instal</strong> untuk memasang shortcut otomatis ke Desktop & Start Menu.',
      'Buka shortcut <strong>Smart Inventory</strong> dari Desktop lalu masukkan kode lisensi dari admin.',
    ],
  };
}

export function renderInstallPage(pwaState, { showManualHelp = false } = {}) {
  const { canInstallPrompt, appInstalled, platform, standalone } = pwaState;
  const guide = manualInstructionsFor(platform);
  const platformLabel = ({
    android: 'Android',
    ios: 'iPhone / iPad (iOS)',
    windows: 'Windows',
    macos: 'macOS',
    linux: 'Linux',
    other: 'Perangkat Anda',
  })[platform] ?? 'Perangkat Anda';

  if (standalone) {
    return `
      <section class="install-shell">
        <article class="surface-card install-card">
          <div class="install-product-lockup">
            <img class="install-app-icon" src="/icons/icon.svg" alt="Ikon Smart Inventory" width="58" height="58">
            <div class="install-product-name">
              <strong>Smart Inventory</strong>
              <span>Manajemen Persediaan Usaha</span>
            </div>
          </div>
          <span class="status-badge status-good">Shortcut Aktif</span>
          <h1>Aplikasi sudah berjalan dari shortcut</h1>
          <p class="install-lead">Silakan lanjutkan untuk memasukkan kode lisensi resmi Anda.</p>
          <a class="button button-primary install-cta" href="#/license">${icon('shield')} Masukkan Kode Lisensi</a>
          <div class="install-dev-credit">
            <span>Dikembangkan oleh</span>
            <img class="install-dev-logo" src="${brandLogoLight}" alt="Gendigital.id — Solusi Aplikasi Digital">
          </div>
        </article>
      </section>
    `;
  }

  return `
    <section class="install-shell">
      <article class="surface-card install-card">
        <div class="install-product-lockup">
          <img class="install-app-icon" src="/icons/icon.svg" alt="Ikon Smart Inventory" width="58" height="58">
          <div class="install-product-name">
            <strong>Smart Inventory</strong>
            <span>Manajemen Persediaan Usaha</span>
          </div>
        </div>
        <span class="section-kicker">LANGKAH PERTAMA · ${platformLabel.toUpperCase()}</span>
        <h1>Pasang Shortcut Smart Inventory</h1>
        <p class="install-lead">Sebelum menggunakan aplikasi, pasang shortcut ke perangkat Anda agar aplikasi tampil layar penuh, lebih cepat dibuka, dan tetap berjalan tanpa internet.</p>

        <div class="install-flow-steps">
          <div class="install-flow-step ${appInstalled ? 'is-done' : 'is-current'}">
            <span>${appInstalled ? '✓' : '1'}</span>
            <div><strong>Pasang Shortcut di Perangkat</strong><small>Tersedia untuk Android, Windows, iOS, dan macOS.</small></div>
          </div>
          <div class="install-flow-step ${appInstalled ? 'is-current' : ''}">
            <span>2</span>
            <div><strong>Buka Shortcut &amp; Masukkan Kode Lisensi</strong><small>Masukkan kode lisensi resmi dari admin untuk mengaktifkan perangkat ini.</small></div>
          </div>
        </div>

        ${appInstalled ? `
          <div class="install-success-box" role="status">
            <strong>Shortcut berhasil terpasang di perangkat Anda!</strong>
            <p>Sekarang tutup tab browser ini dan <strong>buka ikon Smart Inventory</strong> di Layar Utama / Desktop Anda untuk memasukkan kode lisensi.</p>
          </div>
        ` : `
          <div class="install-action-area">
            <button class="button button-primary install-cta morph-button" type="button" data-action="install-shortcut">
              ${icon('download')} Install Shortcut Aplikasi
            </button>
            <small class="install-hint">${canInstallPrompt
              ? 'Klik tombol di atas — shortcut akan langsung terpasang otomatis ke perangkat Anda.'
              : platform === 'ios'
                ? 'Khusus iPhone/iPad: klik tombol di atas untuk melihat panduan pasang 2 langkah di Safari.'
                : 'Klik tombol di atas untuk memasang shortcut atau melihat panduan singkat perangkat Anda.'}</small>
          </div>
        `}

        <div class="install-manual-box" id="install-manual-help" ${showManualHelp || (!canInstallPrompt && platform === 'ios') ? '' : 'hidden'}>
          <strong>${guide.title}</strong>
          <ol>${guide.steps.map((step) => `<li>${step}</li>`).join('')}</ol>
        </div>

        <div class="install-footer-links">
          <button class="text-link install-skip-link" type="button" data-action="continue-to-license">
            Sudah terpasang atau lanjutkan masukkan kode lisensi ${icon('arrow')}
          </button>
        </div>

        <div class="install-dev-credit">
          <span>Dikembangkan oleh</span>
          <img class="install-dev-logo" src="${brandLogoLight}" alt="Gendigital.id — Solusi Aplikasi Digital">
        </div>
      </article>
    </section>
  `;
}
