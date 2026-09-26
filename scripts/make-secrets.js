const { randomBytes, scryptSync } = require('node:crypto');
const password = process.argv[2];
if (!password || password.length < 14) { console.error('Usage: node scripts/make-secrets.js "YOUR_LONG_ADMIN_PASSWORD"'); process.exit(1); }
const salt = randomBytes(16).toString('hex');
console.log('ADMIN_PASSWORD_HASH=scrypt:' + salt + ':' + scryptSync(password,Buffer.from(salt,'hex'),64).toString('hex'));
console.log('SESSION_SECRET=' + randomBytes(32).toString('hex'));
console.log('WORKER_TOKEN=' + randomBytes(32).toString('hex'));
