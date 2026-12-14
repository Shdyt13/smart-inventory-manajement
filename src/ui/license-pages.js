function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function formatDate(value) {
  if (!value) return 'Tidak ditentukan';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Tidak valid'
    : new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function dateInputValue(value) {
  return value ? String(value).slice(0, 10) : '';
}

function statusLabel(status) {
  return ({
    active: 'Aktif',
    suspended: 'Ditangguhkan',
    reset: 'Reset',
    disabled: 'Dinonaktifkan',
    draft: 'Draf',
    current: 'Rilis aktif',
    retired: 'Diarsipkan',
  })[status] ?? status;
}

export function renderLicensePage(state = {}) {
  state = state ?? {};
  const message = state.message ?? '';
  const status = state.configured
    ? state.active
      ? `<div class="license-status-card is-active"><strong>Lisensi aktif</strong><span>Verifikasi terakhir: ${escapeHtml(formatDate(state.last_verified_at))}</span><span>Berlaku offline hingga: ${escapeHtml(formatDate(state.offline_until))}</span><span>Perangkat terdaftar: ${escapeHtml(state.device_id || 'Perangkat ini')}</span></div>`
      : `<div class="license-status-card is-inactive"><strong>${escapeHtml(state.message || 'Lisensi belum aktif.')}</strong>${state.code ? `<span>Kode status: ${escapeHtml(state.code)}</span>` : ''}</div>`
    : '<div class="license-status-card"><strong>Mode pengembangan</strong><span>Backend lisensi belum dikonfigurasi. Aplikasi tetap berjalan tanpa aktivasi pada build ini.</span></div>';
  const form = state.configured
    ? `<form id="license-activate-form" class="license-form">
        <label class="form-field"><span>Kode lisensi</span><input name="license_key" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="64" placeholder="GDI-SI-XXXXXXXX-..." required></label>
        <p class="form-hint">Aktivasi mendaftarkan kunci perangkat lokal untuk membatasi pemindahan lisensi. Data inventaris tidak dikirim.</p>
        <button class="button button-primary" type="submit" ${state.publicKeyConfigured ? '' : 'disabled'}>Aktifkan lisensi</button>
        ${state.publicKeyConfigured ? '' : '<p class="database-error" role="alert">Kunci verifikasi publik belum dikonfigurasi pada build aplikasi.</p>'}
      </form>`
    : '<p class="form-hint">Untuk mengaktifkan lisensi, build aplikasi perlu diberi URL Worker dan kunci verifikasi publik.</p>';
  return `
    <section class="surface-card license-card">
      <span class="section-kicker">AKTIVASI PRODUK</span>
      <h2>Lisensi Smart Inventory</h2>
      <p>Aktivasi hanya mengirim kode lisensi dan identitas kriptografis acak perangkat ke layanan lisensi Gendigital.id. Data produk, supplier, stok, dan transaksi tetap tersimpan lokal.</p>
      ${status}
      ${message ? `<p class="license-inline-message" role="status">${escapeHtml(message)}</p>` : ''}
      ${form}
      <div class="license-footnote"><strong>Penggunaan offline</strong><span>Setelah aktivasi, aplikasi dapat digunakan tanpa koneksi sampai batas toleransi offline yang ditandatangani server. Hubungkan kembali perangkat untuk memperbarui verifikasi. Jika perangkat diganti, administrator perlu mereset aktivasi perangkat lama.</span></div>
    </section>
  `;
}

function renderAdminLogin(state) {
  return `
    <section class="surface-card license-admin-card">
      <span class="section-kicker">AKSES TERBATAS</span>
      <h2>Masuk administrator</h2>
      <p>Dashboard ini hanya mengelola lisensi dan aktivasi. Data inventaris pelanggan tidak tersedia di sini.</p>
      ${state?.error ? `<p class="database-error" role="alert">${escapeHtml(state.error)}</p>` : ''}
      <form id="license-admin-login-form" class="license-form">
        <label class="form-field"><span>Nama pengguna</span><input name="username" type="text" autocomplete="username" maxlength="48" required></label>
        <label class="form-field"><span>Password</span><input name="password" type="password" autocomplete="current-password" maxlength="256" required></label>
        <button class="button button-primary" type="submit">Masuk</button>
      </form>
    </section>
  `;
}

function renderLicenseRow(license) {
  const id = escapeHtml(license.id);
  const activeDevices = Number(license.active_devices ?? 0);
  return `
    <article class="license-admin-row">
      <div class="license-admin-row-heading">
        <div><strong>${escapeHtml(license.customer_name)}</strong><small>${escapeHtml(license.product_code)} · dibuat ${escapeHtml(formatDate(license.created_at))}</small></div>
        <span class="status-pill ${license.status === 'active' ? '' : 'is-offline'}">${escapeHtml(statusLabel(license.status))}</span>
      </div>
      <div class="license-admin-facts"><span>${activeDevices} / ${Number(license.max_devices)} perangkat</span><span>Kedaluwarsa: ${escapeHtml(formatDate(license.expires_at))}</span><span>Aktivasi pertama: ${escapeHtml(formatDate(license.activated_at))}</span></div>
      <form class="license-admin-edit" data-form="update-license" data-license-id="${id}">
        <label class="form-field"><span>Status</span><select name="status"><option value="active" ${license.status === 'active' ? 'selected' : ''}>Aktif</option><option value="suspended" ${license.status === 'suspended' ? 'selected' : ''}>Ditangguhkan</option></select></label>
        <label class="form-field"><span>Batas perangkat</span><input name="max_devices" type="number" min="1" max="100" value="${Number(license.max_devices)}" required></label>
        <label class="form-field"><span>Kedaluwarsa (kosong = tanpa batas)</span><input name="expires_at" type="date" value="${escapeHtml(dateInputValue(license.expires_at))}"></label>
        <button class="button button-secondary" type="submit">Simpan perubahan</button>
      </form>
      <div class="license-admin-actions">
        <button class="button button-secondary" type="button" data-action="reset-license-devices" data-license-id="${id}" ${activeDevices ? '' : 'disabled'}>Reset perangkat aktif</button>
        <button class="button button-secondary" type="button" data-action="license-history" data-license-id="${id}">Riwayat aktivasi</button>
      </div>
      <div class="license-history-panel" data-history-for="${id}" hidden></div>
    </article>
  `;
}

function renderProductVersion(version) {
  const id = escapeHtml(version.id);
  return `
    <article class="license-admin-row product-version-row">
      <div class="license-admin-row-heading">
        <div><strong>Versi ${escapeHtml(version.version)}</strong><small>${escapeHtml(version.product_code)} · diperbarui ${escapeHtml(formatDate(version.updated_at))}</small></div>
        <span class="status-pill ${version.status === 'current' ? '' : 'is-offline'}">${escapeHtml(statusLabel(version.status))}</span>
      </div>
      <form class="license-admin-edit product-version-edit" data-form="update-product-version" data-version-id="${id}">
        <label class="form-field"><span>Status rilis</span><select name="status"><option value="draft" ${version.status === 'draft' ? 'selected' : ''}>Draf</option><option value="current" ${version.status === 'current' ? 'selected' : ''}>Rilis aktif</option><option value="retired" ${version.status === 'retired' ? 'selected' : ''}>Diarsipkan</option></select></label>
        <label class="form-field"><span>Versi minimum</span><input name="minimum_version" type="text" value="${escapeHtml(version.minimum_version)}" required></label>
        <label class="form-field"><span>URL unduhan HTTPS</span><input name="download_url" type="url" value="${escapeHtml(version.download_url ?? '')}" maxlength="2048"></label>
        <label class="form-field"><span>Catatan rilis</span><textarea name="release_notes" maxlength="5000">${escapeHtml(version.release_notes)}</textarea></label>
        <label class="license-force-update"><input name="force_update" type="checkbox" ${version.force_update ? 'checked' : ''}> Wajibkan pembaruan</label>
        <button class="button button-secondary" type="submit">Simpan rilis</button>
      </form>
    </article>
  `;
}

export function renderAdminPage(state = null) {
  if (state === null) return '<div class="page-loading" role="status">Memeriksa sesi administrator…</div>';
  if (!state.loggedIn) return renderAdminLogin(state);
  const licenses = (state.licenses ?? []).map(renderLicenseRow).join('');
  const productVersions = (state.productVersions ?? []).map(renderProductVersion).join('');
  const createdKey = state.newlyCreatedLicenseKey
    ? `<aside class="license-created-key"><strong>Kunci lisensi baru — salin dan simpan sekarang</strong><code>${escapeHtml(state.newlyCreatedLicenseKey)}</code><p>Kunci tidak disimpan dalam teks biasa dan tidak dapat ditampilkan kembali.</p><button class="button button-secondary" type="button" data-action="dismiss-created-key">Saya sudah menyimpan kunci</button></aside>`
    : '';
  return `
    <section class="license-admin">
      <div class="license-admin-toolbar"><div><span class="section-kicker">ADMINISTRASI LISENSI</span><h2>Halo, ${escapeHtml(state.admin?.username ?? '')}</h2></div><button class="button button-secondary" type="button" data-action="admin-logout">Keluar</button></div>
      ${state.error ? `<p class="database-error" role="alert">${escapeHtml(state.error)}</p>` : ''}
      ${createdKey}
      <section class="surface-card license-admin-create">
        <h3>Buat lisensi</h3>
        <form id="license-create-form" class="license-admin-create-form">
          <label class="form-field"><span>Nama pelanggan</span><input name="customer_name" type="text" maxlength="160" required></label>
          <label class="form-field"><span>Batas perangkat</span><input name="max_devices" type="number" min="1" max="100" value="1" required></label>
          <label class="form-field"><span>Kedaluwarsa (opsional)</span><input name="expires_at" type="date"></label>
          <button class="button button-primary" type="submit">Buat kunci lisensi</button>
        </form>
      </section>
      <div class="license-admin-list-heading"><h3>Daftar lisensi</h3><span>${licenses ? `${(state.licenses ?? []).length} lisensi terbaru` : 'Belum ada lisensi'}</span></div>
      ${licenses || '<div class="surface-card"><p>Lisensi yang dibuat akan muncul di sini.</p></div>'}
      <section class="surface-card license-admin-create">
        <h3>Kelola versi produk</h3>
        <p>Informasi rilis ini hanya untuk administrasi; belum ada mekanisme pembaruan otomatis pada aplikasi pengguna.</p>
        <form id="license-version-create-form" class="license-version-create-form">
          <label class="form-field"><span>Versi</span><input name="version" type="text" placeholder="1.0.0" required></label>
          <label class="form-field"><span>Versi minimum</span><input name="minimum_version" type="text" placeholder="1.0.0" required></label>
          <label class="form-field"><span>URL unduhan HTTPS</span><input name="download_url" type="url" maxlength="2048"></label>
          <label class="form-field"><span>Catatan rilis</span><textarea name="release_notes" maxlength="5000"></textarea></label>
          <label class="license-force-update"><input name="force_update" type="checkbox"> Wajibkan pembaruan</label>
          <button class="button button-primary" type="submit">Tambah versi</button>
        </form>
      </section>
      <div class="license-admin-list-heading"><h3>Versi terdaftar</h3><span>${productVersions ? `${(state.productVersions ?? []).length} versi` : 'Belum ada versi'}</span></div>
      ${productVersions || '<div class="surface-card"><p>Versi produk yang dibuat akan muncul di sini.</p></div>'}
    </section>
  `;
}

export function renderLicenseHistory(history, licenseId) {
  const events = (history.events ?? []).map((event) => `
    <li><span>${escapeHtml(event.event_type)}</span><time>${escapeHtml(formatDate(event.occurred_at))}</time></li>
  `).join('');
  const devices = (history.activations ?? []).map((activation) => `
    <li><span>${escapeHtml(activation.device_label)} · ${escapeHtml(statusLabel(activation.status))}</span><small>${escapeHtml(activation.device_id)}</small><time>Aktif ${escapeHtml(formatDate(activation.activated_at))} · Verifikasi ${escapeHtml(formatDate(activation.last_verified_at))}</time>${activation.status === 'active' ? `<button class="button button-secondary" type="button" data-action="reset-license-device" data-license-id="${escapeHtml(licenseId)}" data-activation-id="${escapeHtml(activation.id)}">Reset perangkat ini</button>` : ''}</li>
  `).join('');
  return `<div class="license-history-content"><h4>Perangkat terdaftar</h4><ul>${devices || '<li>Belum ada aktivasi.</li>'}</ul><h4>Riwayat</h4><ul>${events || '<li>Belum ada peristiwa.</li>'}</ul></div>`;
}
