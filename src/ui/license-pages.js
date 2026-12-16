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
      ? `<div class="license-status-card is-active"><strong>Lisensi Anda aktif</strong><span>Terakhir diperiksa: ${escapeHtml(formatDate(state.last_verified_at))}</span><span>Tetap bisa dipakai offline hingga: ${escapeHtml(formatDate(state.offline_until))}</span></div>`
      : `<div class="license-status-card is-inactive"><strong>${escapeHtml(state.message || 'Lisensi belum aktif.')}</strong></div>`
    : '<div class="license-status-card"><strong>Siap digunakan</strong><span>Aplikasi sedang berjalan tanpa kunci lisensi dan seluruh fitur pencatatan stok dapat langsung dipakai.</span></div>';
  const form = state.configured
    ? `<form id="license-activate-form" class="license-form">
        <label class="form-field"><span>Masukkan kode lisensi</span><input name="license_key" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="64" placeholder="Contoh: GENDIG-2J96-BV6A" required></label>
        <p class="form-hint">Cukup masukkan kode lisensi dari Gendigital.id saat perangkat terhubung ke internet.</p>
        <button class="button button-primary" type="submit" ${state.publicKeyConfigured ? '' : 'disabled'}>Aktifkan lisensi</button>
        ${state.publicKeyConfigured ? '' : '<p class="database-error" role="alert">Pengaturan verifikasi lisensi belum lengkap. Hubungi tim dukungan Gendigital.id.</p>'}
      </form>`
    : '<p class="form-hint">Hubungi Gendigital.id apabila Anda ingin mengaktifkan paket lisensi komersial untuk usaha Anda.</p>';
  return `
    <section class="surface-card license-card">
      <span class="section-kicker">AKTIVASI PRODUK</span>
      <h2>Lisensi Smart Inventory</h2>
      <p>Aktivasi hanya memeriksa kode lisensi Anda. Data produk, pemasok, stok, dan transaksi usaha Anda tetap tersimpan aman di perangkat ini dan tidak pernah dikirim ke server.</p>
      ${status}
      ${message ? `<p class="license-inline-message" role="status">${escapeHtml(message)}</p>` : ''}
      ${form}
      <div class="license-footnote"><strong>Bisa dipakai tanpa internet</strong><span>Setelah aktif, aplikasi tetap berjalan lancar saat tidak ada internet hingga 30 hari. Jika Anda ganti perangkat atau membersihkan data browser, hubungi admin Gendigital.id untuk memindahkan lisensi.</span></div>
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
  const expiryDate = dateInputValue(license.expires_at);
  const keyDisplay = license.license_key
    ? `<div class="license-key-box">
        <span class="license-key-label">Kode Lisensi</span>
        <code>${escapeHtml(license.license_key)}</code>
        <div class="button-group">
          <button class="button button-secondary button-small" type="button" data-action="copy-license-key" data-license-key="${escapeHtml(license.license_key)}">Salin kode</button>
          <button class="button button-primary button-small" type="button" data-action="copy-license-message" data-customer-name="${escapeHtml(license.customer_name)}" data-license-key="${escapeHtml(license.license_key)}" data-max-devices="${Number(license.max_devices)}" data-expires-at="${escapeHtml(expiryDate)}">Salin pesan</button>
        </div>
      </div>`
    : `<div class="license-key-box is-missing">
        <span class="license-key-label">Kode Lisensi</span>
        <small>Lisensi ini dibuat sebelum fitur penyimpanan kode aktif. Klik "Terbitkan kode baru" untuk membuat kode yang bisa dilihat dan disalin.</small>
        <button class="button button-secondary button-small" type="button" data-action="regenerate-license-key" data-license-id="${id}">Terbitkan kode baru</button>
      </div>`;
  return `
    <article class="license-admin-row">
      <div class="license-admin-row-heading">
        <div><strong>${escapeHtml(license.customer_name)}</strong><small>${escapeHtml(license.product_code)} · dibuat ${escapeHtml(formatDate(license.created_at))}</small></div>
        <span class="status-pill ${license.status === 'active' ? '' : 'is-offline'}">${escapeHtml(statusLabel(license.status))}</span>
      </div>
      ${keyDisplay}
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
  const createdInfo = typeof state.newlyCreatedLicenseKey === 'object' && state.newlyCreatedLicenseKey
    ? state.newlyCreatedLicenseKey
    : state.newlyCreatedLicenseKey
      ? { license_key: state.newlyCreatedLicenseKey }
      : null;
  const createdKey = createdInfo?.license_key
    ? `<aside class="license-created-key"><strong>Kode lisensi siap dikirim ke pelanggan</strong><code>${escapeHtml(createdInfo.license_key)}</code><p>Kode ini juga tersimpan terenkripsi dan dapat dilihat atau disalin kembali kapan saja pada daftar lisensi di bawah.</p><div class="button-group">${createdInfo.customer_name ? `<button class="button button-primary" type="button" data-action="copy-license-message" data-customer-name="${escapeHtml(createdInfo.customer_name)}" data-license-key="${escapeHtml(createdInfo.license_key)}" data-max-devices="${Number(createdInfo.max_devices ?? 1)}" data-expires-at="${escapeHtml(dateInputValue(createdInfo.expires_at))}">Salin pesan pelanggan</button>` : ''}<button class="button button-secondary" type="button" data-action="copy-license-key" data-license-key="${escapeHtml(createdInfo.license_key)}">Salin kode saja</button><button class="button button-secondary" type="button" data-action="dismiss-created-key">Tutup banner</button></div></aside>`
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
          <label class="form-field"><span>Kedaluwarsa (kosong = otomatis 1 tahun)</span><input name="expires_at" type="date"></label>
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
