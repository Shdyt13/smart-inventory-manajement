import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';

const apiBase = (process.env.LICENSE_API_TEST_URL ?? 'http://127.0.0.1:8787/api/v1').replace(/\/+$/, '');
const parsedBase = new URL(apiBase);
assert(['localhost', '127.0.0.1', '::1'].includes(parsedBase.hostname), 'Smoke test hanya boleh dijalankan pada Worker lokal.');
const username = process.env.LICENSE_API_TEST_USERNAME;
const password = process.env.LICENSE_API_TEST_PASSWORD;
assert(username && password, 'Atur LICENSE_API_TEST_USERNAME dan LICENSE_API_TEST_PASSWORD.');

async function request(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

function bytesToBase64(bytes) {
  return Buffer.from(bytes).toString('base64');
}

function bytesToBase64Url(bytes) {
  return Buffer.from(bytes).toString('base64url');
}

async function createDevice() {
  const keys = await webcrypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign', 'verify'],
  );
  const publicKey = bytesToBase64(await webcrypto.subtle.exportKey('spki', keys.publicKey));
  const deviceId = createHash('sha256').update(publicKey).digest('hex');
  return {
    deviceId,
    publicKey,
    async sign(message) {
      return bytesToBase64Url(await webcrypto.subtle.sign(
        { name: 'ECDSA', hash: 'SHA-256' },
        keys.privateKey,
        new TextEncoder().encode(message),
      ));
    },
  };
}

const health = await request('/health');
assert.equal(health.status, 200, 'Worker health check harus berhasil.');
const login = await request('/admin/login', { method: 'POST', body: { username, password } });
assert.equal(login.status, 200, 'Login admin harus berhasil.');
const token = login.body.token;
const allowedPreflight = await fetch(`${apiBase}/licenses/activate`, {
  method: 'OPTIONS',
  headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'POST' },
});
assert.equal(allowedPreflight.status, 204, 'CORS preflight untuk origin aplikasi lokal harus diizinkan.');
assert.equal(allowedPreflight.headers.get('Access-Control-Allow-Origin'), 'http://localhost:5173');
const deniedOrigin = await fetch(`${apiBase}/health`, { headers: { Origin: 'https://untrusted.invalid' } });
assert.equal(deniedOrigin.status, 403, 'Origin yang tidak diizinkan harus ditolak.');

const smokeVersion = `0.5.0-smoke-${Date.now()}`;
const firstVersion = await request('/admin/product-versions', {
  method: 'POST',
  token,
  body: {
    version: smokeVersion,
    minimum_version: '0.4.0',
    release_notes: 'Local worker smoke test',
    download_url: null,
    force_update: false,
    status: 'current',
  },
});
assert.equal(firstVersion.status, 201, 'Admin harus dapat mencatat versi produk.');
const duplicateVersion = await request('/admin/product-versions', {
  method: 'POST',
  token,
  body: {
    version: smokeVersion,
    minimum_version: '0.4.0',
    release_notes: '',
    download_url: null,
    force_update: false,
    status: 'draft',
  },
});
assert.equal(duplicateVersion.status, 409, 'Versi produk duplikat harus ditolak.');

const created = await request('/admin/licenses', {
  method: 'POST',
  token,
  body: {
    customer_name: `Smoke test ${new Date().toISOString()}`,
    max_devices: 1,
    expires_at: null,
  },
});
assert.equal(created.status, 201, 'Admin harus dapat membuat lisensi.');
const { id: licenseId } = created.body.license;
const licenseKey = created.body.license_key;

const device = await createDevice();
const keyHash = createHash('sha256').update(licenseKey).digest('hex');
const activated = await request('/licenses/activate', {
  method: 'POST',
  body: {
    license_key: licenseKey,
    device_id: device.deviceId,
    device_public_key: device.publicKey,
    device_proof: await device.sign(`${keyHash}|${device.deviceId}`),
    device_label: 'Automated local test',
  },
});
assert.equal(activated.status, 200, 'Lisensi harus dapat diaktifkan pada perangkat pertama.');
assert.equal(activated.body.status, 'active');

