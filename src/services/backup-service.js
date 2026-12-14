import Papa from 'papaparse';
import JSZip from 'jszip';
import { db } from '../db.js';

const FORMAT_VERSION = '1.1';
const SUPPORTED_FORMAT_VERSIONS = new Set(['1.0', FORMAT_VERSION]);
const ENCRYPTED_MAGIC = new Uint8Array([71, 68, 73, 78, 86, 69, 78, 67]);
const MAX_BACKUP_SIZE = 100 * 1024 * 1024;
const MAX_CSV_SIZE = 100 * 1024 * 1024;
const PBKDF2_ITERATIONS = 310000;

const tables = {
  products: [
    'id', 'sku', 'barcode', 'name', 'category_id', 'unit_id', 'purchase_price', 'selling_price',
    'minimum_stock', 'description', 'current_stock', 'status', 'created_at', 'updated_at',
    'deleted_at', 'unit_symbol',
  ],
  categories: ['id', 'name', 'description', 'created_at', 'updated_at'],
  suppliers: ['id', 'name', 'contact_person', 'phone', 'email', 'address', 'notes', 'created_at', 'updated_at'],
  units: ['id', 'name', 'symbol', 'conversion_factor', 'base_unit_id', 'created_at'],
  stock_movements: [
    'id', 'product_id', 'product_name', 'product_sku', 'transaction_type', 'quantity', 'unit_id',
    'unit_symbol', 'base_unit_symbol', 'base_quantity', 'stock_before', 'stock_after',
    'purchase_price', 'supplier_id', 'supplier_name', 'reference_number', 'destination', 'notes',
    'transaction_date', 'created_at', 'stock_opname_id',
  ],
  stock_opnames: ['id', 'opname_number', 'opname_date', 'status', 'notes', 'created_at', 'updated_at', 'completed_at', 'cancelled_at'],
  stock_opname_items: [
    'id', 'opname_id', 'product_id', 'product_name', 'product_sku', 'unit_id', 'unit_symbol',
    'system_stock', 'movement_count_at_snapshot', 'physical_stock', 'difference', 'notes',
  ],
  settings: ['id', 'key', 'value', 'updated_at'],
  backup_logs: ['id', 'backup_date', 'backup_type', 'status', 'file_name', 'record_counts', 'message'],
};

const tableNames = Object.keys(tables);
const now = () => new Date().toISOString();
const newId = () => crypto.randomUUID();

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function text(value, label, { optional = false } = {}) {
  if (optional && (value === null || value === undefined || value === '')) return '';
  assert(typeof value === 'string' && value.trim().length > 0, `${label} tidak valid.`);
  return value;
}

function numeric(value, label, { optional = false, minimum = 0 } = {}) {
  if (optional && (value === null || value === undefined || value === '')) return null;
  assert(typeof value === 'number' && Number.isFinite(value) && value >= minimum && value <= 1e12, `${label} tidak valid.`);
  return value;
}

function jsonCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function csvFor(table, records) {
  const formulaEscapes = [];
  const nullCells = [];
  const data = records.map((record, rowIndex) => tables[table].map((field) => {
    const value = record[field];
    if (value === null || value === undefined) {
      nullCells.push({ row: rowIndex, field });
      return '';
    }
    if (typeof value === 'string' && /^[\u0000-\u0020]*[=+\-@]/.test(value)) {
      formulaEscapes.push({ row: rowIndex, field });
      return `'${value}`;
    }
    return jsonCell(value);
  }));
  const contents = Papa.unparse({
    fields: tables[table],
    data,
  }, { newline: '\r\n' });
  return { contents, formulaEscapes, nullCells };
}

function metadataCsv(metadata) {
  return Papa.unparse({
    fields: ['app_id', 'format_version', 'backup_date'],
    data: [['gendigital_smart_inventory', FORMAT_VERSION, metadata.backup_date]],
  }, { newline: '\r\n' });
}

