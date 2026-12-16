import {
  activateLicense,
  createLicense,
  createProductVersion,
  dismissNewLicenseKey,
  getLicenseActivationHistory,
  loginAdmin,
  logoutAdmin,
  regenerateLicenseKey,
  resetLicenseDevice,
  resetLicenseDevices,
  updateLicense,
  updateProductVersion,
} from '../services/license-service.js';
import { renderLicenseHistory } from './license-pages.js';
import { setButtonMorphState, showAnimatedToast, waitMs } from '../utils/motion.js';

function showToast(root, message, error = false) {
  showAnimatedToast(root, message, error ? 'error' : 'success', 5200);
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const input = document.createElement('textarea');
  input.value = text;
  document.body.appendChild(input);
  input.select();
  document.execCommand('copy');
  input.remove();
}

function buildCustomerLicenseMessage({ customerName, licenseKey, maxDevices, expiresAt }) {
  const appUrl = window.location.origin;
  const expiryText = expiresAt || 'Tanpa batas';
  return [
    `Halo ${customerName || 'Pelanggan'},`,
    '',
    'Berikut akses resmi *Smart Inventory Management* Anda:',
    `Link Aplikasi: ${appUrl}`,
    `Kode Lisensi: *${licenseKey}*`,
    `Batas Perangkat: Maksimal ${maxDevices || 1} perangkat`,
    `Masa Aktif s/d: ${expiryText}`,
    '',
    'Cara pasang:',
    '1. Buka link di atas melalui browser HP/Laptop.',
    '2. Tekan "Install Shortcut Aplikasi" agar aplikasi muncul di layar utama.',
    '3. Buka shortcut aplikasi lalu masukkan kode lisensi Anda.',
  ].join('\n');
}

function showError(root, error, fallback) {
  const message = error instanceof Error && error.message ? error.message : fallback;
  showToast(root, message, true);
}

