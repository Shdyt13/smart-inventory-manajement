import { getBackupReminderStatus } from '../services/backup-service.js';
import { escapeHtml } from './inventory-pages.js';
import { icon } from './icons.js';
import { staggerAttrs } from '../utils/motion.js';

const recordLabels = {
  products: 'Produk',
  categories: 'Kategori',
  suppliers: 'Supplier',
  units: 'Satuan',
  stock_movements: 'Pergerakan stok',
  stock_opnames: 'Stock opname',
  stock_opname_items: 'Item opname',
  settings: 'Pengaturan',
  backup_logs: 'Riwayat backup',
  license_cache: 'Cache lisensi',
};

const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const quantity = new Intl.NumberFormat('id-ID');

function formatDate(value) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '—' : dateTime.format(parsed);
}

function reminderOptions(selected) {
  const options = [
    ['none', 'Tidak ada pengingat'],
    ['daily', 'Setiap hari'],
    ['every-3-days', 'Setiap 3 hari'],
    ['weekly', 'Setiap minggu'],
    ['monthly', 'Setiap bulan'],
  ];
  return options.map(([value, label]) => `<option value="${value}" ${selected === value ? 'selected' : ''}>${label}</option>`).join('');
}

function reminderNotice(state) {
  const status = getBackupReminderStatus(state.reminder, state.logs);
  if (!status.due) return '';
  return `<div class="backup-reminder-alert" role="status">${icon('shield')}<span>${status.lastBackup ? 'Sudah waktunya menyimpan salinan cadangan data terbaru Anda.' : 'Anda belum pernah menyimpan file cadangan. Buat cadangan sekarang agar data usaha tetap aman.'}</span></div>`;
}

function historyRows(logs) {
  if (!logs.length) return '<tr><td class="table-empty" colspan="5">Riwayat pencadangan dan pemulihan data akan muncul di sini.</td></tr>';
  return logs.map((log, index) => {
    const records = Object.values(log.record_counts ?? {}).reduce((sum, count) => sum + (Number(count) || 0), 0);
    const type = log.backup_type === 'export' ? 'Cadangkan' : 'Pulihkan';
    const status = log.status === 'success' ? 'Berhasil' : 'Gagal';
    return `<tr ${staggerAttrs(index)}><td>${formatDate(log.backup_date)}</td><td>${type}</td><td><strong class="table-primary">${escapeHtml(log.file_name || '—')}</strong><small class="table-secondary">${escapeHtml(log.message || '')}</small></td><td>${quantity.format(records)} data</td><td><span class="status-badge ${log.status === 'success' ? 'status-good' : 'status-empty'}">${status}</span></td></tr>`;
  }).join('');
}

export function renderBackupPage(state) {
  const reminder = state.reminder?.interval ?? 'none';
  return `
    ${reminderNotice(state)}
    <div class="backup-grid">
      <section class="surface-card backup-card">
        <div class="card-heading"><div><span class="section-kicker">SIMPAN SALINAN DATA</span><h3>Cadangkan data usaha</h3></div>${icon('download')}</div>
        <p>Unduh satu file cadangan berisi seluruh daftar produk, stok, pemasok, dan riwayat transaksi Anda. Simpan file di flashdisk, laptop, atau Google Drive pribadi agar aman jika perangkat rusak.</p>
        <form id="backup-export-form" class="backup-form">
          <div class="spring-toggle-row">
            <span class="spring-toggle-copy"><strong>Kunci dengan kata sandi (opsional)</strong><small>File cadangan hanya bisa dibuka jika kata sandi benar.</small></span>
            <label class="spring-toggle" aria-label="Aktifkan kata sandi cadangan">
              <input id="backup-encryption-toggle" type="checkbox">
              <span class="spring-toggle-track"><span class="spring-toggle-thumb motion-reduce:transition-none"></span></span>
            </label>
          </div>
          <div class="toggle-reveal motion-reduce:transition-none" id="backup-encryption-fields" hidden>
            <label class="form-field"><span>Kata sandi cadangan</span><input name="password" type="password" minlength="8" autocomplete="new-password" placeholder="Minimal 8 huruf atau angka"><small class="form-help">Catat kata sandi ini di tempat aman. Jika lupa, file cadangan tidak bisa dibuka kembali.</small></label>
          </div>
          <button class="button button-primary morph-button" type="submit">${icon('download')} Simpan file cadangan sekarang</button>
        </form>
      </section>
      <section class="surface-card backup-card">
        <div class="card-heading"><div><span class="section-kicker">KEMBALIKAN DATA</span><h3>Pulihkan dari file cadangan</h3></div>${icon('shield')}</div>
        <p>Pindah perangkat atau ingin mengembalikan data lama? Pilih file cadangan Anda di sini. Aplikasi akan memeriksa keutuhan file terlebih dahulu sebelum memulihkan data.</p>
        <form id="backup-inspect-form" class="backup-form">
          <label class="form-field"><span>Pilih file cadangan</span><input name="backup_file" type="file" accept=".zip,.enc,application/zip,application/octet-stream" required></label>
          <label class="form-field"><span>Kata sandi (kosongkan jika tidak dikunci)</span><input name="password" type="password" autocomplete="current-password" placeholder="Masukkan kata sandi file cadangan"></label>
          <button class="button button-secondary" type="submit">Periksa isi file cadangan</button>
        </form>
        <div id="backup-preview" class="backup-preview" aria-live="polite"></div>
      </section>
    </div>
    <section class="surface-card backup-reminder-card">
      <div><h3>Pengingat rutin cadangkan data</h3><p>Aplikasi akan menampilkan pengingat saat Anda membuka halaman ini sesuai jadwal pilihan Anda.</p></div>
      <div class="backup-reminder-controls">
        <div class="spring-toggle-row">
          <span class="spring-toggle-copy"><strong>Aktifkan pengingat</strong><small>${reminder === 'none' ? 'Sedang tidak aktif' : 'Aktif sesuai jadwal'}</small></span>
          <label class="spring-toggle" aria-label="Aktifkan pengingat cadangan">
            <input id="backup-reminder-toggle" type="checkbox" ${reminder !== 'none' ? 'checked' : ''}>
            <span class="spring-toggle-track"><span class="spring-toggle-thumb motion-reduce:transition-none"></span></span>
          </label>
        </div>
        <div class="toggle-reveal motion-reduce:transition-none" id="backup-reminder-select-wrap" ${reminder === 'none' ? 'hidden' : ''}>
          <label class="form-field"><span>Jadwal pengingat</span><select id="backup-reminder">${reminderOptions(reminder)}</select></label>
        </div>
      </div>
    </section>
    <section class="surface-card list-card backup-history-card">
      <div class="card-heading backup-history-heading"><div><span class="section-kicker">CATATAN DI PERANGKAT INI</span><h3>Riwayat cadangkan &amp; pulihkan</h3></div><span>${state.logs.length} aktivitas terakhir</span></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Waktu</th><th>Aktivitas</th><th>Nama file / keterangan</th><th>Jumlah data</th><th>Hasil</th></tr></thead><tbody>${historyRows(state.logs)}</tbody></table></div>
    </section>
  `;
}