function encodeCsvRows(table, parsed) {
  assert(!parsed.errors.length, `${table}.csv memiliki format CSV yang tidak valid.`);
  assert(
    JSON.stringify(parsed.meta.fields) === JSON.stringify(tables[table]),
    `Header ${table}.csv tidak sesuai dengan format backup.`,
  );
  return parsed.data.map((values, index) => {
    const record = {};
    for (const field of tables[table]) {
      const value = values[field] ?? '';
      if (field === 'value' || field === 'record_counts') {
        if (value !== '') {
          try {
            record[field] = JSON.parse(value);
          } catch {
            throw new Error(`${table}.csv baris ${index + 2}: kolom ${field} bukan JSON yang valid.`);
          }
        } else {
          record[field] = null;
        }
      } else if ([
        'purchase_price', 'selling_price', 'minimum_stock', 'current_stock', 'conversion_factor',
        'quantity', 'base_quantity', 'stock_before', 'stock_after', 'system_stock',
        'physical_stock', 'difference', 'movement_count_at_snapshot',
      ].includes(field)) {
        if (value === '') record[field] = null;
        else {
          const parsedNumber = Number(value);
          assert(Number.isFinite(parsedNumber), `${table}.csv baris ${index + 2}: kolom ${field} bukan angka.`);
          record[field] = parsedNumber;
        }
      } else {
        record[field] = value;
      }
    }
    return record;
  });
}

function applyCellMarkers(records, table, markers, kind) {
  const markedCells = new Set();
  for (const marker of markers) {
    assert(
      plainObject(marker) && Number.isInteger(marker.row) && marker.row >= 0
        && marker.row < records.length && tables[table].includes(marker.field),
      `${kind} pada ${table}.csv tidak valid.`,
    );
    const key = `${marker.row}:${marker.field}`;
    assert(!markedCells.has(key), `${kind} pada ${table}.csv berulang.`);
    markedCells.add(key);
    if (kind === 'Penanda null') {
      assert(records[marker.row][marker.field] === '' || records[marker.row][marker.field] === null, `${kind} pada ${table}.csv tidak cocok dengan nilai.`);
      records[marker.row][marker.field] = null;
    } else {
      const value = records[marker.row][marker.field];
      assert(typeof value === 'string' && value.startsWith("'") && /^[\u0000-\u0020]*[=+\-@]/.test(value.slice(1)), `${kind} pada ${table}.csv tidak cocok dengan nilai.`);
      records[marker.row][marker.field] = value.slice(1);
    }
  }
}

function duplicateIds(records, table) {
  const ids = new Set();
  for (const record of records) {
    const id = text(record.id, `${table}.id`);
    assert(!ids.has(id), `${table}.csv memuat ID duplikat: ${id}.`);
    ids.add(id);
  }
  return ids;
}

function validateUnique(records, field, label, { optional = false, caseSensitive = false } = {}) {
  const seen = new Set();
  for (const record of records) {
    const value = record[field];
    if (optional && !value) continue;
    const raw = text(value, `${label}.${field}`);
    const key = caseSensitive ? raw : raw.toLocaleLowerCase();
    assert(!seen.has(key), `${label} duplikat ditemukan: ${value}.`);
    seen.add(key);
  }
}

