import { sha256Hex, signLicenseToken, verifyDeviceProof, verifyLicenseToken } from './crypto.js';

const DEVICE_ID_PATTERN = /^[a-f0-9]{64}$/i;
const LICENSE_KEY_PATTERN = /^(?:GENDIG-[A-Z0-9]{4}-[A-Z0-9]{4}|GDI-SI-(?:[A-F0-9]{8}-){5}[A-F0-9]{8})$/;

export class LicenseError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = 'LicenseError';
    this.code = code;
    this.status = status;
  }
}

function assert(condition, code, message, status = 400) {
  if (!condition) throw new LicenseError(code, message, status);
}

function normalizeLicenseKey(value) {
  return typeof value === 'string' ? value.trim().toUpperCase() : '';
}

function validateDeviceId(value) {
  assert(typeof value === 'string' && DEVICE_ID_PATTERN.test(value), 'invalid_device', 'Identitas perangkat tidak valid.');
  return value.toLowerCase();
}

function getOfflineGraceDays(env) {
  const parsed = Number.parseInt(env.OFFLINE_GRACE_DAYS ?? '30', 10);
  return Number.isInteger(parsed) ? Math.min(Math.max(parsed, 1), 90) : 30;
}

async function buildActivationToken(license, deviceId, env, issuedAt = Date.now()) {
  assert(env.LICENSE_SIGNING_PRIVATE_KEY, 'license_service_unavailable', 'Layanan lisensi belum dikonfigurasi.', 503);
  const licenseExpiresAt = license.expires_at ? Date.parse(license.expires_at) : Number.POSITIVE_INFINITY;
  assert(licenseExpiresAt > issuedAt, 'license_expired', 'Lisensi sudah kedaluwarsa.', 403);
  const offlineUntil = Math.min(issuedAt + getOfflineGraceDays(env) * 24 * 60 * 60 * 1000, licenseExpiresAt);
  const claims = {
    iss: 'gendigital-license-api',
    aud: env.PRODUCT_CODE ?? 'smart-inventory',
    sub: license.id,
    license_id: license.id,
    device_id: deviceId,
    status: 'active',
    issued_at: new Date(issuedAt).toISOString(),
    license_expires_at: Number.isFinite(licenseExpiresAt) ? new Date(licenseExpiresAt).toISOString() : null,
    offline_until: new Date(offlineUntil).toISOString(),
    exp: Math.floor(offlineUntil / 1000),
  };
  return { token: await signLicenseToken(claims, env), offlineUntil: claims.offline_until };
}

async function recordEvent(db, licenseId, deviceId, eventType, occurredAt, detail = '') {
  await db.prepare(`
    INSERT INTO license_activation_events (id, license_id, device_id, event_type, occurred_at, detail)
    VALUES (?, ?, ?, ?, ?, ?)
  `).bind(crypto.randomUUID(), licenseId, deviceId, eventType, occurredAt, detail).run();
}

