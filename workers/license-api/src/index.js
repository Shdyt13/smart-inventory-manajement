import {
  createLicense,
  createProductVersion,
  getLatestProductVersion,
  listActivationHistory,
  listLicenses,
  listProductVersions,
  loginAdmin,
  regenerateLicenseKey,
  requireAdmin,
  resetLicenseDevice,
  resetLicenseDevices,
  updateLicense,
  updateProductVersion,
} from './admin.js';
import { activateLicense, LicenseError, verifyLicense } from './licenses.js';

const API_PREFIX = '/api/v1';
const MAX_BODY_BYTES = 16 * 1024;

function jsonResponse(payload, status = 200, headers = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });
}

function allowedOrigins(env) {
  return (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return {};
  if (!allowedOrigins(env).includes(origin)) return null;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

async function validateJsonBody(request) {
  if (!['POST', 'PATCH', 'PUT'].includes(request.method)) return;
  const contentType = request.headers.get('Content-Type') ?? '';
  if (!contentType.toLowerCase().startsWith('application/json')) {
    throw new LicenseError('json_required', 'Permintaan harus menggunakan application/json.', 415);
  }
  const contentLength = Number(request.headers.get('Content-Length') ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    throw new LicenseError('request_too_large', 'Ukuran permintaan melebihi batas.', 413);
  }
  let body;
  try {
    const raw = await request.clone().text();
    if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
      throw new LicenseError('request_too_large', 'Ukuran permintaan melebihi batas.', 413);
    }
    body = JSON.parse(raw);
  } catch (error) {
    if (error instanceof LicenseError) throw error;
    throw new LicenseError('invalid_json', 'Format JSON tidak valid.');
  }
  if (!body || Array.isArray(body) || typeof body !== 'object') {
    throw new LicenseError('invalid_json', 'Isi JSON harus berupa objek.');
  }
}

async function routeRequest(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });

  if (path === `${API_PREFIX}/health` && request.method === 'GET') {
    await env.DB.prepare('SELECT 1 AS ok').first();
    return jsonResponse({ status: 'ok', product_code: env.PRODUCT_CODE ?? 'smart-inventory' });
  }
  if (path === `${API_PREFIX}/product-versions/latest` && request.method === 'GET') {
    return jsonResponse(await getLatestProductVersion(env));
  }
  if (path === `${API_PREFIX}/licenses/activate` && request.method === 'POST') {
    return jsonResponse(await activateLicense(request, env));
  }
  if (path === `${API_PREFIX}/licenses/verify` && request.method === 'POST') {
    return jsonResponse(await verifyLicense(request, env));
  }
  if (path === `${API_PREFIX}/admin/login` && request.method === 'POST') {
    return jsonResponse(await loginAdmin(request, env));
  }
  if (!path.startsWith(`${API_PREFIX}/admin/`)) {
    return jsonResponse({ error: { code: 'not_found', message: 'Endpoint tidak ditemukan.' } }, 404);
  }

  const admin = await requireAdmin(request, env);
  if (path === `${API_PREFIX}/admin/licenses` && request.method === 'GET') {
    return jsonResponse(await listLicenses(admin, env));
  }
  if (path === `${API_PREFIX}/admin/licenses` && request.method === 'POST') {
    return jsonResponse(await createLicense(request, admin, env), 201);
  }
  if (path === `${API_PREFIX}/admin/product-versions` && request.method === 'GET') {
    return jsonResponse(await listProductVersions(env));
  }
  if (path === `${API_PREFIX}/admin/product-versions` && request.method === 'POST') {
    return jsonResponse(await createProductVersion(request, admin, env), 201);
  }
  const versionMatch = path.match(/^\/api\/v1\/admin\/product-versions\/([0-9a-f-]{36})$/i);
  if (versionMatch && request.method === 'PATCH') {
    return jsonResponse(await updateProductVersion(request, versionMatch[1], admin, env));
  }

  const licenseMatch = path.match(/^\/api\/v1\/admin\/licenses\/([0-9a-f-]{36})(?:\/(reset-devices|regenerate-key|activations|devices\/[0-9a-f-]{36}\/reset))?$/i);
  if (!licenseMatch) {
    return jsonResponse({ error: { code: 'not_found', message: 'Endpoint tidak ditemukan.' } }, 404);
  }
  const [, licenseId, action] = licenseMatch;
  if (!action && request.method === 'PATCH') {
    return jsonResponse(await updateLicense(request, licenseId, admin, env));
  }
  if (action === 'reset-devices' && request.method === 'POST') {
    return jsonResponse(await resetLicenseDevices(licenseId, admin, env));
  }
  if (action === 'regenerate-key' && request.method === 'POST') {
    return jsonResponse(await regenerateLicenseKey(licenseId, admin, env));
  }
  const deviceReset = action?.match(/^devices\/([0-9a-f-]{36})\/reset$/i);
  if (deviceReset && request.method === 'POST') {
    return jsonResponse(await resetLicenseDevice(licenseId, deviceReset[1], admin, env));
  }
  if (action === 'activations' && request.method === 'GET') {
    return jsonResponse(await listActivationHistory(licenseId, admin, env));
  }
  return jsonResponse({ error: { code: 'not_found', message: 'Endpoint tidak ditemukan.' } }, 404);
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    if (cors === null) {
      return jsonResponse({ error: { code: 'origin_not_allowed', message: 'Origin tidak diizinkan.' } }, 403);
    }
    try {
      await validateJsonBody(request);
      const response = await routeRequest(request, env);
      const headers = new Headers(response.headers);
      for (const [key, value] of Object.entries(cors ?? {})) headers.set(key, value);
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    } catch (error) {
      if (error instanceof LicenseError) {
        return jsonResponse({ error: { code: error.code, message: error.message } }, error.status, cors ?? {});
      }
      console.error('License API request failed:', error);
      return jsonResponse({
        error: {
          code: 'internal_error',
          message: 'Layanan lisensi mengalami gangguan. Coba kembali beberapa saat lagi.',
        },
      }, 500, cors ?? {});
    }
  },
};