function validateRecords(data) {
  for (const table of tableNames) assert(Array.isArray(data[table]), `Data tabel ${table} tidak tersedia.`);

  const ids = Object.fromEntries(tableNames.map((table) => [table, duplicateIds(data[table], table)]));
  for (const table of ['categories', 'suppliers', 'units']) {
    for (const row of data[table]) text(row.name, `${table}.name`);
  }
  validateUnique(data.products, 'sku', 'Produk', { caseSensitive: true });
  validateUnique(data.products, 'barcode', 'Produk barcode', { optional: true });
  validateUnique(data.categories, 'name', 'Kategori');
  validateUnique(data.suppliers, 'name', 'Supplier');
  validateUnique(data.units, 'name', 'Satuan');
  validateUnique(data.units, 'symbol', 'Simbol satuan');
  validateUnique(data.stock_opnames, 'opname_number', 'Nomor opname');

  for (const row of data.products) {
    text(row.name, 'products.name');
    text(row.sku, 'products.sku');
    assert(ids.categories.has(row.category_id), `Produk "${row.name}" merujuk kategori yang tidak tersedia.`);
    assert(ids.units.has(row.unit_id), `Produk "${row.name}" merujuk satuan yang tidak tersedia.`);
    numeric(row.current_stock, 'products.current_stock');
    numeric(row.minimum_stock, 'products.minimum_stock');
    numeric(row.purchase_price, 'products.purchase_price');
    numeric(row.selling_price, 'products.selling_price', { optional: true });
    assert(row.status === 'active' || row.status === 'archived', `Status produk "${row.name}" tidak valid.`);
  }

  for (const row of data.units) {
    text(row.symbol, 'units.symbol');
    numeric(row.conversion_factor, 'units.conversion_factor', { minimum: Number.MIN_VALUE });
    if (row.base_unit_id) assert(ids.units.has(row.base_unit_id), `Satuan "${row.name}" merujuk satuan dasar yang tidak tersedia.`);
  }
  for (const row of data.units) {
    if (row.base_unit_id) {
      const base = data.units.find((unit) => unit.id === row.base_unit_id);
      assert(!base.base_unit_id, `Satuan "${row.name}" merujuk konversi bertingkat yang tidak didukung.`);
    }
  }

  for (const row of data.stock_movements) {
    assert(ids.products.has(row.product_id), `Transaksi "${row.id}" merujuk produk yang tidak tersedia.`);
    assert(ids.units.has(row.unit_id), `Transaksi "${row.id}" merujuk satuan yang tidak tersedia.`);
    if (row.supplier_id) assert(ids.suppliers.has(row.supplier_id), `Transaksi "${row.id}" merujuk supplier yang tidak tersedia.`);
    if (row.stock_opname_id) assert(ids.stock_opnames.has(row.stock_opname_id), `Transaksi "${row.id}" merujuk opname yang tidak tersedia.`);
    assert(['IN', 'OUT', 'ADJUSTMENT', 'RETURN'].includes(row.transaction_type), `Jenis transaksi "${row.id}" tidak valid.`);
    numeric(row.quantity, 'stock_movements.quantity');
    numeric(row.base_quantity, 'stock_movements.base_quantity', { minimum: -1e12 });
    numeric(row.stock_before, 'stock_movements.stock_before');
    numeric(row.stock_after, 'stock_movements.stock_after');
  }

  for (const row of data.stock_opnames) {
    text(row.opname_number, 'stock_opnames.opname_number');
    assert(['draft', 'completed', 'cancelled'].includes(row.status), `Status opname "${row.opname_number}" tidak valid.`);
  }
  const seenOpnameProducts = new Set();
  for (const row of data.stock_opname_items) {
    assert(ids.stock_opnames.has(row.opname_id), `Item opname "${row.id}" merujuk opname yang tidak tersedia.`);
    assert(ids.products.has(row.product_id), `Item opname "${row.id}" merujuk produk yang tidak tersedia.`);
    assert(ids.units.has(row.unit_id), `Item opname "${row.id}" merujuk satuan yang tidak tersedia.`);
    const pair = `${row.opname_id}\u0000${row.product_id}`;
    assert(!seenOpnameProducts.has(pair), `Produk ganda dalam stock opname "${row.opname_id}".`);
    seenOpnameProducts.add(pair);
    numeric(row.system_stock, 'stock_opname_items.system_stock');
    numeric(row.physical_stock, 'stock_opname_items.physical_stock', { optional: true });
    numeric(row.difference, 'stock_opname_items.difference', { optional: true, minimum: -1e12 });
  }

  for (const row of data.settings) text(row.key, 'settings.key');
  return ids;
}

function validateUniqueKeys(data) {
  validateUnique(data.products, 'sku', 'Produk', { caseSensitive: true });
  validateUnique(data.products, 'barcode', 'Produk barcode', { optional: true });
  validateUnique(data.categories, 'name', 'Kategori');
  validateUnique(data.suppliers, 'name', 'Supplier');
  validateUnique(data.units, 'name', 'Satuan');
  validateUnique(data.units, 'symbol', 'Simbol satuan');
}

