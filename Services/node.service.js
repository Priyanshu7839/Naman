import { pool } from '../db.js';

// all approved children the role may see; pagination happens in bot.service
export async function getChildren(parentId, role) {
  const { rows } = await pool.query(
    `SELECT id, title, title_hi, description, description_hi
       FROM qa_node
      WHERE parent_id IS NOT DISTINCT FROM $1
        AND status = 'approved' AND min_role <= $2
      ORDER BY position, id
      LIMIT 50`,
    [parentId, role]
  );
  return rows;
}

// re-check status and role on every ID the user sends back
export async function getNode(id, role) {
  const { rows } = await pool.query(
    `SELECT id, parent_id, title, title_hi, description, description_hi, answer, prompt, prompt_hi
       FROM qa_node
      WHERE id = $1 AND status = 'approved' AND min_role <= $2`,
    [id, role]
  );
  return rows[0] ?? null;
}

export async function getParentId(id) {
  const { rows } = await pool.query('SELECT parent_id FROM qa_node WHERE id = $1', [id]);
  return rows[0]?.parent_id ?? null;
}

// "Leave & Time Off > Earned Leave"
export async function getPath(id, language = 'en') {
  const { rows } = await pool.query(
    `WITH RECURSIVE p AS (
       SELECT id, parent_id, title, title_hi, 1 AS depth FROM qa_node WHERE id = $1
       UNION ALL
       SELECT n.id, n.parent_id, n.title, n.title_hi, p.depth + 1
         FROM qa_node n JOIN p ON n.id = p.parent_id
        WHERE p.depth < 10
     )
     SELECT string_agg(CASE WHEN $2 = 'hi' THEN COALESCE(NULLIF(title_hi, ''), title) ELSE title END, ' > ' ORDER BY depth DESC) AS path FROM p`,
    [id, language]
  );
  return rows[0]?.path ?? null;
}
