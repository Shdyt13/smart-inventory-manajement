import {
  decryptVaultText,
  encryptVaultText,
  hashPassword,
  randomLicenseKey,
  sha256Hex,
  signAdminSession,
  verifyAdminSession,
  verifyPassword,
} from './crypto.js';
import { LicenseError } from './licenses.js';

const SESSION_SECONDS = 4 * 60 * 60;
const PASSWORD_ITERATIONS_MIN = 100000;

function assert(condition, code, message, status = 400) {
  if (!condition) throw new LicenseError(code, message, status);
}

function defaultOneYearExpiry() {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() + 1);
  return `${date.toISOString().slice(0, 10)}T23:59:59.999Z`;
}

function parseExpiry(value) {
  if (value === null || value === undefined || value === '') return null;
  assert(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value), 'invalid_expiry', 'Tanggal kedaluwarsa harus menggunakan format tanggal yang valid.');
  const parsed = new Date(`${value}T23:59:59.999Z`);
  assert(!Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value, 'invalid_expiry', 'Tanggal kedaluwarsa tidak valid.');
  return parsed.toISOString();
}

function validateMaxDevices(value) {
  const maximum = Number(value);
  assert(Number.isInteger(maximum) && maximum >= 1 && maximum <= 100, 'invalid_device_limit', 'Batas perangkat harus berupa bilangan bulat antara 1 dan 100.');
  return maximum;
}

function validateSemver(value, label) {
  assert(typeof value === 'string' && /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(value), 'invalid_version', `${label} harus mengikuti format versi mayor.minor.patch.`);
  return value;
}

function validateDownloadUrl(value) {
  if (value === null || value === undefined || value === '') return null;
  assert(typeof value === 'string' && value.length <= 2048, 'invalid_download_url', 'URL unduhan terlalu panjang.');
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new LicenseError('invalid_download_url', 'URL unduhan tidak valid.');
  }
  assert(url.protocol === 'https:' && !url.username && !url.password, 'invalid_download_url', 'URL unduhan harus HTTPS tanpa kredensial.');
  return url.toString();
}

function validateReleaseNotes(value) {
  assert(typeof value === 'string' && value.length <= 5000, 'invalid_release_notes', 'Catatan rilis maksimal 5000 karakter.');
  return value.trim();
}

function validateReleaseStatus(value) {
  assert(['draft', 'current', 'retired'].includes(value), 'invalid_release_status', 'Status rilis tidak valid.');
  return value;
}

function validateForceUpdate(value) {
  assert(typeof value === 'boolean', 'invalid_force_update', 'Force update harus berupa nilai boolean.');
  return value ? 1 : 0;
}

async function writeAudit(db, adminId, action, licenseId = null, detail = '') {
  await db.prepare(`
    INSERT INTO admin_audit_log (id, admin_id, action, license_id, occurred_at, detail)
    VALUES (?, ?, ?, ?, ?, ?)
  `).bind(crypto.randomUUID(), adminId, action, licenseId, new Date().toISOString(), detail.slice(0, 300)).run();
}

async function applyLoginRateLimit(request, env) {
  const secret = env.ADMIN_SESSION_SECRET;
  assert(secret && secret.length >= 32, 'admin_service_unavailable', 'Layanan admin belum dikonfigurasi.', 503);
  const address = request.headers.get('CF-Connecting-IP') ?? 'local-development';
  const ipHash = await sha256Hex(`${secret}:${address}`);
  const now = new Date();
  const cutoff = new Date(now.getTime() - 15 * 60 * 1000).toISOString();
  await env.DB.prepare('DELETE FROM admin_login_attempts WHERE attempted_at < ?').bind(cutoff).run();
  const recent = await env.DB.prepare(`
    SELECT COUNT(*) AS attempts FROM admin_login_attempts
    WHERE ip_hash = ? AND attempted_at >= ?
  `).bind(ipHash, cutoff).first();
  assert(Number(recent?.attempts ?? 0) < 8, 'login_rate_limited', 'Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.', 429);
  await env.DB.prepare('INSERT INTO admin_login_attempts (id, ip_hash, attempted_at) VALUES (?, ?, ?)')
    .bind(crypto.randomUUID(), ipHash, now.toISOString()).run();
}

