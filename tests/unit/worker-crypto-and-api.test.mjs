import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  randomHex,
  randomLicenseKey,
  sha256Hex,
  signAdminSession,
  signLicenseToken,
  verifyAdminSession,
  verifyLicenseToken,
  verifyPassword,
} from '../../workers/license-api/src/crypto.js';
import worker from '../../workers/license-api/src/index.js';

async function generateSigningKeyPairBase64() {
  const pair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  );
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey));
  return {
    privateKey: Buffer.from(pkcs8).toString('base64'),
    publicKey: Buffer.from(spki).toString('base64'),
  };
}

function createMockEnv(overrides = {}) {
  const latestRelease = overrides.latestRelease ?? {
    version: '1.1.0',
    minimum_version: '1.0.0',
    release_notes: 'Perbaikan performa dan ekspor laporan.',
    download_url: 'https://gendigital.id/releases/1.1.0',
    force_update: 0,
    updated_at: '2026-12-15T00:00:00.000Z',
  };
  return {
    PRODUCT_CODE: 'smart-inventory',
    ALLOWED_ORIGINS: 'https://inventory.gendigital.id,http://localhost:5173',
    ADMIN_SESSION_SECRET: 'test-admin-session-secret-with-at-least-32-chars',
    DB: {
      prepare(sql) {
        return {
          bind() {
            return this;
          },
          async first() {
            if (sql.includes('SELECT 1 AS ok')) return { ok: 1 };
            if (sql.includes('FROM product_versions')) return latestRelease;
            return null;
          },
          async all() {
            return { results: [] };
          },
          async run() {
            return { success: true };
          },
        };
      },
    },
    ...overrides,
  };
}

test('randomLicenseKey menghasilkan format lisensi GENDIG yang singkat dan valid', () => {
  const key = randomLicenseKey();
  assert.match(key, /^GENDIG-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
});

test('PBKDF2 hashPassword dan verifyPassword memvalidasi password dengan aman', async () => {
  const salt = randomHex(16);
  const hash = await hashPassword('Rahasia-Admin-2026!', salt, 10000);
  assert.equal(await verifyPassword('Rahasia-Admin-2026!', salt, 10000, hash), true);
  assert.equal(await verifyPassword('Password-Salah', salt, 10000, hash), false);
});

test('ES256 license token menolak manipulasi payload dan token kedaluwarsa', async () => {
  const { privateKey, publicKey } = await generateSigningKeyPairBase64();
  const env = {
    LICENSE_SIGNING_PRIVATE_KEY: privateKey,
    LICENSE_SIGNING_PUBLIC_KEY: publicKey,
  };
  const now = Math.floor(Date.now() / 1000);
  const token = await signLicenseToken({
    iss: 'gendigital-license-api',
    aud: 'smart-inventory',
    license_id: 'lic-1',
    device_id: await sha256Hex('device-pub-key'),
    status: 'active',
    exp: now + 3600,
  }, env);

  const verified = await verifyLicenseToken(token, env);
  assert.equal(verified?.license_id, 'lic-1');

  const [header, payload, signature] = token.split('.');
  const tamperedPayload = Buffer.from(JSON.stringify({
    iss: 'gendigital-license-api',
    aud: 'smart-inventory',
    license_id: 'lic-hacked',
    status: 'active',
    exp: now + 999999,
  })).toString('base64url');
  assert.equal(await verifyLicenseToken(`${header}.${tamperedPayload}.${signature}`, env), null);

  const expiredToken = await signLicenseToken({
    license_id: 'lic-2',
    exp: now - 10,
  }, env);
  assert.equal(await verifyLicenseToken(expiredToken, env), null);
  assert.equal((await verifyLicenseToken(expiredToken, env, { allowExpired: true }))?.license_id, 'lic-2');
});

test('HMAC admin session token menolak manipulasi dan kedaluwarsa', async () => {
  const env = { ADMIN_SESSION_SECRET: 'super-secret-admin-key-minimum-32-characters' };
  const now = Math.floor(Date.now() / 1000);
  const token = await signAdminSession({ sub: 'admin-1', username: 'admin', exp: now + 600 }, env);
  const claims = await verifyAdminSession(token, env);
  assert.equal(claims?.sub, 'admin-1');

  assert.equal(await verifyAdminSession(`${token}x`, env), null);
  const expired = await signAdminSession({ sub: 'admin-1', exp: now - 5 }, env);
  assert.equal(await verifyAdminSession(expired, env), null);
});

test('Worker API menegakkan CORS, validasi JSON, batas ukuran body, autentikasi admin, dan endpoint versi publik', async () => {
  const env = createMockEnv();

  const blockedOrigin = await worker.fetch(new Request('https://api.example.com/api/v1/health', {
    headers: { Origin: 'https://evil.example.com' },
  }), env);
  assert.equal(blockedOrigin.status, 403);
  assert.equal((await blockedOrigin.json()).error.code, 'origin_not_allowed');

  const allowedOrigin = await worker.fetch(new Request('https://api.example.com/api/v1/health', {
    headers: { Origin: 'https://inventory.gendigital.id' },
  }), env);
  assert.equal(allowedOrigin.status, 200);
  assert.equal(allowedOrigin.headers.get('Access-Control-Allow-Origin'), 'https://inventory.gendigital.id');
  assert.equal(allowedOrigin.headers.get('X-Content-Type-Options'), 'nosniff');

  const nonJson = await worker.fetch(new Request('https://api.example.com/api/v1/licenses/activate', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: 'hello',
  }), env);
  assert.equal(nonJson.status, 415);

  const oversized = await worker.fetch(new Request('https://api.example.com/api/v1/licenses/activate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: 'a'.repeat(20 * 1024) }),
  }), env);
  assert.equal(oversized.status, 413);

  const unauthAdmin = await worker.fetch(new Request('https://api.example.com/api/v1/admin/licenses'), env);
  assert.equal(unauthAdmin.status, 401);

  const latestVersion = await worker.fetch(new Request('https://api.example.com/api/v1/product-versions/latest', {
    headers: { Origin: 'https://inventory.gendigital.id' },
  }), env);
  assert.equal(latestVersion.status, 200);
  const latestPayload = await latestVersion.json();
  assert.equal(latestPayload.release.version, '1.1.0');
  assert.equal(latestPayload.release.force_update, false);
  assert.equal('created_by' in latestPayload.release, false);
});
