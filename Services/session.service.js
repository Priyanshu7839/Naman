import { pool } from '../db.js';

export async function getActiveSession(userId) {
  const { rows } = await pool.query(
    `SELECT * FROM sessions WHERE user_id = $1 AND status = 'active' ORDER BY id DESC LIMIT 1`,
    [userId]
  );
  return rows[0] ?? null;
}

export async function createSession(userId) {
  await pool.query(
    `INSERT INTO sessions (user_id) VALUES ($1)
     ON CONFLICT (user_id) WHERE status = 'active' DO NOTHING`,
    [userId]
  );
  return getActiveSession(userId);
}

export async function setCurrent(sessionId, nodeId) {
  await pool.query(
    'UPDATE sessions SET current_node_id = $2, last_activity = now() WHERE id = $1',
    [sessionId, nodeId]
  );
}

export async function touch(sessionId) {
  await pool.query('UPDATE sessions SET last_activity = now() WHERE id = $1', [sessionId]);
}

export async function closeSession(sessionId, reason) {
  await pool.query(
    `UPDATE sessions SET status = 'closed', closed_reason = $2 WHERE id = $1`,
    [sessionId, reason]
  );
}

export async function audit(userId, nodeId) {
  await pool.query('INSERT INTO audit_log (user_id, node_id) VALUES ($1, $2)', [userId, nodeId]);
}

export async function setMenu(sessionId, nodeId = null) {
  await pool.query(
    `UPDATE sessions
        SET state = 'menu', current_node_id = $2,
            category_id = NULL, category_label = NULL, last_activity = now()
      WHERE id = $1`,
    [sessionId, nodeId]
  );
}

export async function setAwaitingQuery(sessionId, categoryId, label) {
  await pool.query(
    `UPDATE sessions
        SET state = 'awaiting_query', category_id = $2, category_label = $3, last_activity = now()
      WHERE id = $1`,
    [sessionId, categoryId, label]
  );
}

