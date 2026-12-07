import { getEditableSettings, saveEditableSettings } from '../Services/settings.service.js';

export async function getAdminSettings(_req, res) {
  try { return res.json({ settings: await getEditableSettings() }); }
  catch (err) { console.error('admin settings load failed', err.message); return res.status(500).json({ error: 'Unable to load bot settings.' }); }
}

export async function updateAdminSettings(req, res) {
  try { return res.json({ settings: await saveEditableSettings(req.body?.settings, req.body?.settingsHindi ?? {}) }); }
  catch (err) {
    if (err.status === 400) return res.status(400).json({ error: err.message });
    console.error('admin settings update failed', err.message);
    return res.status(500).json({ error: 'Unable to save bot settings.' });
  }
}
