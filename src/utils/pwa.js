import { registerSW } from 'virtual:pwa-register';

let updateServiceWorkerFn = null;
let swRegistration = null;
let updateReady = false;
let updateDismissed = false;
let deferredInstallPrompt = null;
let appInstalled = false;
let listeners = new Set();

function notifyListeners() {
  for (const listener of listeners) {
    try {
      listener(getPwaState());
    } catch (error) {
      console.error('PWA listener error:', error);
    }
  }
}

export function isStandaloneMode() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)')?.matches
    || window.matchMedia?.('(display-mode: minimal-ui)')?.matches
    || window.navigator?.standalone === true
    || document.referrer?.startsWith('android-app://'),
  );
}

export function detectDevicePlatform(ua = typeof navigator !== 'undefined' ? navigator.userAgent : '') {
  const agent = String(ua ?? '');
  if (/iPad|iPhone|iPod/i.test(agent) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return 'ios';
  }
  if (/Android/i.test(agent)) return 'android';
  if (/Windows/i.test(agent)) return 'windows';
  if (/Macintosh|Mac OS X/i.test(agent)) return 'macos';
  if (/Linux/i.test(agent)) return 'linux';
  return 'other';
}

export function getReadableDeviceLabel() {
  const platform = detectDevicePlatform();
  const names = {
    android: 'Android',
    ios: 'iPhone / iPad',
    windows: 'Windows',
    macos: 'macOS',
    linux: 'Linux',
    other: 'Perangkat',
  };
  return `${names[platform]} (${isStandaloneMode() ? 'Shortcut Aplikasi' : 'Browser'})`;
}

export function getPwaState() {
  return {
    updateReady,
    updateDismissed,
    canInstallPrompt: Boolean(deferredInstallPrompt),
    appInstalled,
    standalone: isStandaloneMode(),
    platform: detectDevicePlatform(),
    supported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
  };
}

export function subscribePwaState(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function initPwaUpdates() {
  if (typeof window === 'undefined') return;
  if (!window._pwaInstallListenersBound) {
    window._pwaInstallListenersBound = true;
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      deferredInstallPrompt = event;
      notifyListeners();
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      appInstalled = true;
      notifyListeners();
    });
  }
  if (updateServiceWorkerFn || !('serviceWorker' in navigator)) return;
  if (!window._pwaControllerChangeBound) {
    window._pwaControllerChangeBound = true;
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      const lastReload = Number(sessionStorage.getItem('si_sw_reload_at') || 0);
      if (Date.now() - lastReload < 10000) return;
      refreshing = true;
      sessionStorage.setItem('si_sw_reload_at', String(Date.now()));
      window.location.reload();
    });
  }
  updateServiceWorkerFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      updateReady = true;
      updateDismissed = false;
      notifyListeners();
    },
    onOfflineReady() {
      notifyListeners();
    },
    onRegisteredSW(_swUrl, registration) {
      swRegistration = registration ?? null;
    },
    onRegisterError(error) {
      console.warn('Registrasi Service Worker gagal:', error);
    },
  });
}

export async function triggerInstallShortcut() {
  if (!deferredInstallPrompt) {
    return { outcome: 'manual', platform: detectDevicePlatform() };
  }
  const promptEvent = deferredInstallPrompt;
  deferredInstallPrompt = null;
  await promptEvent.prompt();
  const choice = await promptEvent.userChoice;
  if (choice?.outcome === 'accepted') {
    appInstalled = true;
  }
  notifyListeners();
  return { outcome: choice?.outcome ?? 'dismissed', platform: detectDevicePlatform() };
}

export async function applyPwaUpdate() {
  if (!updateServiceWorkerFn) {
    window.location.reload();
    return;
  }
  await updateServiceWorkerFn(true);
}

export function dismissPwaUpdate() {
  updateDismissed = true;
  notifyListeners();
}

export async function checkForPwaUpdate() {
  if (swRegistration?.update) {
    await swRegistration.update();
    return true;
  }
  if (typeof navigator !== 'undefined' && navigator.serviceWorker?.getRegistration) {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration?.update) {
      swRegistration = registration;
      await registration.update();
      return true;
    }
  }
  return false;
}
