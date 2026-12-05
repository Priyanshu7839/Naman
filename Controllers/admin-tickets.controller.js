import { listTickets, updateTicketStatus } from '../Services/ticket.service.js';

const ALLOWED_STATUSES = new Set(['open', 'in_progress', 'resolved']);

export async function getAdminTickets(req, res) {
  const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 150) : '';
  const parsedPage = Number.parseInt(req.query.page, 10);
  const page = Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const status = typeof req.query.status === 'string' ? req.query.status : 'all';
  if (status !== 'all' && !ALLOWED_STATUSES.has(status)) {
    return res.status(400).json({ error: 'Ticket status filter is invalid.' });
  }
  try {
    return res.json(await listTickets({ page, pageSize: 25, search, status }));
  } catch (err) {
    console.error('admin ticket list failed', err.message);
    return res.status(500).json({ error: 'Unable to load tickets.' });
  }
}

export async function changeTicketStatus(req, res) {
  const id = Number(req.params.id);
  const status = req.body?.status;
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: 'Ticket ID is invalid.' });
  }
  if (!ALLOWED_STATUSES.has(status)) {
    return res.status(400).json({ error: 'Status must be open, in_progress, or resolved.' });
  }
  try {
    const ticket = await updateTicketStatus(id, status);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
    return res.json({ ticket });
  } catch (err) {
    console.error('admin ticket update failed', err.message);
    return res.status(500).json({ error: 'Unable to update this ticket.' });
  }
}
