import { pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto';

const username = process.argv[2] ?? '';
if (!/^[a-zA-Z0-9._-]{3,48}$/.test(username)) {
  console.error('Usage: npm run license:admin-seed -- <username: 3-48 letters, digits, dot, underscore or hyphen>');
  process.exitCode = 1;
} else {
  const password = randomBytes(24).toString('base64url');
  const salt = randomBytes(16).toString('hex');
  const iterations = 310000;
  const hash = pbkdf2Sync(password, Buffer.from(salt, 'hex'), iterations, 32, 'sha256').toString('hex');
  const quote = (value) => `'${value.replace(/'/g, "''")}'`;
  const sql = `INSERT INTO admin_users (id, username, password_hash, password_salt, password_iterations, role, status, created_at) VALUES (${quote(randomUUID())}, ${quote(username)}, ${quote(hash)}, ${quote(salt)}, ${iterations}, 'owner', 'active', '${new Date().toISOString()}');`;
  console.log('Simpan kredensial ini di password manager. Password hanya ditampilkan sekali:');
  console.log(`Username: ${username}`);
  console.log(`Password: ${password}`);
  console.log('\nJalankan SQL berikut ke D1 setelah migrasi:');
  console.log(sql);
}
