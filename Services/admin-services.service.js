import { pool } from '../db.js';

const ALLOWED_STATUSES = new Set(['draft', 'approved', 'retired']);

function optionalText(value, field, maxLength) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length > maxLength) throw Object.assign(new Error(`${field} must be ${maxLength} characters or fewer.`), { status: 400 });
  return text || null;
}

function integer(value, field, fallback, min, max) {
  const parsed = value === undefined || value === null || value === '' ? fallback : Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw Object.assign(new Error(`${field} must be between ${min} and ${max}.`), { status: 400 });
  }
  return parsed;
}

export function normalizeService(input) {
  const title = typeof input?.title === 'string' ? input.title.trim() : '';
  if (!title || title.length > 24) {
    throw Object.assign(new Error('Service name is required and must be 24 characters or fewer.'), { status: 400 });
  }
  const status = input?.status || 'approved';
  if (!ALLOWED_STATUSES.has(status)) {
    throw Object.assign(new Error('Status must be draft, approved, or retired.'), { status: 400 });
  }
  if (input?.children !== undefined && !Array.isArray(input.children)) {
    throw Object.assign(new Error('Sub questions must be a list.'), { status: 400 });
  }
  const children = input?.children ?? [];
  if (children.length > 50) {
    throw Object.assign(new Error('A service can have up to 50 sub questions.'), { status: 400 });
  }

  const ids = new Set();
  const normalizedChildren = children.map((child) => {
    const childTitle = typeof child?.title === 'string' ? child.title.trim() : '';
    if (!childTitle || childTitle.length > 24) {
      throw Object.assign(new Error('Each sub question needs a name of 24 characters or fewer.'), { status: 400 });
    }
    const id = child.id === undefined || child.id === null || child.id === '' ? null : Number(child.id);
    if (id !== null && (!Number.isSafeInteger(id) || id < 1 || ids.has(id))) {
      throw Object.assign(new Error('A sub question ID is invalid or repeated.'), { status: 400 });
    }
    if (id !== null) ids.add(id);
    return {
      id,
      title: childTitle,
      title_hi: optionalText(child.title_hi, 'Hindi sub question', 24),
      description: optionalText(child.description, 'Sub question description', 72),
      description_hi: optionalText(child.description_hi, 'Hindi sub question description', 72),
      prompt: optionalText(child.prompt, 'Sub question prompt', 1024),
      prompt_hi: optionalText(child.prompt_hi, 'Hindi sub question prompt', 1024),
    };
  });

  return {
    title,
    title_hi: optionalText(input?.title_hi, 'Hindi service name', 24),
    description: optionalText(input?.description, 'Description', 72),
    description_hi: optionalText(input?.description_hi, 'Hindi description', 72),
    prompt: optionalText(input?.prompt, 'Prompt', 1024),
    prompt_hi: optionalText(input?.prompt_hi, 'Hindi prompt', 1024),
    position: integer(input?.position, 'Position', 0, 0, 32767),
    min_role: integer(input?.min_role, 'Minimum role', 1, 1, 32767),
    status,
    children: normalizedChildren,
  };
}

async function readService(client, id) {
  const { rows } = await client.query(
    `SELECT root.id, root.parent_id, root.title, root.title_hi, root.description, root.description_hi, root.answer,
            root.prompt, root.prompt_hi, root.position, root.min_role, root.status,
            child.id AS child_id, child.parent_id AS child_parent_id,
            child.title AS child_title, child.title_hi AS child_title_hi,
            child.description AS child_description, child.description_hi AS child_description_hi,
            child.answer AS child_answer, child.prompt AS child_prompt, child.prompt_hi AS child_prompt_hi,
            child.position AS child_position, child.min_role AS child_min_role,
            child.status AS child_status
       FROM qa_node root
       LEFT JOIN qa_node child ON child.parent_id = root.id
      WHERE root.id = $1 AND root.parent_id IS NULL
      ORDER BY child.position, child.id`,
    [id]
  );
  if (!rows.length) return null;
  const root = {
    id: rows[0].id,
    parent_id: null,
    title: rows[0].title,
    title_hi: rows[0].title_hi,
    description: rows[0].description,
    description_hi: rows[0].description_hi,
    answer: rows[0].answer,
    prompt: rows[0].prompt,
    prompt_hi: rows[0].prompt_hi,
    position: rows[0].position,
    min_role: rows[0].min_role,
    status: rows[0].status,
    children: [],
  };
  for (const row of rows) {
    if (row.child_id !== null) {
      root.children.push({
        id: row.child_id,
        parent_id: row.child_parent_id,
        title: row.child_title,
        title_hi: row.child_title_hi,
        description: row.child_description,
        description_hi: row.child_description_hi,
        answer: row.child_answer,
        prompt: row.child_prompt,
        prompt_hi: row.child_prompt_hi,
        position: row.child_position,
        min_role: row.child_min_role,
        status: row.child_status,
        children: [],
      });
    }
  }
  return root;
}