export function renderBackupPreview(inspection) {
  const rows = Object.entries(inspection.records).map(([table, count]) => `
    <div class="backup-count"><span>${escapeHtml(recordLabels[table] ?? table)}</span><strong>${quantity.format(count)}</strong></div>
  `).join('');
  const conflictDetails = Object.entries(inspection.idConflictDetails ?? {})
    .filter(([, conflicts]) => conflicts.length)
    .flatMap(([table, conflicts]) => conflicts.map((item) => `${recordLabels[table] ?? table}: ${item.label}`));
  const conflictRows = conflictDetails.slice(0, 20)
    .map((label) => `<li>${escapeHtml(label)}</li>`).join('');
  const moreConflicts = conflictDetails.length > 20
    ? `<li>dan ${quantity.format(conflictDetails.length - 20)} konflik lainnya</li>`
    : '';
  const conflicts = inspection.idConflictCount
    ? `<div class="backup-preview-warning">Ada ${quantity.format(inspection.idConflictCount)} data yang isinya berbeda dengan data di perangkat ini. Pilih mana yang ingin dipertahankan di bawah.</div><ul class="backup-conflict-list">${conflictRows}${moreConflicts}</ul>`
    : '<div class="backup-preview-success">File cadangan utuh dan siap dipulihkan tanpa bentrokan data.</div>';
  const uniqueKeyConflicts = inspection.uniqueKeyConflicts ?? [];
  const uniqueKeyWarning = uniqueKeyConflicts.length
    ? `<div class="backup-preview-warning">Ditemukan ${quantity.format(uniqueKeyConflicts.length)} kode barang atau nama yang sama. Untuk menggabungkan data, pastikan kode barang tidak kembar atau gunakan pilihan Ganti Semua Data.</div><ul class="backup-conflict-list">${uniqueKeyConflicts.slice(0, 20).map((conflict) => `<li>${escapeHtml(recordLabels[conflict.table] ?? conflict.table)} · ${escapeHtml(conflict.field)}: ${escapeHtml(conflict.value)}</li>`).join('')}${uniqueKeyConflicts.length > 20 ? `<li>dan ${quantity.format(uniqueKeyConflicts.length - 20)} lainnya</li>` : ''}</ul>`
    : '';
  return `
    <div class="backup-preview-heading"><strong>File cadangan valid dan siap dipulihkan</strong><small>${escapeHtml(inspection.fileName)} · ${inspection.encrypted ? 'Terkunci kata sandi' : 'Tanpa kata sandi'}</small><small>Dibuat pada ${formatDate(inspection.manifest.backup_date)}</small></div>
    <div class="backup-count-grid">${rows}</div>
    ${conflicts}
    ${uniqueKeyWarning}
    <fieldset class="backup-restore-options">
      <legend>Pilih cara pemulihan</legend>
      <label><input type="radio" name="restore-mode" value="replace"> <strong>Ganti Semua Data</strong> — hapus data di perangkat ini dan ganti dengan isi cadangan</label>
      <label><input type="radio" name="restore-mode" value="merge" checked> <strong>Gabungkan Data</strong> — tambahkan isi cadangan tanpa menghapus data yang sudah ada</label>
      <label class="form-field"><span>Jika ada data yang sama</span><select id="restore-conflict-policy"><option value="local">Pertahankan data di perangkat ini</option><option value="backup">Gunakan data dari file cadangan</option></select></label>
    </fieldset>
    <div class="backup-preview-actions"><button class="button button-primary" type="button" data-action="restore-backup">Pulihkan data sekarang</button><button class="button button-secondary" type="button" data-action="cancel-backup-preview">Batalkan</button></div>
  `;
}

