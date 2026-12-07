const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/admin').replace(/\/+$/, '');

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    cache: 'no-store',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  if (response.status === 204) return null;
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && !['/auth/login', '/auth/me', '/auth/logout'].includes(path)) {
      globalThis.dispatchEvent(new CustomEvent('admin-session-expired'));
    }
    throw Object.assign(new Error(result.error || 'Request failed.'), { status: response.status });
  }
  return result;
}

export function loginAdmin(email, password) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function getCurrentAdmin() {
  return request('/auth/me');
}

export async function logoutAdmin() {
  try {
    return await request('/auth/logout', { method: 'POST' });
  } finally {
    sessionStorage.clear();
    localStorage.clear();
    if ('caches' in globalThis) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
  }
}

export function getAdminContacts({ search = '', page = 1 } = {}) {
  const query = new URLSearchParams({ search, page: String(page) });
  return request(`/contacts?${query}`);
}

export function addAdminContact({ name, phone }) {
  return request('/contacts', {
    method: 'POST',
    body: JSON.stringify({ name, phone }),
  });
}

export function updateAdminContact(id, { name, phone }) {
  return request(`/contacts/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify({ name, phone }),
  });
}

export function importAdminContacts(contacts) {
  return request('/contacts/import', {
    method: 'POST',
    body: JSON.stringify({ contacts }),
  });
}

export function getAdminServices({ page = 1, search = '' } = {}) {
  return request(`/services?${new URLSearchParams({ page: String(page), search })}`);
}

export function getAdminTickets({ page = 1, search = '', status = 'all' } = {}) {
  return request(`/tickets?${new URLSearchParams({ page: String(page), search, status })}`);
}

export function updateAdminTicketStatus(id, status) {
  return request(`/tickets/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
}

export function getAdminSettings() { return request('/settings'); }
export function updateAdminSettings(settings, settingsHindi) {
  return request('/settings', { method: 'PUT', body: JSON.stringify({ settings, settingsHindi }) });
}
export function createAdminUser(user) {
  return request('/users', { method: 'POST', body: JSON.stringify(user) });
}

export function createAdminService(service) {
  return request('/services', {
    method: 'POST',
    body: JSON.stringify(service),
  });
}

export function updateAdminService(id, service) {
  return request(`/services/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(service),
  });
}
