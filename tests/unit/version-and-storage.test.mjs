import test from 'node:test';
import assert from 'node:assert/strict';
import { APP_VERSION, compareSemver, evaluateReleaseUpdate } from '../../src/utils/version.js';
import { formatBytes, formatDatabaseError, isQuotaExceededError } from '../../src/utils/storage.js';

test('APP_VERSION adalah versi rilis produksi 1.0.0', () => {
  assert.equal(APP_VERSION, '1.0.0');
});

test('compareSemver membandingkan versi mayor, minor, patch, dan prerelease dengan benar', () => {
  assert.equal(compareSemver('1.0.0', '1.0.0'), 0);
  assert.equal(compareSemver('1.0.1', '1.0.0'), 1);
  assert.equal(compareSemver('1.0.0', '1.1.0'), -1);
  assert.equal(compareSemver('2.0.0', '1.9.9'), 1);
  assert.equal(compareSemver('1.0.0', '1.0.0-beta.1'), 1);
  assert.equal(compareSemver('1.0.0-alpha.1', '1.0.0-beta.1'), -1);
});

test('evaluateReleaseUpdate mendeteksi pembaruan opsional dan pembaruan wajib', () => {
  assert.deepEqual(evaluateReleaseUpdate('1.0.0', null), {
    updateAvailable: false,
    updateRequired: false,
    release: null,
  });

  const upToDate = evaluateReleaseUpdate('1.0.0', {
    version: '1.0.0',
    minimum_version: '1.0.0',
    force_update: false,
  });
  assert.equal(upToDate.updateAvailable, false);
  assert.equal(upToDate.updateRequired, false);

  const optionalUpdate = evaluateReleaseUpdate('1.0.0', {
    version: '1.1.0',
    minimum_version: '1.0.0',
    force_update: false,
    release_notes: 'Peningkatan laporan',
  });
  assert.equal(optionalUpdate.updateAvailable, true);
  assert.equal(optionalUpdate.updateRequired, false);

  const forcedByMinVersion = evaluateReleaseUpdate('1.0.0', {
    version: '1.2.0',
    minimum_version: '1.1.0',
    force_update: false,
  });
  assert.equal(forcedByMinVersion.updateAvailable, true);
  assert.equal(forcedByMinVersion.updateRequired, true);

  const forcedByFlag = evaluateReleaseUpdate('1.0.0', {
    version: '1.0.1',
    minimum_version: '1.0.0',
    force_update: true,
  });
  assert.equal(forcedByFlag.updateAvailable, true);
  assert.equal(forcedByFlag.updateRequired, true);
});

test('formatBytes memformat ukuran penyimpanan dengan benar', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(5 * 1024 * 1024), '5.00 MB');
  assert.equal(formatBytes(2 * 1024 * 1024 * 1024), '2.00 GB');
});

test('isQuotaExceededError dan formatDatabaseError mengenali penyimpanan penuh', () => {
  const quotaErr = Object.assign(new Error('Storage quota exceeded'), { name: 'QuotaExceededError' });
  assert.equal(isQuotaExceededError(quotaErr), true);
  assert.match(formatDatabaseError(quotaErr), /Penyimpanan browser penuh/i);

  const genericErr = new Error('IndexedDB blocked');
  assert.equal(isQuotaExceededError(genericErr), false);
  assert.match(formatDatabaseError(genericErr), /Database lokal tidak dapat dibuka/i);
});
