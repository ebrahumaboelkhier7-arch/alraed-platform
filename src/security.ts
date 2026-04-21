import crypto from 'crypto';

const SCRYPT_KEYLEN = 64;

export function normalizeEmail(value?: string | null) {
  return (value || '').trim().toLowerCase();
}

export function normalizePhone(value?: string | null) {
  return (value || '').replace(/\s+/g, '').trim();
}

export function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

export function isHashedPassword(password: string) {
  return typeof password === 'string' && password.startsWith('scrypt:');
}

export function verifyPassword(password: string, storedPassword: string) {
  if (!storedPassword) return false;
  if (!isHashedPassword(storedPassword)) {
    return password === storedPassword;
  }

  const [, salt, originalHash] = storedPassword.split(':');
  if (!salt || !originalHash) return false;
  const hash = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(originalHash, 'hex'));
}