function countRecords(data) {
  return Object.fromEntries(tableNames.map((table) => [table, data[table].length]));
}

async function sha256(contents) {
  const bytes = new TextEncoder().encode(contents);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, '0')).join('');
}

async function digestBytes(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, '0')).join('');
}

function timestampForFilename(date = new Date()) {
  const part = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}${part(date.getMonth() + 1)}${part(date.getDate())}_${part(date.getHours())}${part(date.getMinutes())}${part(date.getSeconds())}`;
}

function csvPath(table) {
  return `${table}.csv`;
}

async function collectTables() {
  await db.open();
  const data = {};
  for (const table of tableNames) data[table] = await db.table(table).toArray();
  return data;
}

export async function getBackupState() {
  const [settings, logs] = await Promise.all([db.settings.toArray(), db.backup_logs.toArray()]);
  return {
    reminder: settings.find((setting) => setting.key === 'backup_reminder')?.value ?? { interval: 'none' },
    logs: logs.sort((a, b) => new Date(b.backup_date) - new Date(a.backup_date)).slice(0, 20),
  };
}

export async function saveBackupReminder(interval) {
  const allowed = ['none', 'daily', 'every-3-days', 'weekly', 'monthly'];
  assert(allowed.includes(interval), 'Interval pengingat backup tidak valid.');
  const existing = await db.settings.where('key').equals('backup_reminder').first();
  const record = {
    id: existing?.id ?? 'backup_reminder',
    key: 'backup_reminder',
    value: { interval, updated_at: now() },
    updated_at: now(),
  };
  await db.settings.put(record);
  return record.value;
}

export async function createBackup(password = '') {
  assert(!password || password.length >= 8, 'Password backup minimal 8 karakter.');
  const data = await collectTables();
  validateRecords(data);
  const date = now();
  const archive = new JSZip();
  const files = [];

  for (const table of tableNames) {
    const csv = csvFor(table, data[table]);
    archive.file(csvPath(table), csv.contents);
    files.push({
      name: csvPath(table),
      records: data[table].length,
      sha256: await sha256(csv.contents),
      formula_escapes: csv.formulaEscapes,
      null_cells: csv.nullCells,
    });
  }

  const meta = { app_id: 'gendigital_smart_inventory', format_version: FORMAT_VERSION, backup_date: date };
  const metadataContents = metadataCsv(meta);
  archive.file('metadata.csv', metadataContents);
  files.push({ name: 'metadata.csv', records: 1, sha256: await sha256(metadataContents) });
  archive.file('README.txt', [
    'Gendigital.id Smart Inventory Management backup',
    `Format version: ${FORMAT_VERSION}`,
    `Backup date: ${date}`,
    'Restore this file from the Backup & Restore menu in Smart Inventory Management.',
    password ? 'This backup is encrypted. The password is required for restoration.' : 'This backup is not encrypted.',
    '',
  ].join('\r\n'));
  archive.file('manifest.json', JSON.stringify({
    app_id: 'gendigital_smart_inventory',
    format_version: FORMAT_VERSION,
    backup_date: date,
    encrypted: Boolean(password),
    files,
    record_counts: countRecords(data),
  }, null, 2));

  const bytes = await archive.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  const timestamp = timestampForFilename(new Date(date));
  const baseName = `gendigital_smart_inventory_backup_${timestamp}`;
  let output = bytes;
  let fileName = `${baseName}.zip`;
  if (password) {
    output = await encryptBackup(bytes, password);
    fileName = `${baseName}.zip.enc`;
  }
  const blob = new Blob([output], { type: password ? 'application/octet-stream' : 'application/zip' });
  const records = countRecords(data);
  await logBackup({
    backup_type: 'export',
    status: 'success',
    file_name: fileName,
    record_counts: records,
    message: password ? 'Backup ZIP terenkripsi dibuat.' : 'Backup ZIP dibuat.',
  });
  return { blob, fileName, records, backupDate: date };
}

async function deriveKey(password, salt) {
  const source = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    source,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function encryptBackup(bytes, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes));
  const output = new Uint8Array(ENCRYPTED_MAGIC.length + salt.length + iv.length + ciphertext.length);
  output.set(ENCRYPTED_MAGIC, 0);
  output.set(salt, ENCRYPTED_MAGIC.length);
  output.set(iv, ENCRYPTED_MAGIC.length + salt.length);
  output.set(ciphertext, ENCRYPTED_MAGIC.length + salt.length + iv.length);
  return output;
}

async function decryptBackup(bytes, password) {
  const offset = ENCRYPTED_MAGIC.length;
  assert(bytes.length > offset + 28, 'File backup terenkripsi tidak lengkap.');
  const salt = bytes.slice(offset, offset + 16);
  const iv = bytes.slice(offset + 16, offset + 28);
  const ciphertext = bytes.slice(offset + 28);
  try {
    const key = await deriveKey(password, salt);
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext));
  } catch {
    throw new Error('Password salah atau file backup terenkripsi rusak.');
  }
}

function isEncrypted(bytes) {
  return ENCRYPTED_MAGIC.every((value, index) => bytes[index] === value);
}

function parseSingleCsv(contents, fields, label) {
  const parsed = Papa.parse(contents, { header: true, skipEmptyLines: 'greedy' });
  assert(!parsed.errors.length, `${label} memiliki format CSV yang tidak valid.`);
  assert(JSON.stringify(parsed.meta.fields) === JSON.stringify(fields), `${label} memiliki header yang tidak valid.`);
  assert(parsed.data.length === 1, `${label} harus berisi satu baris data.`);
  return parsed.data[0];
}

function parseCsvTable(contents, table, formulaEscapes = [], nullCells = []) {
  const parsed = Papa.parse(contents, { header: true, skipEmptyLines: 'greedy' });
  const records = encodeCsvRows(table, parsed);
  applyCellMarkers(records, table, nullCells, 'Penanda null');
  applyCellMarkers(records, table, formulaEscapes, 'Penanda formula');
  return records;
}

function plainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export async function inspectBackup(file, password = '') {
  assert(file && typeof file.arrayBuffer === 'function', 'Pilih file backup terlebih dahulu.');
  assert(file.size > 0 && file.size <= MAX_BACKUP_SIZE, 'Ukuran file backup kosong atau melebihi 100 MB.');
  let bytes = new Uint8Array(await file.arrayBuffer());
  const encrypted = isEncrypted(bytes);
  if (encrypted) {
    assert(password, 'File ini terenkripsi. Masukkan password backup.');
    bytes = await decryptBackup(bytes, password);
  }

  let archive;
  try {
    archive = await JSZip.loadAsync(bytes, { checkCRC32: true });
  } catch {
    throw new Error('File bukan ZIP yang valid atau arsipnya rusak.');
  }
  const requiredFiles = [
    'manifest.json', 'metadata.csv', 'README.txt',
    ...tableNames.map(csvPath),
  ];
  const allowedFiles = new Set([...requiredFiles, 'license_cache.csv']);
  for (const [path, entry] of Object.entries(archive.files)) {
    assert(!entry.dir && !path.startsWith('/') && !path.includes('\\') && !path.split('/').includes('..'), 'Arsip berisi jalur file yang tidak diizinkan.');
    assert(allowedFiles.has(path), `File tak dikenal di dalam backup: ${path}.`);
  }
  for (const path of requiredFiles) assert(archive.file(path), `File backup wajib tidak ditemukan: ${path}.`);

  const totalSize = Object.values(archive.files).reduce((sum, entry) => sum + (entry._data?.uncompressedSize ?? 0), 0);
  assert(totalSize <= MAX_CSV_SIZE, 'Isi arsip backup melebihi batas ukuran yang didukung.');
  const readme = await archive.file('README.txt').async('string');
  assert(new TextEncoder().encode(readme).length <= 1024 * 1024, 'README pada backup terlalu besar.');

  let manifestContents;
  try {
    manifestContents = await archive.file('manifest.json').async('string');
  } catch {
    throw new Error('manifest.json tidak dapat dibaca.');
  }
  assert(new TextEncoder().encode(manifestContents).length <= 1024 * 1024, 'Ukuran manifest backup terlalu besar.');
  let manifest;
  try {
    manifest = JSON.parse(manifestContents);
  } catch {
    throw new Error('manifest.json tidak valid.');
  }
  assert(plainObject(manifest), 'Struktur manifest tidak valid.');
  assert(manifest.app_id === 'gendigital_smart_inventory', 'Backup berasal dari aplikasi yang tidak dikenal.');
  assert(SUPPORTED_FORMAT_VERSIONS.has(manifest.format_version), `Versi format backup ${manifest.format_version ?? 'tidak diketahui'} tidak didukung.`);
  const legacyLicenseCache = manifest.format_version === '1.0';
  if (legacyLicenseCache) assert(archive.file('license_cache.csv'), 'license_cache.csv pada backup lama tidak ditemukan.');
  else assert(!archive.file('license_cache.csv'), 'Backup terbaru tidak boleh menyertakan cache lisensi.');
  const expectedFiles = new Set([...requiredFiles, ...(legacyLicenseCache ? ['license_cache.csv'] : [])]);
  for (const path of Object.keys(archive.files)) assert(expectedFiles.has(path), `File tak dikenal di dalam backup: ${path}.`);
  for (const path of expectedFiles) assert(archive.file(path), `File backup wajib tidak ditemukan: ${path}.`);
  assert(typeof manifest.backup_date === 'string' && !Number.isNaN(new Date(manifest.backup_date).getTime()), 'Tanggal backup pada manifest tidak valid.');
  assert(Boolean(manifest.encrypted) === encrypted, 'Status enkripsi pada manifest tidak sesuai dengan file.');
  assert(Array.isArray(manifest.files), 'Daftar file pada manifest tidak valid.');
  const expectedCsvFiles = [
    'metadata.csv',
    ...tableNames.map(csvPath),
    ...(legacyLicenseCache ? ['license_cache.csv'] : []),
  ].sort();
  assert(
    JSON.stringify(manifest.files.map((entry) => entry.name).sort()) === JSON.stringify(expectedCsvFiles),
    'Daftar file pada manifest tidak lengkap atau mengandung file tak terduga.',
  );

  const contentsByFile = new Map();
  let actualSize = 0;
  for (const descriptor of manifest.files) {
    assert(plainObject(descriptor) && typeof descriptor.sha256 === 'string', `Checksum file ${descriptor?.name ?? ''} tidak valid.`);
    const contents = await archive.file(descriptor.name).async('string');
    actualSize += new TextEncoder().encode(contents).length;
    assert(actualSize <= MAX_CSV_SIZE, 'Isi arsip backup melebihi batas ukuran yang didukung.');
    assert(await sha256(contents) === descriptor.sha256, `Checksum ${descriptor.name} tidak cocok; backup mungkin rusak.`);
    assert(descriptor.records >= 0 && Number.isInteger(descriptor.records), `Jumlah record ${descriptor.name} tidak valid.`);
    contentsByFile.set(descriptor.name, contents);
  }

  assert(manifest.files.find((entry) => entry.name === 'metadata.csv').records === 1, 'metadata.csv harus berisi satu record.');
  const meta = parseSingleCsv(contentsByFile.get('metadata.csv'), ['app_id', 'format_version', 'backup_date'], 'metadata.csv');
  assert(meta.app_id === 'gendigital_smart_inventory' && meta.format_version === manifest.format_version, 'Metadata backup tidak cocok dengan versi yang didukung.');
  assert(meta.backup_date === manifest.backup_date, 'Tanggal metadata tidak cocok dengan manifest.');
  const data = {};
  for (const table of tableNames) {
    const fileName = csvPath(table);
    const descriptor = manifest.files.find((entry) => entry.name === fileName);
    data[table] = parseCsvTable(
      contentsByFile.get(fileName),
      table,
      descriptor.formula_escapes ?? [],
      descriptor.null_cells ?? [],
    );
    assert(descriptor.records === data[table].length, `Jumlah record ${fileName} tidak cocok dengan manifest.`);
  }
  let legacyLicenseCount = 0;
  if (legacyLicenseCache) {
    const parsedLegacy = Papa.parse(contentsByFile.get('license_cache.csv'), { header: true, skipEmptyLines: 'greedy' });
    const legacyColumns = ['id', 'license_id', 'device_id', 'last_verified_at', 'expires_at'];
    assert(!parsedLegacy.errors.length, 'license_cache.csv pada backup lama memiliki format CSV yang tidak valid.');
    assert(JSON.stringify(parsedLegacy.meta.fields) === JSON.stringify(legacyColumns), 'Header license_cache.csv pada backup lama tidak sesuai.');
    legacyLicenseCount = parsedLegacy.data.length;
    const descriptor = manifest.files.find((entry) => entry.name === 'license_cache.csv');
    assert(descriptor.records === legacyLicenseCount, 'Jumlah record license_cache.csv tidak cocok dengan manifest.');
  }

  validateRecords(data);
  const expectedCounts = countRecords(data);
  const expectedCountKeys = [...tableNames, ...(legacyLicenseCache ? ['license_cache'] : [])].sort();
  assert(
    plainObject(manifest.record_counts)
      && JSON.stringify(Object.keys(manifest.record_counts).sort()) === JSON.stringify(expectedCountKeys)
      && tableNames.every((table) => manifest.record_counts[table] === expectedCounts[table])
      && (!legacyLicenseCache || manifest.record_counts.license_cache === legacyLicenseCount),
    'Jumlah record pada manifest tidak cocok dengan isi CSV.',
  );
  const local = await collectTables();
  const localByTable = Object.fromEntries(tableNames.map((table) => [
    table,
    new Map(local[table].map((row) => [row.id, row])),
  ]));
  const idConflictDetails = Object.fromEntries(tableNames.map((table) => [
    table,
    data[table]
      .filter((row) => localByTable[table].has(row.id) && !identicalRecord(localByTable[table].get(row.id), row))
      .map((row) => ({
        id: row.id,
        label: row.name ?? row.opname_number ?? row.sku ?? row.key ?? row.product_name ?? row.id,
      })),
  ]));
  const idConflicts = Object.fromEntries(tableNames.map((table) => [table, idConflictDetails[table].length]));
  return {
    encrypted,
    manifest,
    data,
    records: countRecords(data),
    localRecords: countRecords(local),
    idConflicts,
    idConflictDetails,
    idConflictCount: Object.values(idConflicts).reduce((sum, count) => sum + count, 0),
    uniqueKeyConflicts: findUniqueKeyConflicts(local, data),
    fileName: file.name,
    fileSize: file.size,
  };
}

function identicalRecord(left, right) {
  const stable = (value) => {
    if (Array.isArray(value)) return value.map(stable);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
    }
    return value;
  };
  return JSON.stringify(stable(left)) === JSON.stringify(stable(right));
}

function findUniqueKeyConflicts(local, incoming) {
  const keys = [
    { table: 'products', field: 'sku', caseSensitive: true },
    { table: 'products', field: 'barcode', optional: true },
    { table: 'categories', field: 'name' },
    { table: 'suppliers', field: 'name' },
    { table: 'units', field: 'name' },
    { table: 'units', field: 'symbol' },
  ];
  const conflicts = [];
  for (const { table, field, optional = false, caseSensitive = false } of keys) {
    const localKeys = new Map(local[table].map((record) => {
      const value = record[field];
      return [optional && !value ? '' : caseSensitive ? value : String(value ?? '').toLocaleLowerCase(), record];
    }));
    for (const record of incoming[table]) {
      const value = record[field];
      if (optional && !value) continue;
      const key = caseSensitive ? value : String(value ?? '').toLocaleLowerCase();
      const existing = localKeys.get(key);
      if (existing && existing.id !== record.id) {
        conflicts.push({
          table,
          field,
          value,
          localId: existing.id,
          backupId: record.id,
        });
      }
    }
  }
  return conflicts;
}

function mergeTables(local, incoming, conflictPolicy) {
  const result = {};
  const conflicts = {};
  for (const table of tableNames) {
    const byId = new Map(local[table].map((record) => [record.id, record]));
    let replacedCount = 0;
    let skippedCount = 0;
    for (const record of incoming[table]) {
      const existing = byId.get(record.id);
      if (!existing) {
        byId.set(record.id, record);
      } else if (identicalRecord(existing, record)) {
        skippedCount += 1;
      } else if (conflictPolicy === 'backup') {
        byId.set(record.id, record);
        replacedCount += 1;
      } else {
        skippedCount += 1;
      }
    }
    result[table] = [...byId.values()];
    conflicts[table] = { replaced: replacedCount, keptLocal: skippedCount };
  }
  return { data: result, conflicts };
}

async function logBackup(values) {
  await db.backup_logs.add({
    id: newId(),
    backup_date: now(),
    backup_type: values.backup_type,
    status: values.status,
    file_name: values.file_name ?? '',
    record_counts: values.record_counts ?? {},
    message: values.message ?? '',
  });
}

export async function restoreBackup(inspection, { mode, conflictPolicy = 'local' } = {}) {
  assert(inspection?.data && inspection.manifest, 'Pratinjau backup tidak tersedia atau sudah kedaluwarsa.');
  assert(mode === 'replace' || mode === 'merge', 'Pilih metode restore yang valid.');
  assert(['local', 'backup'].includes(conflictPolicy), 'Kebijakan konflik merge tidak valid.');
  validateRecords(inspection.data);
  const startedAt = now();
  let outcome;

  try {
    await db.transaction('rw', ...tableNames.map((table) => db.table(table)), async () => {
      const local = {};
      for (const table of tableNames) local[table] = await db.table(table).toArray();
      let restored;
      if (mode === 'replace') {
        restored = inspection.data;
      } else {
        restored = mergeTables(local, inspection.data, conflictPolicy).data;
      }

      validateRecords(restored);
      validateUniqueKeys(restored);
      for (const table of tableNames) {
        await db.table(table).clear();
        if (restored[table].length) await db.table(table).bulkAdd(restored[table]);
      }
      outcome = {
        records: countRecords(restored),
        conflicts: mode === 'merge' ? mergeTables(local, inspection.data, conflictPolicy).conflicts : {},
      };
    });

    await logBackup({
      backup_type: 'restore',
      status: 'success',
      file_name: inspection.fileName,
      record_counts: outcome.records,
      message: mode === 'replace' ? 'Restore replace all berhasil.' : `Restore merge berhasil; konflik diselesaikan dengan kebijakan ${conflictPolicy}.`,
    });
    return { ...outcome, mode, completedAt: now() };
  } catch (error) {
    try {
      await logBackup({
        backup_type: 'restore',
        status: 'failed',
        file_name: inspection.fileName,
        record_counts: {},
        message: error instanceof Error ? error.message : 'Restore gagal.',
      });
    } catch (logError) {
      console.error('Gagal mencatat kegagalan restore:', logError);
    }
    if (error instanceof Error) throw error;
    throw new Error('Restore gagal dan perubahan telah dibatalkan.');
  }
}

export function getBackupReminderStatus(reminder, logs, currentDate = new Date()) {
  const allowed = ['none', 'daily', 'every-3-days', 'weekly', 'monthly'];
  const interval = allowed.includes(reminder?.interval) ? reminder.interval : 'none';
  if (interval === 'none') return { due: false, interval };
  const lastBackup = logs
    .filter((entry) => entry.backup_type === 'export' && entry.status === 'success')
    .sort((a, b) => new Date(b.backup_date) - new Date(a.backup_date))[0];
  if (!lastBackup) return { due: true, interval, lastBackup: null };
  const dayLimits = { daily: 1, 'every-3-days': 3, weekly: 7, monthly: 30 };
  const elapsedDays = (currentDate.getTime() - new Date(lastBackup.backup_date).getTime()) / 86400000;
  return { due: elapsedDays >= dayLimits[interval], interval, lastBackup: lastBackup.backup_date, elapsedDays };
}
