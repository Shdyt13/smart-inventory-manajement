import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import JSZip from 'jszip';

const ENCRYPTED_MAGIC = new Uint8Array([71, 68, 73, 78, 86, 69, 78, 67]);

function sanitizeCsvCell(value) {
  if (typeof value === 'string' && /^[\u0000-\u0020]*[=+\-@]/.test(value)) {
    return `'${value}`;
  }
  return String(value ?? '');
}

async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function encryptArchive(plainBytes, password, iterations = 10000) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  );
  const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plainBytes));
  const combined = new Uint8Array(ENCRYPTED_MAGIC.length + salt.length + iv.length + encrypted.length);
  combined.set(ENCRYPTED_MAGIC, 0);
  combined.set(salt, ENCRYPTED_MAGIC.length);
  combined.set(iv, ENCRYPTED_MAGIC.length + salt.length);
  combined.set(encrypted, ENCRYPTED_MAGIC.length + salt.length + iv.length);
  return combined;
}

async function decryptArchive(encryptedBytes, password, iterations = 10000) {
  const salt = encryptedBytes.slice(8, 24);
  const iv = encryptedBytes.slice(24, 36);
  const ciphertext = encryptedBytes.slice(36);
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext));
}

test('Mitigasi CSV Formula Injection menetralkan payload berbahaya', () => {
  const dangerous = ['=CMD|"/C calc"!A0', '+SUM(A1:A2)', '-1+1', '@SUM(1,2)', '  =1+1'];
  for (const input of dangerous) {
    const escaped = sanitizeCsvCell(input);
    assert.equal(escaped.startsWith("'"), true, `Payload "${input}" harus diawali apostrof`);
  }
  assert.equal(sanitizeCsvCell('Kopi Arabika 250g'), 'Kopi Arabika 250g');
});

test('Arsip backup ZIP terenkripsi AES-256-GCM lulus round-trip, menolak password salah dan ZIP rusak', async () => {
  const zip = new JSZip();
  const csv = Papa.unparse({
    fields: ['id', 'sku', 'name', 'current_stock'],
    data: [['p-1', 'SKU-001', sanitizeCsvCell('=Beras 5kg'), '25']],
  }, { newline: '\r\n' });
  const csvBytes = new TextEncoder().encode(csv);
  const checksum = await sha256Hex(csvBytes);

  zip.file('products.csv', csv);
  zip.file('manifest.json', JSON.stringify({
    format_version: '1.1',
    files: { 'products.csv': { sha256: checksum, records: 1 } },
  }));

  const zipBytes = await zip.generateAsync({ type: 'uint8array' });
  const encrypted = await encryptArchive(zipBytes, 'PasswordBackupKu#2026');

  const decrypted = await decryptArchive(encrypted, 'PasswordBackupKu#2026');
  const loaded = await JSZip.loadAsync(decrypted);
  const restoredCsv = await loaded.file('products.csv').async('string');
  assert.equal(await sha256Hex(new TextEncoder().encode(restoredCsv)), checksum);

  await assert.rejects(
    () => decryptArchive(encrypted, 'PasswordSalah'),
    'Password salah harus menolak dekripsi',
  );

  await assert.rejects(
    () => JSZip.loadAsync(new Uint8Array([1, 2, 3, 4, 5, 6])),
    'File ZIP rusak harus ditolak',
  );
});

test('Benchmark performa: pencarian lokal 1.000 produk < 300ms dan serialisasi CSV/ZIP efisien', async () => {
  const products = Array.from({ length: 1000 }, (_, index) => ({
    id: `prod-${index}`,
    sku: `SKU-${String(index + 1).padStart(5, '0')}`,
    barcode: `8990000${String(index).padStart(6, '0')}`,
    name: `Produk Inventaris ${index % 20 === 0 ? 'Kopi Robusta' : 'Barang Umum'} #${index}`,
    category_id: `cat-${index % 10}`,
    current_stock: (index * 7) % 120,
    minimum_stock: 10,
  }));

  const searchStart = performance.now();
  const query = 'kopi robusta';
  const matches = products.filter((item) => (
    item.name.toLowerCase().includes(query)
    || item.sku.toLowerCase().includes(query)
    || item.barcode.includes(query)
  ));
  const searchDuration = performance.now() - searchStart;

  assert.equal(matches.length, 50);
  assert.ok(searchDuration < 300, `Pencarian lokal harus < 300ms (aktual: ${searchDuration.toFixed(2)}ms)`);

  const exportStart = performance.now();
  const csv = Papa.unparse(products);
  const zip = new JSZip();
  zip.file('products.csv', csv);
  const archive = await zip.generateAsync({ type: 'uint8array' });
  const exportDuration = performance.now() - exportStart;

  assert.ok(archive.byteLength > 0);
  assert.ok(exportDuration < 2000, `Serialisasi ZIP 1.000 produk harus < 2000ms (aktual: ${exportDuration.toFixed(2)}ms)`);
});