export function bindLicenseInteractions(root, refresh) {
  root.addEventListener('submit', async (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (
      !['license-activate-form', 'license-admin-login-form', 'license-create-form', 'license-version-create-form'].includes(form.id)
      && !['update-license', 'update-product-version'].includes(form.dataset.form)
    ) return;
    event.preventDefault();
    const submit = form.querySelector('button[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      if (form.id === 'license-activate-form') {
        const keyInput = form.elements.license_key;
        const key = keyInput.value;
        keyInput.value = '';
        setButtonMorphState(submit, 'loading', 'Memverifikasi lisensi…');
        await activateLicense(key);
        setButtonMorphState(submit, 'success', 'Lisensi aktif');
        await waitMs(750);
        showToast(root, 'Lisensi berhasil diaktifkan pada perangkat ini.');
        refresh();
      } else if (form.id === 'license-admin-login-form') {
        const username = form.elements.username.value;
        const passwordInput = form.elements.password;
        const password = passwordInput.value;
        passwordInput.value = '';
        await loginAdmin(username, password);
        refresh();
      } else if (form.id === 'license-create-form') {
        await createLicense({
          customer_name: form.elements.customer_name.value,
          max_devices: Number(form.elements.max_devices.value),
          expires_at: form.elements.expires_at.value || null,
        });
        form.reset();
        await refresh();
      } else if (form.id === 'license-version-create-form') {
        await createProductVersion({
          version: form.elements.version.value.trim(),
          minimum_version: form.elements.minimum_version.value.trim(),
          download_url: form.elements.download_url.value.trim() || null,
          release_notes: form.elements.release_notes.value,
          force_update: form.elements.force_update.checked,
          status: 'draft',
        });
        form.reset();
        showToast(root, 'Versi produk berhasil ditambahkan sebagai draf.');
        refresh();
      } else if (form.dataset.form === 'update-license') {
        await updateLicense(form.dataset.licenseId, {
          status: form.elements.status.value,
          max_devices: Number(form.elements.max_devices.value),
          expires_at: form.elements.expires_at.value || null,
        });
        showToast(root, 'Perubahan lisensi tersimpan.');
        refresh();
      } else if (form.dataset.form === 'update-product-version') {
        await updateProductVersion(form.dataset.versionId, {
          status: form.elements.status.value,
          minimum_version: form.elements.minimum_version.value.trim(),
          download_url: form.elements.download_url.value.trim() || null,
          release_notes: form.elements.release_notes.value,
          force_update: form.elements.force_update.checked,
        });
        showToast(root, 'Pengaturan versi produk tersimpan.');
        refresh();
      }
    } catch (error) {
      if (form.id === 'license-activate-form' && submit?.isConnected) {
        setButtonMorphState(submit, 'idle');
      }
      console.error('Operasi lisensi gagal:', error);
      showError(root, error, 'Operasi lisensi gagal. Silakan coba kembali.');
    } finally {
      if (submit?.isConnected && !submit.classList.contains('is-morph-success')) submit.disabled = false;
    }
  });

  root.addEventListener('click', async (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    try {
      if (target.dataset.action === 'admin-logout') {
        logoutAdmin();
        refresh();
      } else if (target.dataset.action === 'dismiss-created-key') {
        dismissNewLicenseKey();
        refresh();
      } else if (target.dataset.action === 'copy-license-key') {
        const key = target.dataset.licenseKey ?? '';
        if (!key) return;
        await copyText(key);
        showToast(root, 'Kode lisensi berhasil disalin.');
      } else if (target.dataset.action === 'copy-license-message') {
        const key = target.dataset.licenseKey ?? '';
        if (!key) return;
        const message = buildCustomerLicenseMessage({
          customerName: target.dataset.customerName ?? '',
          licenseKey: key,
          maxDevices: target.dataset.maxDevices ?? '1',
          expiresAt: target.dataset.expiresAt ?? '',
        });
        await copyText(message);
        showToast(root, 'Pesan akses pelanggan berhasil disalin dan siap dikirim.');
      } else if (target.dataset.action === 'regenerate-license-key') {
        if (!window.confirm('Terbitkan kode lisensi baru untuk pelanggan ini? Kode lama tidak akan bisa dipakai untuk aktivasi perangkat baru.')) return;
        target.disabled = true;
        await regenerateLicenseKey(target.dataset.licenseId);
        showToast(root, 'Kode lisensi baru berhasil diterbitkan dan siap disalin.');
        refresh();
      } else if (target.dataset.action === 'reset-license-devices') {
        if (!window.confirm('Reset semua aktivasi perangkat untuk lisensi ini? Perangkat akan diminta untuk aktivasi ulang.')) return;
        target.disabled = true;
        const result = await resetLicenseDevices(target.dataset.licenseId);
        showToast(root, `${result.reset_devices} aktivasi perangkat berhasil direset.`);
        refresh();
      } else if (target.dataset.action === 'reset-license-device') {
        if (!window.confirm('Reset aktivasi perangkat ini? Perangkat akan diminta untuk aktivasi ulang.')) return;
        target.disabled = true;
        await resetLicenseDevice(target.dataset.licenseId, target.dataset.activationId);
        const history = await getLicenseActivationHistory(target.dataset.licenseId);
        const panel = root.querySelector(`[data-history-for="${CSS.escape(target.dataset.licenseId)}"]`);
        if (panel) panel.innerHTML = renderLicenseHistory(history, target.dataset.licenseId);
        showToast(root, 'Aktivasi perangkat berhasil direset.');
      } else if (target.dataset.action === 'license-history') {
        const panel = root.querySelector(`[data-history-for="${CSS.escape(target.dataset.licenseId)}"]`);
        if (!panel) return;
        target.disabled = true;
        panel.hidden = false;
        panel.textContent = 'Memuat riwayat aktivasi…';
        const history = await getLicenseActivationHistory(target.dataset.licenseId);
        panel.innerHTML = renderLicenseHistory(history, target.dataset.licenseId);
      }
    } catch (error) {
      console.error('Operasi administrator lisensi gagal:', error);
      showError(root, error, 'Operasi administrator lisensi gagal.');
    } finally {
      if (target.isConnected) target.disabled = false;
    }
  });

  return {};
}
