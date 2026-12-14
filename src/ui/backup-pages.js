import { getBackupReminderStatus } from '../services/backup-service.js';
import { escapeHtml } from './inventory-pages.js';
import { icon } from './icons.js';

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
  return `<div class="backup-reminder-alert" role="status">${icon('shield')}<span>${status.lastBackup ? 'Sudah waktunya membuat backup berikutnya.' : 'Belum ada backup berhasil. Buat backup untuk melindungi data lokal Anda.'}</span></div>`;
}

function historyRows(logs) {
  if (!logs.length) return '<tr><td class="table-empty" colspan="5">Riwayat backup dan restore akan muncul di sini.</td></tr>';
  return logs.map((log) => {
    const records = Object.values(log.record_counts ?? {}).reduce((sum, count) => sum + (Number(count) || 0), 0);
    const type = log.backup_type === 'export' ? 'Backup' : 'Restore';
    const status = log.status === 'success' ? 'Berhasil' : 'Gagal';
    return `<tr><td>${formatDate(log.backup_date)}</td><td>${type}</td><td><strong class="table-primary">${escapeHtml(log.file_name || '—')}</strong><small class="table-secondary">${escapeHtml(log.message || '')}</small></td><td>${quantity.format(records)} record</td><td><span class="status-badge ${log.status === 'success' ? 'status-good' : 'status-empty'}">${status}</span></td></tr>`;
  }).join('');
}

export function renderBackupPage(state) {
  const reminder = state.reminder?.interval ?? 'none';
  return `
    ${reminderNotice(state)}
    <div class="backup-grid">
      <section class="surface-card backup-card">
        <div class="card-heading"><div><span class="section-kicker">BACKUP LOKAL</span><h3>Ekspor data lengkap</h3></div>${icon('download')}</div>
        <p>Unduh seluruh data inventaris dalam ZIP yang berisi CSV, manifest, jumlah record, dan checksum. File dibuat di perangkat ini; simpan di lokasi aman.</p>
        <form id="backup-export-form" class="backup-form">
          <label class="form-field"><span>Password (opsional)</span><input name="password" type="password" minlength="8" autocomplete="new-password" placeholder="Minimal 8 karakter untuk enkripsi"><small class="form-help">Enkripsi AES-256-GCM dengan PBKDF2. Password tidak dapat dipulihkan jika terlupa.</small></label>
          <button class="button button-primary" type="submit">${icon('download')} Buat & unduh backup ZIP</button>
        </form>
      </section>
      <section class="surface-card backup-card">
        <div class="card-heading"><div><span class="section-kicker">PULIHKAN DATA</span><h3>Validasi & restore backup</h3></div>${icon('shield')}</div>
        <p>Pilih backup ZIP atau ZIP terenkripsi. Arsip dan isinya divalidasi sebelum metode pemulihan dapat dipilih.</p>
        <form id="backup-inspect-form" class="backup-form">
          <label class="form-field"><span>File backup ZIP</span><input name="backup_file" type="file" accept=".zip,.enc,application/zip,application/octet-stream" required></label>
          <label class="form-field"><span>Password backup (jika terenkripsi)</span><input name="password" type="password" autocomplete="current-password" placeholder="Diperlukan untuk backup terenkripsi"></label>
          <button class="button button-secondary" type="submit">Validasi & tampilkan pratinjau</button>
        </form>
        <div id="backup-preview" class="backup-preview" aria-live="polite"></div>
      </section>
    </div>
    <section class="surface-card backup-reminder-card">
      <div><h3>Pengingat backup</h3><p>Pengingat diperiksa saat halaman aplikasi dibuka. Tidak berjalan sebagai proses latar belakang.</p></div>
      <label class="form-field"><span>Frekuensi</span><select id="backup-reminder">${reminderOptions(reminder)}</select></label>
    </section>
    <section class="surface-card list-card backup-history-card">
      <div class="card-heading backup-history-heading"><div><span class="section-kicker">TERSIMPAN DI PERANGKAT INI</span><h3>Riwayat backup & restore</h3></div><span>${state.logs.length} aktivitas terakhir</span></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Waktu</th><th>Aktivitas</th><th>Nama file / status</th><th>Jumlah data</th><th>Hasil</th></tr></thead><tbody>${historyRows(state.logs)}</tbody></table></div>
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
    ? `<div class="backup-preview-warning">${quantity.format(inspection.idConflictCount)} ID memiliki isi berbeda dari data lokal. Saat merge, tentukan kebijakan penyelesaian konflik.</div><ul class="backup-conflict-list">${conflictRows}${moreConflicts}</ul>`
    : '<div class="backup-preview-success">Tidak ditemukan konflik ID dengan data lokal saat validasi.</div>';
  const uniqueKeyConflicts = inspection.uniqueKeyConflicts ?? [];
  const uniqueKeyWarning = uniqueKeyConflicts.length
    ? `<div class="backup-preview-warning">${quantity.format(uniqueKeyConflicts.length)} konflik kunci unik ditemukan. Merge akan ditolak sampai data lokal atau backup memiliki SKU/barcode/nama yang unik.</div><ul class="backup-conflict-list">${uniqueKeyConflicts.slice(0, 20).map((conflict) => `<li>${escapeHtml(recordLabels[conflict.table] ?? conflict.table)} · ${escapeHtml(conflict.field)}: ${escapeHtml(conflict.value)}</li>`).join('')}${uniqueKeyConflicts.length > 20 ? `<li>dan ${quantity.format(uniqueKeyConflicts.length - 20)} konflik kunci lainnya</li>` : ''}</ul>`
    : '';
  return `
    <div class="backup-preview-heading"><strong>Backup valid · format ${escapeHtml(inspection.manifest.format_version)}</strong><small>${escapeHtml(inspection.fileName)} · ${inspection.encrypted ? 'Terenkripsi' : 'Tidak terenkripsi'}</small><small>Dibuat ${formatDate(inspection.manifest.backup_date)}</small></div>
    <div class="backup-count-grid">${rows}</div>
    ${conflicts}
    ${uniqueKeyWarning}
    <fieldset class="backup-restore-options">
      <legend>Metode pemulihan</legend>
      <label><input type="radio" name="restore-mode" value="replace"> Replace All — hapus data saat ini dan ganti dengan backup</label>
      <label><input type="radio" name="restore-mode" value="merge" checked> Merge — gabungkan data berdasarkan ID</label>
      <label class="form-field"><span>Jika ID sama tetapi isinya berbeda</span><select id="restore-conflict-policy"><option value="local">Pertahankan data lokal</option><option value="backup">Gunakan data backup</option></select></label>
    </fieldset>
    <div class="backup-preview-actions"><button class="button button-primary" type="button" data-action="restore-backup">Pulihkan data</button><button class="button button-secondary" type="button" data-action="cancel-backup-preview">Batalkan</button></div>
  `;
}

