// Print a PBKDF2-HMAC-SHA256 (100k iterations) hex hash for a demo password.
// Usage: node scripts/hash-password.mjs '<password>' '<32-hex-char-salt>'
// Used to (re)generate the hashes embedded in seed.sql. Not used at runtime.
import { pbkdf2Sync, randomBytes } from 'node:crypto';

const password = process.argv[2];
const saltHex = process.argv[3] || randomBytes(16).toString('hex');
if (!password) {
  console.error('usage: node scripts/hash-password.mjs <password> [saltHex]');
  process.exit(2);
}
const hash = pbkdf2Sync(password, Buffer.from(saltHex, 'hex'), 100000, 32, 'sha256').toString('hex');
console.log(JSON.stringify({ salt: saltHex, iterations: 100000, hash: hash }));
