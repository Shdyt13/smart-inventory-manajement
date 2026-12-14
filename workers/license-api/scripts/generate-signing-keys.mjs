import { generateKeyPairSync, randomBytes } from 'node:crypto';

const { privateKey, publicKey } = generateKeyPairSync('ec', {
  namedCurve: 'prime256v1',
  privateKeyEncoding: { type: 'pkcs8', format: 'der' },
  publicKeyEncoding: { type: 'spki', format: 'der' },
});

console.log('Tambahkan private key ke secret Worker LICENSE_SIGNING_PRIVATE_KEY.');
console.log('Atur public key sebagai LICENSE_SIGNING_PUBLIC_KEY pada Worker dan VITE_LICENSE_PUBLIC_KEY saat build frontend.');
console.log('Simpan private key hanya di secret manager, jangan commit ke repository.\n');
console.log(`LICENSE_SIGNING_PRIVATE_KEY=${Buffer.from(privateKey).toString('base64')}`);
console.log(`LICENSE_SIGNING_PUBLIC_KEY=${Buffer.from(publicKey).toString('base64')}`);
console.log(`ADMIN_SESSION_SECRET=${randomBytes(48).toString('base64url')}`);
