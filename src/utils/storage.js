export const STORAGE_WARNING_THRESHOLD = 0.8;

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export async function getStorageEstimate() {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return { supported: false, usage: 0, quota: 0, ratio: 0, warning: false };
  }
  try {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    const ratio = quota > 0 ? usage / quota : 0;
    return {
      supported: true,
      usage,
      quota,
      ratio,
      warning: ratio >= STORAGE_WARNING_THRESHOLD,
    };
  } catch {
    return { supported: false, usage: 0, quota: 0, ratio: 0, warning: false };
  }
}

export function isQuotaExceededError(error) {
  if (!error) return false;
  const name = String(error.name ?? '');
  const message = String(error.message ?? '').toLowerCase();
  return name === 'QuotaExceededError'
    || name === 'NS_ERROR_DOM_QUOTA_REACHED'
    || message.includes('quota');
}

export function formatDatabaseError(error, fallback = 'Database lokal tidak dapat dibuka. Muat ulang aplikasi atau periksa dukungan penyimpanan browser Anda.') {
  if (isQuotaExceededError(error)) {
    return 'Penyimpanan browser penuh. Buat backup data terlebih dahulu, lalu kosongkan ruang penyimpanan browser Anda.';
  }
  return fallback;
}
