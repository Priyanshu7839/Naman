import { pool } from '../db.js';
import { hashPassword } from '../Services/admin-auth.service.js';

export async function createAdminUser(req, res) {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = req.body?.password;
  if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320 || typeof password !== 'string' || password.length < 12 || password.length > 256) {
    return res.status(400).json({ error: 'Enter a name, valid email, and password of at least 12 characters.' });
  }
  try {
    const passwordHash = await hashPassword(password);
    const { rows } = await pool.query(
      `INSERT INTO admin_users (name, email, password_hash) VALUES ($1, $2, $3)
       RETURNING id, name, email, active, created_at`, [name, email, passwordHash]
    );
    return res.status(201).json({ admin: rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'An admin with that email already exists.' });
    console.error('admin user create failed', err.message);
    return res.status(500).json({ error: 'Unable to create this admin user.' });
  }
}
