import { createService, getServices, updateService } from '../Services/admin-services.service.js';

export async function listAdminServices(req, res) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 150) : '';
    return res.json(await getServices({ page, pageSize: 12, search }));
  } catch (err) {
    console.error('admin service list failed', err.message);
    return res.status(500).json({ error: 'Unable to load services.' });
  }
}

export async function createAdminService(req, res) {
  try {
    const service = await createService(req.body);
    return res.status(201).json({ service });
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ error: err.message });
    console.error('admin service create failed', err.message);
    return res.status(500).json({ error: 'Unable to create this service.' });
  }
}

export async function updateAdminService(req, res) {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: 'Service ID is invalid.' });
  }
  try {
    const service = await updateService(id, req.body);
    if (!service) return res.status(404).json({ error: 'Service not found.' });
    return res.json({ service });
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ error: err.message });
    console.error('admin service update failed', err.message);
    return res.status(500).json({ error: 'Unable to update this service.' });
  }
}