export async function getServices({ page = 1, pageSize = 12, search = '' } = {}) {
  const query = search.trim();
  const pattern = `%${query}%`;
  const count = await pool.query(
    `SELECT count(DISTINCT root.id)::int AS total FROM qa_node root
      LEFT JOIN qa_node child ON child.parent_id = root.id
      WHERE root.parent_id IS NULL AND ($1 = '' OR root.title ILIKE $2 OR root.title_hi ILIKE $2 OR root.description ILIKE $2 OR root.description_hi ILIKE $2 OR root.prompt ILIKE $2 OR root.prompt_hi ILIKE $2 OR child.title ILIKE $2 OR child.title_hi ILIKE $2)`,
    [query, pattern]
  );
  const total = count.rows[0].total;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const actualPage = Math.min(page, pages);
  const { rows } = await pool.query(
    `WITH page_roots AS (
       SELECT root.id FROM qa_node root
       LEFT JOIN qa_node child ON child.parent_id = root.id
       WHERE root.parent_id IS NULL
         AND ($1 = '' OR root.title ILIKE $2 OR root.title_hi ILIKE $2 OR root.description ILIKE $2 OR root.description_hi ILIKE $2 OR root.prompt ILIKE $2 OR root.prompt_hi ILIKE $2 OR child.title ILIKE $2 OR child.title_hi ILIKE $2)
       GROUP BY root.id, root.position
       ORDER BY root.position, root.id
       LIMIT $3 OFFSET $4
     )
     SELECT root.id, root.parent_id, root.title, root.title_hi, root.description, root.description_hi, root.answer,
            root.prompt, root.prompt_hi, root.position, root.min_role, root.status,
            child.id AS child_id, child.parent_id AS child_parent_id,
            child.title AS child_title, child.title_hi AS child_title_hi,
            child.description AS child_description, child.description_hi AS child_description_hi,
            child.answer AS child_answer, child.prompt AS child_prompt, child.prompt_hi AS child_prompt_hi,
            child.position AS child_position, child.min_role AS child_min_role,
            child.status AS child_status
       FROM page_roots page
       JOIN qa_node root ON root.id = page.id
       LEFT JOIN qa_node child ON child.parent_id = root.id
      ORDER BY root.position, root.id, child.position, child.id`,
    [query, pattern, pageSize, (actualPage - 1) * pageSize]
  );
  const byId = new Map();
  for (const row of rows) {
    let root = byId.get(row.id);
    if (!root) {
      root = {
        id: row.id,
        parent_id: null,
        title: row.title,
        title_hi: row.title_hi,
        description: row.description,
        description_hi: row.description_hi,
        answer: row.answer,
        prompt: row.prompt,
        prompt_hi: row.prompt_hi,
        position: row.position,
        min_role: row.min_role,
        status: row.status,
        children: [],
      };
      byId.set(row.id, root);
    }
    if (row.child_id !== null) {
      root.children.push({
        id: row.child_id,
        parent_id: row.child_parent_id,
        title: row.child_title,
        title_hi: row.child_title_hi,
        description: row.child_description,
        description_hi: row.child_description_hi,
        answer: row.child_answer,
        prompt: row.child_prompt,
        prompt_hi: row.child_prompt_hi,
        position: row.child_position,
        min_role: row.child_min_role,
        status: row.child_status,
        children: [],
      });
    }
  }
  return { services: [...byId.values()], total, page: actualPage, pageSize, pages,
    maxPosition: (await pool.query('SELECT COALESCE(max(position), -1)::int AS value FROM qa_node WHERE parent_id IS NULL')).rows[0].value };
}