export async function activateLicense(request, env) {
  const body = await request.json();
  const licenseKey = normalizeLicenseKey(body.license_key);
  const deviceId = validateDeviceId(body.device_id);
  const devicePublicKey = typeof body.device_public_key === 'string' ? body.device_public_key : '';
  const deviceProof = typeof body.device_proof === 'string' ? body.device_proof : '';
  const deviceLabel = typeof body.device_label === 'string' ? body.device_label.trim().slice(0, 80) : 'Perangkat pengguna';
  assert(LICENSE_KEY_PATTERN.test(licenseKey), 'invalid_key_format', 'Format kode lisensi tidak valid.');
  assert(env.LICENSE_SIGNING_PRIVATE_KEY, 'license_service_unavailable', 'Layanan lisensi belum dikonfigurasi.', 503);

  const keyHash = await sha256Hex(licenseKey);
  assert(
    await verifyDeviceProof(devicePublicKey, deviceProof, `${keyHash}|${deviceId}`, deviceId),
    'invalid_device_proof',
    'Registrasi perangkat tidak valid.',
    401,
  );
  const license = await env.DB.prepare(`
    SELECT id, product_code, status, max_devices, expires_at
    FROM licenses
    WHERE license_key_hash = ? AND product_code = ?
  `).bind(keyHash, env.PRODUCT_CODE ?? 'smart-inventory').first();
  assert(license, 'invalid_license', 'Kode lisensi tidak valid.', 404);
  assert(license.status === 'active', 'license_suspended', 'Lisensi ini sedang dinonaktifkan.', 403);
  assert(!license.expires_at || Date.parse(license.expires_at) > Date.now(), 'license_expired', 'Lisensi sudah kedaluwarsa.', 403);

  const now = new Date().toISOString();
  const activationId = crypto.randomUUID();
  const signed = await buildActivationToken(license, deviceId, env);
  const result = await env.DB.prepare(`
    INSERT INTO license_activations (
      id, license_id, device_id, device_public_key, device_label, activated_at, last_verified_at, status
    )
    SELECT ?, l.id, ?, ?, ?, ?, ?, 'active'
    FROM licenses AS l
    WHERE l.id = ?
      AND l.product_code = ?
      AND l.status = 'active'
      AND (l.expires_at IS NULL OR l.expires_at > ?)
      AND (
        EXISTS (
          SELECT 1 FROM license_activations AS existing
          WHERE existing.license_id = l.id AND existing.device_id = ?
        )
        OR (
          SELECT COUNT(*) FROM license_activations AS active
          WHERE active.license_id = l.id AND active.status = 'active'
        ) < l.max_devices
      )
    ON CONFLICT (license_id, device_id) DO UPDATE SET
      device_public_key = excluded.device_public_key,
      device_label = excluded.device_label,
      activated_at = excluded.activated_at,
      last_verified_at = excluded.last_verified_at,
      status = 'active'
  `).bind(
    activationId,
    deviceId,
    devicePublicKey,
    deviceLabel || 'Perangkat pengguna',
    now,
    now,
    license.id,
    env.PRODUCT_CODE ?? 'smart-inventory',
    now,
    deviceId,
  ).run();

  if (!result.meta.changes) {
    const current = await env.DB.prepare('SELECT status, expires_at FROM licenses WHERE id = ?').bind(license.id).first();
    assert(current?.status === 'active', 'license_suspended', 'Lisensi ini sedang dinonaktifkan.', 403);
    assert(!current?.expires_at || Date.parse(current.expires_at) > Date.now(), 'license_expired', 'Lisensi sudah kedaluwarsa.', 403);
    throw new LicenseError('device_limit_reached', 'Batas perangkat untuk lisensi ini telah tercapai.', 409);
  }

  await env.DB.prepare('UPDATE licenses SET activated_at = COALESCE(activated_at, ?) WHERE id = ?')
    .bind(now, license.id).run();
  await recordEvent(env.DB, license.id, deviceId, 'activated', now);
  return {
    status: 'active',
    license_id: license.id,
    device_id: deviceId,
    activation_token: signed.token,
    last_verified_at: now,
    expires_at: license.expires_at,
    offline_until: signed.offlineUntil,
  };
}

export async function verifyLicense(request, env) {
  const body = await request.json();
  const deviceId = validateDeviceId(body.device_id);
  const claims = await verifyLicenseToken(body.activation_token, env, { allowExpired: true });
  assert(claims, 'invalid_activation', 'Token aktivasi tidak valid atau telah kedaluwarsa.', 401);
  assert(
    claims.iss === 'gendigital-license-api'
      && claims.aud === (env.PRODUCT_CODE ?? 'smart-inventory')
      && claims.device_id === deviceId
      && typeof claims.license_id === 'string',
    'invalid_activation',
    'Token aktivasi tidak cocok dengan perangkat ini.',
    401,
  );

  const license = await env.DB.prepare(`
    SELECT id, product_code, status, max_devices, expires_at
    FROM licenses WHERE id = ?
  `).bind(claims.license_id).first();
  assert(license, 'invalid_license', 'Lisensi tidak lagi tersedia.', 403);
  assert(license.product_code === (env.PRODUCT_CODE ?? 'smart-inventory'), 'invalid_license', 'Lisensi tidak berlaku untuk produk ini.', 403);
  assert(license.status === 'active', 'license_suspended', 'Lisensi ini sedang dinonaktifkan.', 403);
  assert(!license.expires_at || Date.parse(license.expires_at) > Date.now(), 'license_expired', 'Lisensi sudah kedaluwarsa.', 403);

  const activation = await env.DB.prepare(`
    SELECT id, device_public_key FROM license_activations
    WHERE license_id = ? AND device_id = ? AND status = 'active'
  `).bind(license.id, deviceId).first();
  assert(activation, 'activation_revoked', 'Aktivasi perangkat ini sudah direset oleh administrator.', 403);
  const deviceTimestamp = Date.parse(body.device_timestamp);
  assert(
    Number.isFinite(deviceTimestamp)
      && Math.abs(Date.now() - deviceTimestamp) <= 5 * 60 * 1000
      && await verifyDeviceProof(
        activation.device_public_key,
        body.device_proof,
        `${deviceId}|${body.device_timestamp}|${body.activation_token}`,
        deviceId,
      ),
    'invalid_device_proof',
    'Bukti kepemilikan perangkat tidak valid.',
    401,
  );

  const now = new Date().toISOString();
  const signed = await buildActivationToken(license, deviceId, env);
  await env.DB.prepare('UPDATE license_activations SET last_verified_at = ? WHERE id = ?')
    .bind(now, activation.id).run();
  return {
    status: 'active',
    license_id: license.id,
    device_id: deviceId,
    activation_token: signed.token,
    last_verified_at: now,
    expires_at: license.expires_at,
    offline_until: signed.offlineUntil,
  };
}