export async function loginAdmin(request, env) {
  const body = await request.json();
  assert(typeof body.username === 'string' && body.username.length <= 48, 'invalid_credentials', 'Nama pengguna atau password tidak valid.', 401);
  assert(typeof body.password === 'string' && body.password.length <= 256, 'invalid_credentials', 'Nama pengguna atau password tidak valid.', 401);
  await applyLoginRateLimit(request, env);

  const admin = await env.DB.prepare(`
    SELECT id, username, password_hash, password_salt, password_iterations, role, status
    FROM admin_users WHERE username = ? COLLATE NOCASE
  `).bind(body.username.trim()).first();
  const passwordValid = admin
    ? await verifyPassword(body.password, admin.password_salt, admin.password_iterations, admin.password_hash)
    : await hashPassword(body.password, '00112233445566778899aabbccddeeff', PASSWORD_ITERATIONS_MIN).then(() => false);
  if (!admin || admin.status !== 'active' || !passwordValid) {
    throw new LicenseError('invalid_credentials', 'Nama pengguna atau password tidak valid.', 401);
  }

  const now = Math.floor(Date.now() / 1000);
  const token = await signAdminSession({
    sub: admin.id,
    username: admin.username,
    role: admin.role,
    iat: now,
    exp: now + SESSION_SECONDS,
  }, env);
  await env.DB.prepare('DELETE FROM admin_login_attempts WHERE ip_hash = ?')
    .bind(await sha256Hex(`${env.ADMIN_SESSION_SECRET}:${request.headers.get('CF-Connecting-IP') ?? 'local-development'}`)).run();
  await writeAudit(env.DB, admin.id, 'admin.login');
  return { token, expires_at: new Date((now + SESSION_SECONDS) * 1000).toISOString(), username: admin.username, role: admin.role };
}

export async function requireAdmin(request, env) {
  const authorization = request.headers.get('Authorization') ?? '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  const claims = await verifyAdminSession(token, env);
  assert(claims && typeof claims.sub === 'string', 'admin_auth_required', 'Sesi admin tidak valid atau telah berakhir.', 401);
  const admin = await env.DB.prepare(`
    SELECT id, username, role, status FROM admin_users
    WHERE id = ? AND status = 'active'
  `).bind(claims.sub).first();
  assert(admin, 'admin_auth_required', 'Akun admin tidak aktif atau sesi telah dicabut.', 401);
  return admin;
}

export async function listLicenses(admin, env) {
  const result = await env.DB.prepare(`
    SELECT
      l.id, l.product_code, l.customer_name, l.status, l.max_devices,
      l.activated_at, l.expires_at, l.created_at, l.license_key_encrypted,
      COALESCE(SUM(CASE WHEN a.status = 'active' THEN 1 ELSE 0 END), 0) AS active_devices
    FROM licenses AS l
    LEFT JOIN license_activations AS a ON a.license_id = l.id
    GROUP BY l.id
    ORDER BY l.created_at DESC
    LIMIT 500
  `).all();
  const licenses = await Promise.all((result.results ?? []).map(async ({ license_key_encrypted, ...row }) => ({
    ...row,
    license_key: await decryptVaultText(license_key_encrypted, env.ADMIN_SESSION_SECRET),
  })));
  return { licenses, admin: { username: admin.username, role: admin.role } };
}

export async function createLicense(request, admin, env) {
  const body = await request.json();
  const customerName = typeof body.customer_name === 'string' ? body.customer_name.trim() : '';
  assert(customerName.length >= 1 && customerName.length <= 160, 'invalid_customer', 'Nama pelanggan wajib diisi (maksimal 160 karakter).');
  const maxDevices = validateMaxDevices(body.max_devices ?? 1);
  const expiresAt = (body.expires_at === null || body.expires_at === undefined || body.expires_at === '')
    ? defaultOneYearExpiry()
    : parseExpiry(body.expires_at);
  const licenseKey = randomLicenseKey();
  const licenseId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const encryptedKey = await encryptVaultText(licenseKey, env.ADMIN_SESSION_SECRET);
  await env.DB.prepare(`
    INSERT INTO licenses (id, license_key_hash, license_key_encrypted, product_code, customer_name, status, max_devices, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?)
  `).bind(
    licenseId,
    await sha256Hex(licenseKey),
    encryptedKey,
    env.PRODUCT_CODE ?? 'smart-inventory',
    customerName,
    maxDevices,
    expiresAt,
    createdAt,
  ).run();
  await writeAudit(env.DB, admin.id, 'license.created', licenseId, `max_devices=${maxDevices}`);
  return {
    license: {
      id: licenseId,
      customer_name: customerName,
      status: 'active',
      max_devices: maxDevices,
      expires_at: expiresAt,
      created_at: createdAt,
      license_key: licenseKey,
    },
    license_key: licenseKey,
  };
}

export async function regenerateLicenseKey(licenseId, admin, env) {
  const license = await env.DB.prepare('SELECT id FROM licenses WHERE id = ?').bind(licenseId).first();
  assert(license, 'license_not_found', 'Lisensi tidak ditemukan.', 404);
  const licenseKey = randomLicenseKey();
  const encryptedKey = await encryptVaultText(licenseKey, env.ADMIN_SESSION_SECRET);
  await env.DB.prepare('UPDATE licenses SET license_key_hash = ?, license_key_encrypted = ? WHERE id = ?')
    .bind(await sha256Hex(licenseKey), encryptedKey, licenseId).run();
  await writeAudit(env.DB, admin.id, 'license.key_regenerated', licenseId);
  return { license_key: licenseKey };
}

