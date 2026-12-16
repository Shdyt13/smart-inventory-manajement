import { db } from '../db.js';
import { getReadableDeviceLabel } from '../utils/pwa.js';

const API_BASE = String(import.meta.env.VITE_LICENSE_API_URL ?? '').trim().replace(/\/+$/, '');
const PUBLIC_KEY = String(import.meta.env.VITE_LICENSE_PUBLIC_KEY ?? '').trim();
const PRODUCT_CODE = 'smart-inventory';
const encoder = new TextEncoder();
let onlineVerifiedAt = 0;
let adminSession = null;
let newlyCreatedLicenseKey = '';

export class LicenseApiError extends Error {
  constructor(message, { status = 0, code = 'network_error' } = {}) {
    super(message);
    this.name = 'LicenseApiError';
    this.status = status;
    this.code = code;
  }
}

export function isLicenseConfigured() {
  return Boolean(API_BASE);
}

export function isLicensePublicKeyConfigured() {
  return Boolean(PUBLIC_KEY);
}

function base64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64ToBytes(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

async function sha256Hex(value) {
  const result = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(result), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function apiRequest(path, { method = 'GET', body, token } = {}) {
  if (!API_BASE) throw new LicenseApiError('URL layanan lisensi belum dikonfigurasi.', { code: 'not_configured' });
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 8000);
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
      signal: controller.signal,
    });
  } catch {
    throw new LicenseApiError('Tidak dapat terhubung ke layanan lisensi.', { code: 'network_error' });
  } finally {
    window.clearTimeout(timeoutId);
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new LicenseApiError('Layanan lisensi mengirim respons yang tidak dapat dibaca.', {
      status: response.status,
      code: 'invalid_response',
    });
  }
  if (!response.ok) {
    throw new LicenseApiError(payload?.error?.message ?? 'Permintaan lisensi gagal.', {
      status: response.status,
      code: payload?.error?.code ?? 'request_failed',
    });
  }
  return payload;
}

async function getDeviceRegistration(create = true) {
  let device = await db.license_cache.get('device');
  if (device?.device_id && device?.public_key && device?.private_key) return device;
  if (!create) return null;

  const pair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign', 'verify'],
  );
  const publicKeyBytes = await crypto.subtle.exportKey('spki', pair.publicKey);
  let binary = '';
  for (const byte of new Uint8Array(publicKeyBytes)) binary += String.fromCharCode(byte);
  const publicKey = btoa(binary);
  device = {
    id: 'device',
    device_id: await sha256Hex(publicKey),
    public_key: publicKey,
    private_key: pair.privateKey,
    created_at: new Date().toISOString(),
  };
  await db.license_cache.put(device);
  return device;
}

async function signDeviceMessage(device, message) {
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    device.private_key,
    encoder.encode(message),
  );
  return base64Url(new Uint8Array(signature));
}

async function verifySignedClaims(token, deviceId, { allowExpired = false } = {}) {
  try {
    if (!PUBLIC_KEY || typeof token !== 'string' || token.length > 4096) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const header = JSON.parse(new TextDecoder().decode(base64ToBytes(parts[0])));
    const claims = JSON.parse(new TextDecoder().decode(base64ToBytes(parts[1])));
    if (header.alg !== 'ES256' || header.typ !== 'JWT') return null;
    const publicKey = await crypto.subtle.importKey(
      'spki',
      base64ToBytes(PUBLIC_KEY),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey,
      base64ToBytes(parts[2]),
      encoder.encode(`${parts[0]}.${parts[1]}`),
    );
    const now = Date.now();
    if (
      !valid
      || claims.iss !== 'gendigital-license-api'
      || claims.aud !== PRODUCT_CODE
      || claims.status !== 'active'
      || claims.device_id !== deviceId
      || typeof claims.license_id !== 'string'
      || !Number.isInteger(claims.exp)
      || !Number.isFinite(Date.parse(claims.offline_until))
    ) return null;
    if (!allowExpired && (
      claims.exp * 1000 <= now
      || Date.parse(claims.offline_until) <= now
      || (claims.license_expires_at && Date.parse(claims.license_expires_at) <= now)
    )) return null;
    return claims;
  } catch {
    return null;
  }
}

async function storeActivation(payload) {
  await db.license_cache.put({
    id: 'active',
    license_id: payload.license_id,
    device_id: payload.device_id,
    activation_token: payload.activation_token,
    last_verified_at: payload.last_verified_at,
    expires_at: payload.expires_at ?? null,
    offline_until: payload.offline_until,
  });
  onlineVerifiedAt = Date.now();
}