async function verifyOnServer(activeToken = activated.body.activation_token) {
  const timestamp = new Date().toISOString();
  return request('/licenses/verify', {
    method: 'POST',
    body: {
      device_id: device.deviceId,
      activation_token: activeToken,
      device_timestamp: timestamp,
      device_proof: await device.sign(`${device.deviceId}|${timestamp}|${activeToken}`),
    },
  });
}

const verified = await verifyOnServer();
assert.equal(verified.status, 200, 'Token bertanda tangan dan bukti perangkat harus lolos verifikasi online.');

const activationHistory = await request(`/admin/licenses/${licenseId}/activations`, { token });
const activationId = activationHistory.body.activations[0].id;
const resetSingle = await request(`/admin/licenses/${licenseId}/devices/${activationId}/reset`, {
  method: 'POST',
  token,
  body: {},
});
assert.equal(resetSingle.status, 200, 'Admin harus dapat mereset satu perangkat.');
assert.equal((await verifyOnServer(verified.body.activation_token)).body.error.code, 'activation_revoked');
const reactivatedDevice = await request('/licenses/activate', {
  method: 'POST',
  body: {
    license_key: licenseKey,
    device_id: device.deviceId,
    device_public_key: device.publicKey,
    device_proof: await device.sign(`${keyHash}|${device.deviceId}`),
    device_label: 'Automated local test',
  },
});
assert.equal(reactivatedDevice.status, 200, 'Perangkat yang sama dapat diaktivasi ulang setelah reset.');

const secondDevice = await createDevice();
const secondActivation = await request('/licenses/activate', {
  method: 'POST',
  body: {
    license_key: licenseKey,
    device_id: secondDevice.deviceId,
    device_public_key: secondDevice.publicKey,
    device_proof: await secondDevice.sign(`${keyHash}|${secondDevice.deviceId}`),
  },
});
assert.equal(secondActivation.status, 409, 'Lisensi satu perangkat harus menolak aktivasi kedua.');
assert.equal(secondActivation.body.error.code, 'device_limit_reached');

const suspended = await request(`/admin/licenses/${licenseId}`, {
  method: 'PATCH',
  token,
  body: { status: 'suspended' },
});
assert.equal(suspended.status, 200);
assert.equal((await verifyOnServer(verified.body.activation_token)).body.error.code, 'license_suspended');

const reactivated = await request(`/admin/licenses/${licenseId}`, {
  method: 'PATCH',
  token,
  body: { status: 'active' },
});
assert.equal(reactivated.status, 200);
const reset = await request(`/admin/licenses/${licenseId}/reset-devices`, { method: 'POST', token, body: {} });
assert.equal(reset.status, 200);
assert.equal(reset.body.reset_devices, 1);
assert.equal((await verifyOnServer(verified.body.activation_token)).body.error.code, 'activation_revoked');

const history = await request(`/admin/licenses/${licenseId}/activations`, { token });
assert.equal(history.status, 200);
assert(history.body.events.some((event) => event.event_type === 'activated'));
assert(history.body.events.some((event) => event.event_type === 'reset'));
const releases = await request('/admin/product-versions', { token });
assert.equal(releases.status, 200);
assert(releases.body.versions.some((version) => version.id === firstVersion.body.id));
const latestRelease = await request('/product-versions/latest');
assert.equal(latestRelease.status, 200, 'Endpoint publik versi terbaru harus dapat diakses.');
assert.equal(latestRelease.body.release?.version, firstVersion.body.version, 'Versi terbaru publik harus sesuai rilis aktif.');

console.log('License API smoke test passed: CORS, admin login, product releases, public latest release, license creation, device binding/limit, signed online verification, suspension and device resets.');
