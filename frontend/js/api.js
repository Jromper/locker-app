const API = {
  base: '/api',
  csrfToken: '',

  async init() {
    try {
      const r = await fetch(`${this.base}/auth/csrf`, { credentials: 'include' });
      if (r.ok) { const d = await r.json(); this.csrfToken = d.csrfToken; }
    } catch {}
    try {
      const user = await this.get('/auth/me');
      return user;
    } catch {
      if (!window.location.pathname.match(/^\/(iniciar-sesion|registro)?$/)) {
        window.location.href = '/iniciar-sesion';
      }
      throw new Error('No autenticado');
    }
  },

  async get(endpoint) {
    const res = await fetch(`${this.base}${endpoint}`, { credentials: 'include' });
    if (res.status === 401 || res.status === 403) throw new Error('No autorizado');
    if (!res.ok) throw new Error(`Error GET ${endpoint}: ${res.status}`);
    return res.json();
  },

  async post(endpoint, data) {
    const headers = { 'Content-Type': 'application/json' };
    if (this.csrfToken) headers['x-csrf-token'] = this.csrfToken;
    const res = await fetch(`${this.base}${endpoint}`, {
      method: 'POST', headers, credentials: 'include',
      body: JSON.stringify(data)
    });
    if (res.status === 401 || res.status === 403) { window.location.href = '/iniciar-sesion'; throw new Error('No autorizado'); }
    if (!res.ok) throw new Error(`Error POST ${endpoint}: ${res.status}`);
    return res.json();
  },

  async put(endpoint, data) {
    const headers = { 'Content-Type': 'application/json' };
    if (this.csrfToken) headers['x-csrf-token'] = this.csrfToken;
    const res = await fetch(`${this.base}${endpoint}`, {
      method: 'PUT', headers, credentials: 'include',
      body: JSON.stringify(data)
    });
    if (res.status === 401 || res.status === 403) { window.location.href = '/iniciar-sesion'; throw new Error('No autorizado'); }
    if (!res.ok) throw new Error(`Error PUT ${endpoint}: ${res.status}`);
    return res.json();
  },

  async delete(endpoint, data) {
    const headers = { 'Content-Type': 'application/json' };
    if (this.csrfToken) headers['x-csrf-token'] = this.csrfToken;
    const res = await fetch(`${this.base}${endpoint}`, {
      method: 'DELETE', headers, credentials: 'include',
      body: data ? JSON.stringify(data) : undefined
    });
    if (res.status === 401 || res.status === 403) { window.location.href = '/iniciar-sesion'; throw new Error('No autorizado'); }
    if (!res.ok) throw new Error(`Error DELETE ${endpoint}: ${res.status}`);
    return res.json();
  }
};