function inactiveState(configured, code, message, deviceId = '') {
  return {
    configured,
    enforced: configured,
    active: false,
    code,
    message,
    device_id: deviceId,
    publicKeyConfigured: isLicensePublicKeyConfigured(),
  };
}

export async function activateLicense(licenseKey) {
  if (!API_BASE) throw new LicenseApiError('Layanan lisensi belum dikonfigurasi.', { code: 'not_configured' });
  if (!PUBLIC_KEY) throw new LicenseApiError('Kunci verifikasi lisensi belum dikonfigurasi untuk aplikasi.', { code: 'public_key_missing' });
  const normalizedKey = String(licenseKey ?? '').trim().toUpperCase();
  if (!/^(?:GENDIG-[A-Z0-9]{4}-[A-Z0-9]{4}|GDI-SI-(?:[A-F0-9]{8}-){5}[A-F0-9]{8})$/.test(normalizedKey)) {
    throw new LicenseApiError('Format kode lisensi tidak sesuai.', { code: 'invalid_key_format' });
  }
  const device = await getDeviceRegistration();
  const keyHash = await sha256Hex(normalizedKey);
  const proof = await signDeviceMessage(device, `${keyHash}|${device.device_id}`);
  const result = await apiRequest('/licenses/activate', {
    method: 'POST',
    body: {
      license_key: normalizedKey,
      device_id: device.device_id,
      device_public_key: device.public_key,
      device_proof: proof,
      device_label: getReadableDeviceLabel(),
    },
  });
  await storeActivation(result);
  return result;
}

async function verifyOnline(stored, device) {
  const timestamp = new Date().toISOString();
  const proof = await signDeviceMessage(
    device,
    `${device.device_id}|${timestamp}|${stored.activation_token}`,
  );
  return apiRequest('/licenses/verify', {
    method: 'POST',
    body: {
      device_id: device.device_id,
      activation_token: stored.activation_token,
      device_timestamp: timestamp,
      device_proof: proof,
    },
  });
}

export async function getLicenseAccess({ forceOnline = false } = {}) {
  if (!API_BASE) {
    return {
      configured: false,
      enforced: false,
      active: true,
      message: 'Validasi lisensi belum diaktifkan pada build ini.',
    };
  }

  const device = await getDeviceRegistration(false);
  const stored = await db.license_cache.get('active');
  if (!stored || !device) {
    return inactiveState(true, 'not_activated', 'Aplikasi ini belum diaktifkan dengan kode lisensi.');
  }
  if (stored.device_id !== device.device_id) {
    await db.license_cache.delete('active');
    return inactiveState(true, 'device_mismatch', 'Token lisensi tidak terikat pada registrasi perangkat ini.', device.device_id);
  }
  const claims = await verifySignedClaims(stored.activation_token, device.device_id, { allowExpired: true });
  if (!claims) {
    await db.license_cache.delete('active');
    return inactiveState(true, 'invalid_activation', 'Token lisensi lokal tidak valid atau masa toleransi offline telah berakhir.', device.device_id);
  }

  const offlineValid = Date.now() < Date.parse(claims.offline_until)
    && (!claims.license_expires_at || Date.now() < Date.parse(claims.license_expires_at));
  let offlineFallback = !navigator.onLine;
  if (navigator.onLine && (forceOnline || Date.now() - onlineVerifiedAt > 5 * 60 * 1000)) {
    try {
      const result = await verifyOnline(stored, device);
      await storeActivation(result);
      return {
        configured: true,
        enforced: true,
        active: true,
        offline: false,
          claims: await verifySignedClaims(result.activation_token, device.device_id),
        last_verified_at: result.last_verified_at,
        expires_at: result.expires_at,
        offline_until: result.offline_until,
        device_id: device.device_id,
      };
    } catch (error) {
      onlineVerifiedAt = Date.now();
      offlineFallback = true;
      if (error instanceof LicenseApiError && error.status >= 400 && error.status < 500 && error.status !== 429) {
        await db.license_cache.delete('active');
        return inactiveState(true, error.code, error.message, device.device_id);
      }
      if (error instanceof LicenseApiError && error.status === 0) {
        console.warn('Verifikasi lisensi online tidak tersedia; memeriksa token offline.');
      } else {
        console.error('Verifikasi lisensi online gagal:', error);
      }
      if (!offlineValid) {
        return inactiveState(
          true,
          'offline_expired',
          'Masa toleransi offline berakhir. Sambungkan ke internet untuk memverifikasi ulang lisensi.',
          device.device_id,
        );
      }
    }
  }

  if (!offlineValid) {
    return inactiveState(
      true,
      'offline_expired',
      'Masa toleransi offline berakhir. Sambungkan ke internet untuk memverifikasi ulang lisensi.',
      device.device_id,
    );
  }
  return {
    configured: true,
    enforced: true,
    active: true,
    offline: offlineFallback,
    claims,
    last_verified_at: stored.last_verified_at,
    expires_at: claims.license_expires_at,
    offline_until: claims.offline_until,
    device_id: device.device_id,
  };
}

