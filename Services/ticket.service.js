import { pool } from '../db.js';

// wa_message_id is UNIQUE: a retried job gets the same ticket back instead of making a second one
export async function createTicket({ user, categoryId, category, queryText, waMessageId }) {
  const { rows } = await pool.query(
    `INSERT INTO tickets (user_id, phone, category_id, category, query_text, wa_message_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (wa_message_id) DO UPDATE SET wa_message_id = EXCLUDED.wa_message_id
     RETURNING id, 'TKT-' || lpad(id::text, 6, '0') AS ticket_no`,
    [user.id, user.phone, categoryId, category, queryText, waMessageId]
  );
  return rows[0];
}

export async function listTickets({ page, pageSize, search, status }) {
  const query = search.trim();
  const pattern = `%${query}%`;
  const countResult = await pool.query(
    `SELECT count(*)::int AS total,
            (SELECT count(*)::int FROM tickets WHERE status = 'open') AS open_count
       FROM tickets t
       JOIN users u ON u.id = t.user_id
      WHERE ($1 = '' OR u.name ILIKE $2 OR t.phone LIKE $2 OR t.category ILIKE $2
             OR t.query_text ILIKE $2 OR ('TKT-' || lpad(t.id::text, 6, '0')) ILIKE $2)
        AND ($3 = 'all' OR t.status = $3)`,
    [query, pattern, status]
  );
  const total = countResult.rows[0].total;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const actualPage = Math.min(page, pages);
  const offset = (actualPage - 1) * pageSize;
  const { rows } = await pool.query(
    `SELECT t.id, 'TKT-' || lpad(t.id::text, 6, '0') AS ticket_no,
            t.user_id, u.name, t.phone, t.category_id, t.category,
            t.query_text, t.status, t.created_at, t.updated_at
       FROM tickets t
       JOIN users u ON u.id = t.user_id
      WHERE ($1 = '' OR u.name ILIKE $2 OR t.phone LIKE $2 OR t.category ILIKE $2
             OR t.query_text ILIKE $2 OR ('TKT-' || lpad(t.id::text, 6, '0')) ILIKE $2)
        AND ($3 = 'all' OR t.status = $3)
      ORDER BY t.created_at DESC, t.id DESC
      LIMIT $4 OFFSET $5`,
    [query, pattern, status, pageSize, offset]
  );
  return { tickets: rows, total, openCount: countResult.rows[0].open_count, page: actualPage, pageSize, pages };
}

export async function updateTicketStatus(id, status) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: current } = await client.query(
      `SELECT t.*, 'TKT-' || lpad(t.id::text, 6, '0') AS ticket_no, u.name, u.language
         FROM tickets t JOIN users u ON u.id = t.user_id
        WHERE t.id = $1 FOR UPDATE OF t`,
      [id]
    );
    if (!current[0]) {
      await client.query('COMMIT');
      return null;
    }
    const changed = current[0].status !== status;
    let ticket = current[0];
    if (changed) {
      const { rows } = await client.query(
        `UPDATE tickets SET status = $2, updated_at = now() WHERE id = $1
         RETURNING id, 'TKT-' || lpad(id::text, 6, '0') AS ticket_no,
                   user_id, phone, category_id, category, query_text,
                   status, created_at, updated_at`,
        [id, status]
      );
      ticket = { ...rows[0], name: current[0].name };
    }
    await client.query('COMMIT');
    return { ticket, changed };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
