import { listContacts, normalizeContact, saveContacts, updateContact } from '../Services/admin-contacts.service.js';

export async function getContacts(req, res) {
  const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
  const requestedPage = Number.parseInt(req.query.page, 10);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  try {
    const result = await listContacts({ search, page, pageSize: 100 });
    return res.json(result);
  } catch (err) {
    console.error('admin contact list failed', err.message);
    return res.status(500).json({ error: 'Unable to load contacts.' });
  }
}

export async function addContact(req, res) {
  let contact;
  try {
    contact = normalizeContact(req.body);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  try {
    const [saved] = await saveContacts([contact]);
    return res.status(201).json({ contact: saved });
  } catch (err) {
    console.error('admin contact save failed', err.message);
    return res.status(500).json({ error: 'Unable to save this contact.' });
  }
}

export async function editContact(req, res) {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: 'Contact ID is invalid.' });
  }
  let contact;
  try {
    contact = normalizeContact(req.body);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
  try {
    const saved = await updateContact(id, contact);
    if (!saved) return res.status(404).json({ error: 'Contact not found.' });
    return res.json({ contact: saved });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'That phone number is already in the allowlist.' });
    console.error('admin contact update failed', err.message);
    return res.status(500).json({ error: 'Unable to update this contact.' });
  }
}

export async function importContacts(req, res) {
  const contacts = req.body?.contacts;
  try {
    const saved = await saveContacts(contacts);
    return res.json({ imported: saved.length });
  } catch (err) {
    const isInputError = !Array.isArray(contacts)
      || contacts.length < 1
      || contacts.length > 5000
      || err.message.startsWith('Contact row ');
    if (isInputError) return res.status(400).json({ error: err.message });
    console.error('admin contact import failed', err.message);
    return res.status(500).json({ error: 'Unable to import contacts.' });
  }
}
