const API_BASE = (import.meta.env.VITE_SERVER_URL || '').replace(/\/$/, '');

async function request(url, options = {}) {
  const fullUrl = url.startsWith('http') ? url : `${API_BASE}${url}`;
  const config = {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  };

  if (options.body && typeof options.body === 'object') {
    config.body = JSON.stringify(options.body);
  }

  let response;
  try {
    response = await fetch(fullUrl, config);
  } catch {
    throw new Error('Cannot reach server. Make sure the backend is running.');
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  } else {
    const text = await response.text();
    data = { message: text };
  }

  if (!response.ok || data?.status === 'failure' || data?.status === 'error') {
    const err = new Error(data?.message || `Request failed (${response.status})`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  auth: {
    me: () => request('/api/auth/me'),
    login: (username, password) =>
      request('/api/auth/login', { method: 'POST', body: { username, password } }),
    signup: (username, password) =>
      request('/api/auth/signup', { method: 'POST', body: { username, password } }),
    logout: () => request('/api/auth/logout', { method: 'POST' }),
  },
  rooms: {
    list: ({ q = '', language = 'all' } = {}) => {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (language && language !== 'all') params.set('language', language);
      const qs = params.toString();
      return request(`/api/rooms${qs ? `?${qs}` : ''}`);
    },
    get: (roomId) => request(`/api/rooms/${encodeURIComponent(roomId)}`),
    create: (payload) => request('/api/rooms', { method: 'POST', body: payload }),
    update: (roomId, payload) =>
      request(`/api/rooms/${encodeURIComponent(roomId)}`, { method: 'PATCH', body: payload }),
    remove: (roomId) =>
      request(`/api/rooms/${encodeURIComponent(roomId)}`, { method: 'DELETE' }),
  },
  health: () => request('/api/health'),
};
