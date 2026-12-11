// Encryption at rest for sensitive text (journal entries, counsellor chat).
// AES-256-GCM: confidential and tamper-evident. Stored as "enc:v1:<base64(iv|tag|ciphertext)>".
// The key comes from DATA_ENCRYPTION_KEY (32 bytes, base64). In development without
// that setting, a key is derived from JWT_SECRET so the app still runs.
import crypto from 'node:crypto';
import { config } from '../config.js';

const PREFIX = 'enc:v1:';

function loadKey() {
  const raw = process.env.DATA_ENCRYPTION_KEY || '';
  if (raw) {
    const key = Buffer.from(raw, 'base64');
    if (key.length !== 32) throw new Error('DATA_ENCRYPTION_KEY must be 32 bytes, base64-encoded.');
    return key;
  }
  if (config.isProduction) throw new Error('DATA_ENCRYPTION_KEY must be set in production.');
  return crypto.createHash('sha256').update(`skillnova-dev-data-key:${config.jwtSecret}`).digest();
}

const KEY = loadKey();

export function encryptText(plain) {
  if (plain === null || plain === undefined || plain === '') return plain;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const ct = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), ct]).toString('base64');
}

export const isEncrypted = (v) => typeof v === 'string' && v.startsWith(PREFIX);

/** Decrypt; plain text from before encryption was added is returned as it is. */
export function decryptText(stored) {
  if (!isEncrypted(stored)) return stored;
  try {
    const buf = Buffer.from(stored.slice(PREFIX.length), 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', KEY, buf.subarray(0, 12));
    decipher.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString('utf8');
  } catch {
    return '[This text could not be decrypted]';
  }
}
