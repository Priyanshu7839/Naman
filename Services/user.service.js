import { pool } from '../db.js';

export async function getUserByPhone(phone) {
  const { rows } = await pool.query(
    'SELECT id, phone, name, role, language FROM users WHERE phone = $1 AND active = true',
    [phone]
  );
  return rows[0] ?? null;
}

export async function setUserLanguage(userId, language) {
  if (!['en', 'hi'].includes(language)) throw new Error('Unsupported language.');
  await pool.query('UPDATE users SET language = $2 WHERE id = $1 AND active = true', [userId, language]);
}
