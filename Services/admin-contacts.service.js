import { pool } from '../db.js';

export function normalizeContact(input) {
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const phone = typeof input?.phone === 'string' || typeof input?.phone === 'number'
    ? String(input.phone).replace(/\D/g, '')
    : '';

  if (!name || name.length > 200) throw new Error('Name is required and must be 200 characters or fewer.');
  if (phone.length < 8 || phone.length > 15) {
    throw new Error('Phone number must contain 8 to 15 digits, including the country code.');
  }
  return { name, phone };
}

export async function listContacts({ search, page, pageSize }) {
  const query = search.trim();
  const pattern = `%${query}%`;
  const countResult = await pool.query(
    `SELECT count(*)::int AS total
       FROM users
      WHERE $1 = '' OR name ILIKE $2 OR phone LIKE $2`,
    [query, pattern]
  );
  const total = countResult.rows[0].total;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const actualPage = Math.min(page, pages);
  const offset = (actualPage - 1) * pageSize;
  const contactResult = await pool.query(
    `SELECT id, name, phone, active, language
       FROM users
      WHERE $1 = '' OR name ILIKE $2 OR phone LIKE $2
      ORDER BY active DESC, lower(name), id DESC
      LIMIT $3 OFFSET $4`,
    [query, pattern, pageSize, offset]
  );
  return {
    contacts: contactResult.rows,
    total,
    page: actualPage,
    pageSize,
    pages,
  };
}

export async function saveContacts(inputContacts) {
  if (!Array.isArray(inputContacts) || inputContacts.length < 1 || inputContacts.length > 5000) {
    throw new Error('Import between 1 and 5,000 contacts at a time.');
  }

  // Collapse repeated numbers in the file; the last row supplies the name.
  const uniqueByPhone = new Map();
  for (const [index, input] of inputContacts.entries()) {
    try {
      const contact = normalizeContact(input);
      uniqueByPhone.set(contact.phone, contact);
    } catch (err) {
      throw new Error(`Contact row ${index + 1}: ${err.message}`);
    }
  }

  const contacts = [...uniqueByPhone.values()];
  const names = contacts.map((contact) => contact.name);
  const phones = contacts.map((contact) => contact.phone);
  const { rows } = await pool.query(
    `INSERT INTO users (name, phone)
     SELECT incoming.name, incoming.phone
       FROM unnest($1::text[], $2::text[]) AS incoming(name, phone)
     ON CONFLICT (phone) DO UPDATE
       SET name = EXCLUDED.name, active = true
     RETURNING id, name, phone, active`,
    [names, phones]
  );
  return rows;
}

export async function updateContact(id, input) {
  const contact = normalizeContact(input);
  const { rows } = await pool.query(
    `UPDATE users SET name = $2, phone = $3
      WHERE id = $1
      RETURNING id, name, phone, active`,
    [id, contact.name, contact.phone]
  );
  return rows[0] ?? null;
}