export async function updateLicense(request, licenseId, admin, env) {
  const body = await request.json();
  const status = body.status;
  assert(status === undefined || ['active', 'suspended'].includes(status), 'invalid_status', 'Status lisensi tidak valid.');
  const license = await env.DB.prepare('SELECT id, max_devices, status FROM licenses WHERE id = ?').bind(licenseId).first();
  assert(license, 'license_not_found', 'Lisensi tidak ditemukan.', 404);
  const maxDevices = body.max_devices === undefined ? license.max_devices : validateMaxDevices(body.max_devices);
  const expiresAt = body.expires_at === undefined ? undefined : parseExpiry(body.expires_at);
  const active = await env.DB.prepare(`
    SELECT COUNT(*) AS count FROM license_activations WHERE license_id = ? AND status = 'active'
  `).bind(licenseId).first();
  assert(maxDevices >= Number(active?.count ?? 0), 'device_limit_in_use', 'Batas perangkat tidak boleh lebih rendah dari jumlah perangkat aktif. Reset perangkat terlebih dahulu.');

  const nextStatus = status ?? license.status;
  const nextExpiry = expiresAt === undefined ? null : expiresAt;
  if (expiresAt === undefined) {
    await env.DB.prepare('UPDATE licenses SET status = ?, max_devices = ? WHERE id = ?')
      .bind(nextStatus, maxDevices, licenseId).run();
  } else {
    await env.DB.prepare('UPDATE licenses SET status = ?, max_devices = ?, expires_at = ? WHERE id = ?')
      .bind(nextStatus, maxDevices, nextExpiry, licenseId).run();
  }
  await writeAudit(env.DB, admin.id, 'license.updated', licenseId, `status=${nextStatus}; max_devices=${maxDevices}`);
  return { updated: true };
}

export async function resetLicenseDevices(licenseId, admin, env) {
  const license = await env.DB.prepare('SELECT id FROM licenses WHERE id = ?').bind(licenseId).first();
  assert(license, 'license_not_found', 'Lisensi tidak ditemukan.', 404);
  const activeDevices = await env.DB.prepare(`
    SELECT device_id FROM license_activations WHERE license_id = ? AND status = 'active'
  `).bind(licenseId).all();
  const now = new Date().toISOString();
  await env.DB.prepare(`
    UPDATE license_activations SET status = 'reset'
    WHERE license_id = ? AND status = 'active'
  `).bind(licenseId).run();
  for (const activation of activeDevices.results ?? []) {
    await env.DB.prepare(`
      INSERT INTO license_activation_events (id, license_id, device_id, event_type, occurred_at, detail)
      VALUES (?, ?, ?, 'reset', ?, 'Reset oleh administrator')
    `).bind(crypto.randomUUID(), licenseId, activation.device_id, now).run();
  }
  await writeAudit(env.DB, admin.id, 'license.devices_reset', licenseId, `devices=${activeDevices.results?.length ?? 0}`);
  return { reset_devices: activeDevices.results?.length ?? 0 };
}

export async function resetLicenseDevice(licenseId, activationId, admin, env) {
  const activation = await env.DB.prepare(`
    SELECT id, device_id, status FROM license_activations
    WHERE id = ? AND license_id = ?
  `).bind(activationId, licenseId).first();
  assert(activation, 'activation_not_found', 'Aktivasi perangkat tidak ditemukan.', 404);
  if (activation.status !== 'active') return { reset: false };
  const now = new Date().toISOString();
  await env.DB.prepare(`
    UPDATE license_activations SET status = 'reset'
    WHERE id = ? AND license_id = ? AND status = 'active'
  `).bind(activationId, licenseId).run();
  await env.DB.prepare(`
    INSERT INTO license_activation_events (id, license_id, device_id, event_type, occurred_at, detail)
    VALUES (?, ?, ?, 'reset', ?, 'Reset perangkat oleh administrator')
  `).bind(crypto.randomUUID(), licenseId, activation.device_id, now).run();
  await writeAudit(env.DB, admin.id, 'license.device_reset', licenseId, `activation=${activationId}`);
  return { reset: true };
}

export async function listActivationHistory(licenseId, admin, env) {
  const license = await env.DB.prepare('SELECT id FROM licenses WHERE id = ?').bind(licenseId).first();
  assert(license, 'license_not_found', 'Lisensi tidak ditemukan.', 404);
  const result = await env.DB.prepare(`
    SELECT id, device_id, device_label, activated_at, last_verified_at, status
    FROM license_activations WHERE license_id = ?
    ORDER BY activated_at DESC LIMIT 100
  `).bind(licenseId).all();
  const events = await env.DB.prepare(`
    SELECT device_id, event_type, occurred_at, detail
    FROM license_activation_events WHERE license_id = ?
    ORDER BY occurred_at DESC LIMIT 200
  `).bind(licenseId).all();
  return { activations: result.results ?? [], events: events.results ?? [] };
}

