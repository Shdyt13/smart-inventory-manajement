import { registerSW } from 'virtual:pwa-register';

let updateServiceWorkerFn = null;
let swRegistration = null;
let updateReady = false;
let updateDismissed = false;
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

export function getPwaState() {
  return {
    updateReady,
    updateDismissed,
    supported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
  };
}

export function subscribePwaState(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function initPwaUpdates() {
  if (updateServiceWorkerFn || typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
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
