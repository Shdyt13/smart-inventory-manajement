import {
  createBackup,
  getBackupState,
  inspectBackup,
  restoreBackup,
  saveBackupReminder,
} from '../services/backup-service.js';
import { renderBackupPreview } from './backup-pages.js';

function showToast(root, message, error = false) {
  const toast = root.querySelector('#app-toast');
  if (!toast) return;
  toast.textContent = message;
  toast.className = `app-toast is-visible ${error ? 'toast-error' : 'toast-success'}`;
  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => {
    toast.className = 'app-toast';
  }, 5200);
}

function friendlyError(error) {
  return error instanceof Error && error.message
    ? error.message
    : 'Terjadi kesalahan saat memproses backup. Silakan coba kembali.';
}

function downloadBackup(result) {
  const url = URL.createObjectURL(result.blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = result.fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function bindBackupInteractions(root, refresh) {
  let state = null;
  let inspection = null;

  async function reloadState() {
    state = await getBackupState();
  }

  root.addEventListener('submit', (event) => {
    const form = event.target;
    if (form.id === 'backup-export-form') {
      event.preventDefault();
      const passwordInput = form.elements.password;
      const password = passwordInput.value;
      passwordInput.value = '';
      form.querySelector('button[type="submit"]').disabled = true;
      form.querySelector('button[type="submit"]').textContent = 'Menyiapkan backup…';
      createBackup(password).then(async (result) => {
        downloadBackup(result);
        await reloadState();
        await refresh();
        showToast(root, `Backup berhasil dibuat: ${result.fileName}`);
      }).catch((error) => {
        console.error('Gagal membuat backup:', error);
        showToast(root, friendlyError(error), true);
      }).finally(() => {
        const button = form.querySelector('button[type="submit"]');
        if (button) {
          button.disabled = false;
          button.textContent = 'Buat & unduh backup ZIP';
        }
      });
    } else if (form.id === 'backup-inspect-form') {
      event.preventDefault();
      const file = form.elements.backup_file.files?.[0];
      const passwordInput = form.elements.password;
      const password = passwordInput.value;
      passwordInput.value = '';
      const preview = root.querySelector('#backup-preview');
      if (preview) preview.textContent = 'Memeriksa ZIP, checksum, CSV, dan relasi data…';
      inspectBackup(file, password).then((result) => {
        inspection = result;
        if (preview) preview.innerHTML = renderBackupPreview(result);
      }).catch((error) => {
        inspection = null;
        console.error('Backup tidak lolos validasi:', error);
        if (preview) preview.innerHTML = `<p class="database-error" role="alert">${friendlyError(error)}</p>`;
      });
    }
  });

  root.addEventListener('change', (event) => {
    if (event.target.id !== 'backup-reminder') return;
    saveBackupReminder(event.target.value).then(async () => {
      await reloadState();
      showToast(root, 'Pengaturan pengingat backup tersimpan.');
    }).catch((error) => {
      console.error('Gagal menyimpan pengingat backup:', error);
      showToast(root, friendlyError(error), true);
    });
  });

  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    if (target.dataset.action === 'cancel-backup-preview') {
      inspection = null;
      root.querySelector('#backup-preview').replaceChildren();
      root.querySelector('#backup-inspect-form')?.reset();
      return;
    }
    if (target.dataset.action !== 'restore-backup') return;
    if (!inspection) {
      showToast(root, 'Pilih dan validasi file backup terlebih dahulu.', true);
      return;
    }

    const mode = root.querySelector('input[name="restore-mode"]:checked')?.value;
    const conflictPolicy = root.querySelector('#restore-conflict-policy')?.value ?? 'local';
    const confirmation = mode === 'replace'
      ? 'Replace All akan mengganti seluruh data lokal saat ini. Aksi ini tidak dapat dibatalkan tanpa backup. Lanjutkan?'
      : 'Gabungkan data backup ke data lokal sekarang? Konflik ID akan mengikuti kebijakan yang dipilih.';
    if (!window.confirm(confirmation)) return;

    target.disabled = true;
    target.textContent = 'Memulihkan data…';
    restoreBackup(inspection, { mode, conflictPolicy }).then(async (result) => {
      inspection = null;
      await reloadState();
      await refresh();
      const restored = Object.entries(result.records)
        .filter(([table]) => !['backup_logs', 'license_cache'].includes(table))
        .reduce((sum, [, count]) => sum + count, 0);
      showToast(root, `Restore ${mode === 'replace' ? 'Replace All' : 'Merge'} berhasil. ${restored} record tersedia.`);
    }).catch((error) => {
      console.error('Restore backup gagal:', error);
      showToast(root, friendlyError(error), true);
      target.disabled = false;
      target.textContent = 'Pulihkan data';
    });
  });

  return {
    setState(nextState) {
      state = nextState;
    },
  };
}