export async function createService(input) {
  const service = normalizeService(input);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO qa_node (parent_id, title, title_hi, description, description_hi, answer, prompt, prompt_hi, position, min_role, status)
       VALUES (NULL, $1, $2, $3, $4, NULL, $5, $6, $7, $8, $9)
       RETURNING id`,
      [service.title, service.title_hi, service.description, service.description_hi, service.prompt, service.prompt_hi, service.position, service.min_role, service.status]
    );
    const id = rows[0].id;
    for (const [index, child] of service.children.entries()) {
      await client.query(
        `INSERT INTO qa_node (parent_id, title, title_hi, description, description_hi, answer, prompt, prompt_hi, position, min_role, status)
         VALUES ($1, $2, $3, $4, $5, NULL, $6, $7, $8, $9, $10)`,
        [id, child.title, child.title_hi, child.description, child.description_hi, child.prompt, child.prompt_hi, index + 1, service.min_role, service.status]
      );
    }
    const saved = await readService(client, id);
    await client.query('COMMIT');
    return saved;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function updateService(id, input) {
  const service = normalizeService(input);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: roots } = await client.query(
      `SELECT id FROM qa_node WHERE id = $1 AND parent_id IS NULL FOR UPDATE`,
      [id]
    );
    if (!roots[0]) {
      await client.query('ROLLBACK');
      return null;
    }

    await client.query(
      `UPDATE qa_node
          SET title = $2, title_hi = $3, description = $4, description_hi = $5, answer = NULL, prompt = $6, prompt_hi = $7,
              position = $8, min_role = $9, status = $10
        WHERE id = $1`,
      [id, service.title, service.title_hi, service.description, service.description_hi, service.prompt, service.prompt_hi, service.position, service.min_role, service.status]
    );

    const { rows: existingRows } = await client.query(
      `SELECT id FROM qa_node WHERE parent_id = $1 FOR UPDATE`,
      [id]
    );
    const existingIds = new Set(existingRows.map((row) => row.id));
    const retainedIds = new Set();
    for (const [index, child] of service.children.entries()) {
      if (child.id !== null) {
        if (!existingIds.has(child.id)) {
          throw Object.assign(new Error('A sub question does not belong to this service.'), { status: 400 });
        }
        retainedIds.add(child.id);
        await client.query(
          `UPDATE qa_node
              SET title = $2, title_hi = $3, description = $4, description_hi = $5, answer = NULL, prompt = $6, prompt_hi = $7,
                  position = $8, min_role = $9, status = $10
            WHERE id = $1 AND parent_id = $11`,
          [child.id, child.title, child.title_hi, child.description, child.description_hi, child.prompt, child.prompt_hi, index + 1, service.min_role, service.status, id]
        );
      } else {
        const { rows } = await client.query(
          `INSERT INTO qa_node (parent_id, title, title_hi, description, description_hi, answer, prompt, prompt_hi, position, min_role, status)
           VALUES ($1, $2, $3, $4, $5, NULL, $6, $7, $8, $9, $10)
           RETURNING id`,
          [id, child.title, child.title_hi, child.description, child.description_hi, child.prompt, child.prompt_hi, index + 1, service.min_role, service.status]
        );
        retainedIds.add(rows[0].id);
      }
    }

    const removedIds = [...existingIds].filter((childId) => !retainedIds.has(childId));
    if (removedIds.length) {
      await client.query(
        `UPDATE qa_node SET status = 'retired' WHERE parent_id = $1 AND id = ANY($2::int[])`,
        [id, removedIds]
      );
    }
    const saved = await readService(client, id);
    await client.query('COMMIT');
    return saved;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
