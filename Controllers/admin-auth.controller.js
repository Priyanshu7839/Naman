import { pool } from '../db.js';
import {
  ADMIN_COOKIE,
  authCookieOptions,
  createSessionToken,
  getAuthSecret,
  getCookieValue,
  readSessionToken,
  verifyPassword,
} from '../Services/admin-auth.service.js';

function publicAdmin(row) {
  return { id: row.id, name: row.name, email: row.email };
}

function authNotConfigured(res) {
  return res.status(503).json({ error: 'Admin authentication is not configured.' });
}

export async function loginAdmin(req, res) {
  if (!getAuthSecret()) return authNotConfigured(res);
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      || email.length > 254 || !password || password.length > 1024) {
    return res.status(400).json({ error: 'Enter a valid email and password.' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT id, name, email, password_hash
         FROM admin_users
        WHERE lower(email) = $1 AND active = true
        LIMIT 1`,
      [email]
    );
    const admin = rows[0] ?? null;
    const passwordMatches = await verifyPassword(password, admin?.password_hash);
    if (!admin || !passwordMatches) {
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }

    res.cookie(ADMIN_COOKIE, createSessionToken(admin), authCookieOptions());
    return res.json({ admin: publicAdmin(admin) });
  } catch (err) {
    console.error('admin login failed', err.message);
    return res.status(500).json({ error: 'Unable to sign in right now.' });
  }
}

export async function requireAdmin(req, res, next) {
  if (!getAuthSecret()) return authNotConfigured(res);
  const token = getCookieValue(req, ADMIN_COOKIE);
  const claims = readSessionToken(token);
  if (!claims) return res.status(401).json({ error: 'Please sign in.' });

  try {
    const { rows } = await pool.query(
      `SELECT id, name, email FROM admin_users WHERE id = $1 AND active = true`,
      [claims.sub]
    );
    if (!rows[0]) return res.status(401).json({ error: 'Please sign in.' });
    req.admin = publicAdmin(rows[0]);
    return next();
  } catch (err) {
    console.error('admin session lookup failed', err.message);
    return res.status(500).json({ error: 'Unable to validate your session.' });
  }
}

export function currentAdmin(req, res) {
  return res.json({ admin: req.admin });
}

export function logoutAdmin(_req, res) {
  res.set('Clear-Site-Data', '"cache", "cookies", "storage"');
  res.clearCookie(ADMIN_COOKIE, authCookieOptions());
  return res.status(204).end();
}
