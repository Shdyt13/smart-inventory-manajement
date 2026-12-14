const encoder = new TextEncoder();

function bytesToBase64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64ToBytes(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

export async function verifyDeviceProof(publicKeyValue, signatureValue, message, expectedDeviceId) {
  try {
    if (typeof publicKeyValue !== 'string' || publicKeyValue.length > 1024) return false;
    if (await sha256Hex(publicKeyValue) !== expectedDeviceId) return false;
    const publicKey = await crypto.subtle.importKey(
      'spki',
      base64ToBytes(publicKeyValue),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    return await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey,
      base64ToBytes(signatureValue),
      encoder.encode(message),
    );
  } catch {
    return false;
  }
}

function hexToBytes(value) {
  if (!/^(?:[a-f0-9]{2})+$/i.test(value)) throw new Error('Invalid hexadecimal value.');
  return Uint8Array.from(value.match(/.{2}/g), (part) => parseInt(part, 16));
}

function bytesToHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return bytesToHex(new Uint8Array(digest));
}

export async function hashPassword(password, saltHex, iterations) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits({
    name: 'PBKDF2',
    salt: hexToBytes(saltHex),
    iterations,
    hash: 'SHA-256',
  }, material, 256);
  return bytesToHex(new Uint8Array(derived));
}

function constantTimeEqual(left, right) {
  const a = encoder.encode(left);
  const b = encoder.encode(right);
  let difference = a.length ^ b.length;
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  }
  return difference === 0;
}

export async function verifyPassword(password, salt, iterations, expectedHash) {
  const actualHash = await hashPassword(password, salt, iterations);
  return constantTimeEqual(actualHash, expectedHash);
}

export async function signLicenseToken(claims, env) {
  if (!env.LICENSE_SIGNING_PRIVATE_KEY) throw new Error('License signing private key is not configured.');
  const privateKey = await crypto.subtle.importKey(
    'pkcs8',
    base64ToBytes(env.LICENSE_SIGNING_PRIVATE_KEY),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const header = bytesToBase64Url(encoder.encode(JSON.stringify({ alg: 'ES256', typ: 'JWT' })));
  const payload = bytesToBase64Url(encoder.encode(JSON.stringify(claims)));
  const content = `${header}.${payload}`;
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privateKey,
    encoder.encode(content),
  );
  return `${content}.${bytesToBase64Url(new Uint8Array(signature))}`;
}

export async function verifyLicenseToken(token, env, { allowExpired = false } = {}) {
  try {
    if (!env.LICENSE_SIGNING_PUBLIC_KEY || typeof token !== 'string' || token.length > 4096) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const header = JSON.parse(new TextDecoder().decode(base64ToBytes(parts[0])));
    const claims = JSON.parse(new TextDecoder().decode(base64ToBytes(parts[1])));
    if (header.alg !== 'ES256' || header.typ !== 'JWT') return null;
    const publicKey = await crypto.subtle.importKey(
      'spki',
      base64ToBytes(env.LICENSE_SIGNING_PUBLIC_KEY),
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
    if (!valid || !Number.isInteger(claims.exp)) return null;
    if (!allowExpired && claims.exp <= Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch {
    return null;
  }
}

export async function signAdminSession(claims, env) {
  const secret = env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('Admin session secret is not configured.');
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const header = bytesToBase64Url(encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payload = bytesToBase64Url(encoder.encode(JSON.stringify(claims)));
  const content = `${header}.${payload}`;
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(content));
  return `${content}.${bytesToBase64Url(new Uint8Array(signature))}`;
}

export async function verifyAdminSession(token, env) {
  try {
    const secret = env.ADMIN_SESSION_SECRET;
    if (!secret || secret.length < 32 || typeof token !== 'string' || token.length > 4096) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const header = JSON.parse(new TextDecoder().decode(base64ToBytes(parts[0])));
    const claims = JSON.parse(new TextDecoder().decode(base64ToBytes(parts[1])));
    if (header.alg !== 'HS256' || header.typ !== 'JWT') return null;
    const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const valid = await crypto.subtle.verify('HMAC', key, base64ToBytes(parts[2]), encoder.encode(`${parts[0]}.${parts[1]}`));
    if (!valid || !Number.isInteger(claims.exp) || claims.exp <= Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch {
    return null;
  }
}

export function randomHex(byteLength) {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  return bytesToHex(bytes);
}

export function randomLicenseKey() {
  const value = randomHex(24).toUpperCase();
  return `GDI-SI-${value.match(/.{8}/g).join('-')}`;
}
