import { pool } from '../db.js';

export async function getUserByPhone(phone) {
  const { rows } = await pool.query(
    'SELECT id, phone, name, role FROM users WHERE phone = $1 AND active = true',
    [phone]
  );
  return rows[0] ?? null;
}