export async function getLicensePageState() {
  const access = await getLicenseAccess();
  return {
    ...access,
    publicKeyConfigured: isLicensePublicKeyConfigured(),
  };
}

function requireAdminSession() {
  if (!adminSession?.token) throw new LicenseApiError('Silakan masuk kembali ke dashboard admin.', { status: 401, code: 'admin_auth_required' });
  return adminSession.token;
}

export async function loginAdmin(username, password) {
  const result = await apiRequest('/admin/login', {
    method: 'POST',
    body: { username: String(username ?? '').trim(), password: String(password ?? '') },
  });
  adminSession = { token: result.token, username: result.username, role: result.role };
}

export function logoutAdmin() {
  adminSession = null;
  newlyCreatedLicenseKey = '';
}

export async function getAdminPageState() {
  if (!adminSession) return { loggedIn: false, error: '' };
  try {
    const [result, productVersions] = await Promise.all([
      apiRequest('/admin/licenses', { token: adminSession.token }),
      apiRequest('/admin/product-versions', { token: adminSession.token }),
    ]);
    return {
      loggedIn: true,
      admin: result.admin,
      licenses: result.licenses,
      productVersions: productVersions.versions,
      newlyCreatedLicenseKey,
      error: '',
    };
  } catch (error) {
    if (error.status === 401) adminSession = null;
    return {
      loggedIn: Boolean(adminSession),
      licenses: [],
      error: error.message,
    };
  }
}

export async function createLicense(values) {
  const result = await apiRequest('/admin/licenses', {
    method: 'POST',
    token: requireAdminSession(),
    body: values,
  });
  newlyCreatedLicenseKey = result.license ?? { license_key: result.license_key };
  return result;
}

export async function createProductVersion(values) {
  return apiRequest('/admin/product-versions', {
    method: 'POST',
    token: requireAdminSession(),
    body: values,
  });
}

export async function updateProductVersion(versionId, values) {
  return apiRequest(`/admin/product-versions/${encodeURIComponent(versionId)}`, {
    method: 'PATCH',
    token: requireAdminSession(),
    body: values,
  });
}

export function dismissNewLicenseKey() {
  newlyCreatedLicenseKey = '';
}

export async function updateLicense(licenseId, values) {
  return apiRequest(`/admin/licenses/${encodeURIComponent(licenseId)}`, {
    method: 'PATCH',
    token: requireAdminSession(),
    body: values,
  });
}

export async function resetLicenseDevices(licenseId) {
  return apiRequest(`/admin/licenses/${encodeURIComponent(licenseId)}/reset-devices`, {
    method: 'POST',
    token: requireAdminSession(),
    body: {},
  });
}

export async function regenerateLicenseKey(licenseId) {
  const result = await apiRequest(`/admin/licenses/${encodeURIComponent(licenseId)}/regenerate-key`, {
    method: 'POST',
    token: requireAdminSession(),
    body: {},
  });
  newlyCreatedLicenseKey = { license_key: result.license_key };
  return result;
}

export async function resetLicenseDevice(licenseId, activationId) {
  return apiRequest(
    `/admin/licenses/${encodeURIComponent(licenseId)}/devices/${encodeURIComponent(activationId)}/reset`,
    {
      method: 'POST',
      token: requireAdminSession(),
      body: {},
    },
  );
}

export async function getLicenseActivationHistory(licenseId) {
  return apiRequest(`/admin/licenses/${encodeURIComponent(licenseId)}/activations`, {
    token: requireAdminSession(),
  });
}

export async function fetchLatestProductVersion() {
  if (!API_BASE) return { product_code: PRODUCT_CODE, release: null };
  return apiRequest('/product-versions/latest');
}