export async function listProductVersions(env) {
  const result = await env.DB.prepare(`
    SELECT id, product_code, version, minimum_version, release_notes, download_url,
      force_update, status, created_at, updated_at
    FROM product_versions
    ORDER BY created_at DESC LIMIT 200
  `).all();
  return { versions: result.results ?? [] };
}

export async function getLatestProductVersion(env) {
  const productCode = env.PRODUCT_CODE ?? 'smart-inventory';
  const latest = await env.DB.prepare(`
    SELECT version, minimum_version, release_notes, download_url, force_update, updated_at
    FROM product_versions
    WHERE product_code = ? AND status = 'current'
    ORDER BY updated_at DESC
    LIMIT 1
  `).bind(productCode).first();
  if (!latest) return { product_code: productCode, release: null };
  return {
    product_code: productCode,
    release: {
      version: latest.version,
      minimum_version: latest.minimum_version,
      release_notes: latest.release_notes,
      download_url: latest.download_url,
      force_update: Boolean(latest.force_update),
      updated_at: latest.updated_at,
    },
  };
}

export async function createProductVersion(request, admin, env) {
  const body = await request.json();
  const version = validateSemver(body.version, 'Versi');
  const minimumVersion = validateSemver(body.minimum_version ?? version, 'Versi minimum');
  const releaseNotes = validateReleaseNotes(body.release_notes ?? '');
  const downloadUrl = validateDownloadUrl(body.download_url);
  const forceUpdate = validateForceUpdate(body.force_update ?? false);
  const status = validateReleaseStatus(body.status ?? 'draft');
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const statements = [];
  if (status === 'current') {
    statements.push(env.DB.prepare(`
      UPDATE product_versions SET status = 'retired', updated_at = ?
      WHERE product_code = ? AND status = 'current'
    `).bind(now, env.PRODUCT_CODE ?? 'smart-inventory'));
  }
  statements.push(env.DB.prepare(`
    INSERT INTO product_versions (
      id, product_code, version, minimum_version, release_notes, download_url,
      force_update, status, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    id,
    env.PRODUCT_CODE ?? 'smart-inventory',
    version,
    minimumVersion,
    releaseNotes,
    downloadUrl,
    forceUpdate,
    status,
    admin.id,
    now,
    now,
  ));
  try {
    await env.DB.batch(statements);
  } catch (error) {
    if (String(error?.message ?? '').includes('UNIQUE constraint failed')) {
      throw new LicenseError('version_exists', 'Versi ini sudah terdaftar untuk produk tersebut.', 409);
    }
    throw error;
  }
  await writeAudit(env.DB, admin.id, 'product_version.created', null, `version=${version}; status=${status}`);
  return { id, version, status };
}

export async function updateProductVersion(request, versionId, admin, env) {
  const body = await request.json();
  const existing = await env.DB.prepare(`
    SELECT id, product_code, version, minimum_version, release_notes, download_url,
      force_update, status
    FROM product_versions WHERE id = ?
  `).bind(versionId).first();
  assert(existing, 'product_version_not_found', 'Versi produk tidak ditemukan.', 404);
  const minimumVersion = body.minimum_version === undefined
    ? existing.minimum_version
    : validateSemver(body.minimum_version, 'Versi minimum');
  const releaseNotes = body.release_notes === undefined
    ? existing.release_notes
    : validateReleaseNotes(body.release_notes);
  const downloadUrl = body.download_url === undefined
    ? existing.download_url
    : validateDownloadUrl(body.download_url);
  const forceUpdate = body.force_update === undefined
    ? existing.force_update
    : validateForceUpdate(body.force_update);
  const status = body.status === undefined ? existing.status : validateReleaseStatus(body.status);
  const now = new Date().toISOString();
  const statements = [];
  if (status === 'current') {
    statements.push(env.DB.prepare(`
      UPDATE product_versions SET status = 'retired', updated_at = ?
      WHERE product_code = ? AND status = 'current' AND id != ?
    `).bind(now, existing.product_code, existing.id));
  }
  statements.push(env.DB.prepare(`
    UPDATE product_versions
    SET minimum_version = ?, release_notes = ?, download_url = ?, force_update = ?,
      status = ?, updated_at = ?
    WHERE id = ?
  `).bind(minimumVersion, releaseNotes, downloadUrl, forceUpdate, status, now, versionId));
  await env.DB.batch(statements);
  await writeAudit(env.DB, admin.id, 'product_version.updated', null, `version=${existing.version}; status=${status}`);
  return { updated: true };
}
