import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const SCRYPT_COST = 16_384;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const KEY_LENGTH = 64;
const TOKEN_TTL_SECONDS = 8 * 60 * 60;
export const ADMIN_COOKIE = 'naman_admin_session';

export function getAuthSecret() {
  const secret = process.env.ADMIN_AUTH_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) return null;
  return secret;
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, KEY_LENGTH, {
    N: SCRYPT_COST,
    r: SCRYPT_BLOCK_SIZE,
    p: SCRYPT_PARALLELIZATION,
    maxmem: 64 * 1024 * 1024,
  });
  return `scrypt$${SCRYPT_COST}$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
  const [scheme, costText, saltHex, hashHex] = (storedHash ?? '').split('$');
  const cost = Number(costText);
  const validShape = scheme === 'scrypt'
    && Number.isInteger(cost)
    && cost >= SCRYPT_COST
    && cost <= 262_144
    && /^[a-f\d]{32}$/i.test(saltHex ?? '')
    && /^[a-f\d]{128}$/i.test(hashHex ?? '');

  if (!validShape) {
    // Spend comparable work for unknown emails and unsupported hashes.
    await scrypt(password, Buffer.alloc(16), KEY_LENGTH, {
      N: SCRYPT_COST,
      r: SCRYPT_BLOCK_SIZE,
      p: SCRYPT_PARALLELIZATION,
      maxmem: 64 * 1024 * 1024,
    });
    return false;
  }

  const salt = Buffer.from(saltHex, 'hex');
  const expected = Buffer.from(hashHex, 'hex');
  const actual = await scrypt(password, salt, expected.length, {
    N: cost,
    r: SCRYPT_BLOCK_SIZE,
    p: SCRYPT_PARALLELIZATION,
    maxmem: 512 * 1024 * 1024,
  });
  return timingSafeEqual(actual, expected);
}

function base64url(value) {
  return Buffer.from(value).toString('base64url');
}

export function createSessionToken(admin, secret = getAuthSecret()) {
  if (!secret) throw new Error('ADMIN_AUTH_SECRET must be set to at least 32 bytes');
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64url(JSON.stringify({
    sub: String(admin.id),
    email: admin.email,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  }));
  const data = `${header}.${payload}`;
  const signature = createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${signature}`;
}

export function readSessionToken(token, secret = getAuthSecret()) {
  if (!secret || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerPart, payloadPart, signaturePart] = parts;
  const expected = createHmac('sha256', secret)
    .update(`${headerPart}.${payloadPart}`)
    .digest();
  let provided;
  try {
    provided = Buffer.from(signaturePart, 'base64url');
  } catch {
    return null;
  }
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return null;

  try {
    const header = JSON.parse(Buffer.from(headerPart, 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== 'HS256' || !payload.sub || !Number.isInteger(payload.exp) || payload.exp <= now) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function getCookieValue(req, name) {
  const prefix = `${name}=`;
  const item = (req.headers.cookie ?? '').split(';').map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return item ? item.slice(prefix.length) : null;
}

export function authCookieOptions() {
  const sameSite = (process.env.ADMIN_COOKIE_SAME_SITE || 'strict').toLowerCase();
  const supportedSameSite = ['strict', 'lax', 'none'].includes(sameSite) ? sameSite : 'strict';
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || supportedSameSite === 'none',
    sameSite: supportedSameSite,
    path: '/',
    maxAge: TOKEN_TTL_SECONDS * 1000,
  };
}
